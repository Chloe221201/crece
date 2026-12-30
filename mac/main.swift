// Crece · app nativa de macOS
// Muestra la interfaz web (carpeta Resources/web) en una ventana propia y guarda
// los datos en una base de datos SQLite en ~/Library/Application Support/Crece/crece.db
import Cocoa
import SQLite3
import WebKit

private let SQLITE_TRANSIENT = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
private let MODES: Set<String> = ["real", "demo", "prefs"]
private let KEEP_BACKUPS = 30

// MARK: - Base de datos

final class Store {
    private var db: OpaquePointer?
    let url: URL

    init() {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Crece", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        url = dir.appendingPathComponent("crece.db")
        if sqlite3_open(url.path, &db) != SQLITE_OK { NSLog("Crece: no se pudo abrir la base de datos") }
        exec("PRAGMA journal_mode=WAL")
        exec("CREATE TABLE IF NOT EXISTS state(mode TEXT PRIMARY KEY, json TEXT NOT NULL, saved_at INTEGER)")
        exec("CREATE TABLE IF NOT EXISTS backups(id INTEGER PRIMARY KEY AUTOINCREMENT, mode TEXT, created_at TEXT, json TEXT)")
    }

    deinit { sqlite3_close(db) }

    @discardableResult
    private func exec(_ sql: String) -> Bool { sqlite3_exec(db, sql, nil, nil, nil) == SQLITE_OK }

    private func query(_ sql: String, _ args: [Any], _ row: ((OpaquePointer) -> Void)? = nil) throws {
        var st: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &st, nil) == SQLITE_OK, let stmt = st else { throw err() }
        defer { sqlite3_finalize(stmt) }
        for (i, a) in args.enumerated() {
            let idx = Int32(i + 1)
            switch a {
            case let s as String: sqlite3_bind_text(stmt, idx, s, -1, SQLITE_TRANSIENT)
            case let n as Int: sqlite3_bind_int64(stmt, idx, Int64(n))
            case let n as Int64: sqlite3_bind_int64(stmt, idx, n)
            case let d as Double: sqlite3_bind_int64(stmt, idx, Int64(d))
            default: sqlite3_bind_null(stmt, idx)
            }
        }
        while true {
            let rc = sqlite3_step(stmt)
            if rc == SQLITE_ROW { row?(stmt); continue }
            if rc == SQLITE_DONE { return }
            throw err()
        }
    }

    private func err() -> NSError {
        NSError(domain: "Crece", code: 1, userInfo: [NSLocalizedDescriptionKey: String(cString: sqlite3_errmsg(db))])
    }

    private static func text(_ s: OpaquePointer, _ col: Int32) -> String? {
        guard let c = sqlite3_column_text(s, col) else { return nil }
        return String(cString: c)
    }

    func load(_ mode: String) throws -> String? {
        var out: String?
        try query("SELECT json FROM state WHERE mode=?", [mode]) { out = Store.text($0, 0) }
        return out
    }

    func save(_ mode: String, _ json: String, _ savedAt: Int64) throws {
        exec("BEGIN")
        do {
            try query("INSERT INTO state(mode, json, saved_at) VALUES(?,?,?) ON CONFLICT(mode) DO UPDATE SET json=excluded.json, saved_at=excluded.saved_at", [mode, json, savedAt])
            if mode != "prefs" { try backupIfNeeded(mode, json) }
            exec("COMMIT")
        } catch {
            exec("ROLLBACK")
            throw error
        }
    }

    /// Una copia por modo y día; se guardan las últimas 30.
    private func backupIfNeeded(_ mode: String, _ json: String) throws {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd'T'HH:mm:ss"
        let now = f.string(from: Date())
        var last: String?
        try query("SELECT created_at FROM backups WHERE mode=? ORDER BY id DESC LIMIT 1", [mode]) { last = Store.text($0, 0) }
        if let last = last, last.prefix(10) == now.prefix(10) { return }
        try query("INSERT INTO backups(mode, created_at, json) VALUES(?,?,?)", [mode, now, json])
        try query("DELETE FROM backups WHERE mode=? AND id NOT IN (SELECT id FROM backups WHERE mode=? ORDER BY id DESC LIMIT ?)", [mode, mode, KEEP_BACKUPS])
    }

    func backups(_ mode: String) throws -> [[String: Any]] {
        var out: [[String: Any]] = []
        try query("SELECT id, created_at, json FROM backups WHERE mode=? ORDER BY id DESC", [mode]) { s in
            let json = Store.text(s, 2) ?? "{}"
            let obj = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] ?? [:]
            out.append([
                "id": Int(sqlite3_column_int64(s, 0)),
                "createdAt": Store.text(s, 1) ?? "",
                "tasks": (obj["tasks"] as? [Any])?.count ?? 0,
                "logs": (obj["logs"] as? [Any])?.count ?? 0,
            ])
        }
        return out
    }

    func restore(_ mode: String, _ id: Int) throws -> String {
        var json: String?
        try query("SELECT json FROM backups WHERE id=? AND mode=?", [id, mode]) { json = Store.text($0, 0) }
        guard let j = json else { throw NSError(domain: "Crece", code: 404, userInfo: [NSLocalizedDescriptionKey: "Copia no encontrada"]) }
        try query("INSERT INTO state(mode, json, saved_at) VALUES(?,?,?) ON CONFLICT(mode) DO UPDATE SET json=excluded.json, saved_at=excluded.saved_at",
                  [mode, j, Int64(Date().timeIntervalSince1970 * 1000)])
        return j
    }
}

// MARK: - Puente JavaScript <-> app

final class Bridge: NSObject, WKScriptMessageHandlerWithReply {
    let store = Store()
    weak var webView: WKWebView?

    func userContentController(_ uc: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard let body = message.body as? [String: Any], let op = body["op"] as? String else {
            return replyHandler(nil, "mensaje no válido")
        }
        let mode = body["mode"] as? String ?? "real"
        if ["load", "save", "backups", "restore"].contains(op) && !MODES.contains(mode) {
            return replyHandler(nil, "modo no válido")
        }
        do {
            switch op {
            case "load":
                replyHandler(try store.load(mode) ?? NSNull(), nil)
            case "save":
                guard let json = body["json"] as? String else { return replyHandler(nil, "faltan datos") }
                let savedAt = (body["savedAt"] as? NSNumber)?.int64Value ?? Int64(Date().timeIntervalSince1970 * 1000)
                try store.save(mode, json, savedAt)
                replyHandler(true, nil)
            case "backups":
                replyHandler(try store.backups(mode), nil)
            case "restore":
                let id = (body["id"] as? NSNumber)?.intValue ?? 0
                replyHandler(try store.restore(mode, id), nil)
            case "reveal":
                NSWorkspace.shared.activateFileViewerSelecting([store.url])
                replyHandler(true, nil)
            case "export":
                let name = body["name"] as? String ?? "Crece.json"
                let content = body["content"] as? String ?? ""
                let panel = NSSavePanel()
                panel.nameFieldStringValue = name
                panel.canCreateDirectories = true
                panel.begin { r in
                    guard r == .OK, let url = panel.url else { return replyHandler(false, nil) }
                    do { try content.write(to: url, atomically: true, encoding: .utf8); replyHandler(true, nil) }
                    catch { replyHandler(nil, error.localizedDescription) }
                }
            case "pdf":
                exportPDF(name: body["name"] as? String ?? "Informe.pdf", reply: replyHandler)
            default:
                replyHandler(nil, "operación desconocida")
            }
        } catch {
            replyHandler(nil, error.localizedDescription)
        }
    }

    private func exportPDF(name: String, reply: @escaping (Any?, String?) -> Void) {
        guard let wv = webView else { return reply(nil, "sin ventana") }
        wv.evaluateJavaScript("document.body.classList.add('pdf'); Math.max(document.body.scrollHeight, document.documentElement.scrollHeight)") { h, _ in
            let height = (h as? NSNumber)?.doubleValue ?? Double(wv.bounds.height)
            let cfg = WKPDFConfiguration()
            cfg.rect = CGRect(x: 0, y: 0, width: wv.bounds.width, height: CGFloat(height))
            wv.createPDF(configuration: cfg) { result in
                wv.evaluateJavaScript("document.body.classList.remove('pdf')", completionHandler: nil)
                switch result {
                case .failure(let e): reply(nil, e.localizedDescription)
                case .success(let data):
                    let panel = NSSavePanel()
                    panel.nameFieldStringValue = name
                    panel.allowedFileTypes = ["pdf"]
                    panel.begin { r in
                        guard r == .OK, let url = panel.url else { return reply(false, nil) }
                        do { try data.write(to: url); reply(true, nil) } catch { reply(nil, error.localizedDescription) }
                    }
                }
            }
        }
    }
}

// MARK: - Ventana

final class AppDelegate: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate {
    var window: NSWindow!
    var webView: WKWebView!
    let bridge = Bridge()

    func applicationDidFinishLaunching(_ n: Notification) {
        buildMenu()
        let cfg = WKWebViewConfiguration()
        cfg.userContentController.addScriptMessageHandler(bridge, contentWorld: .page, name: "store")
        webView = WKWebView(frame: .zero, configuration: cfg)
        webView.uiDelegate = self
        webView.navigationDelegate = self
        webView.setValue(false, forKey: "drawsBackground")
        bridge.webView = webView

        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 860),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
                          backing: .buffered, defer: false)
        window.title = "Crece"
        window.titlebarAppearsTransparent = true
        window.backgroundColor = NSColor(red: 0.969, green: 0.969, blue: 0.957, alpha: 1)
        window.minSize = NSSize(width: 900, height: 600)
        window.contentView = webView
        window.setFrameAutosaveName("CreceMain")
        if !window.setFrameUsingName("CreceMain") { window.center() }
        window.makeKeyAndOrderFront(nil)

        // Margen superior para que los botones de la ventana no tapen el contenido
        let css = "body{padding-top:0} .side{padding-top:44px!important} .main{padding-top:44px!important}"
        let js = "const s=document.createElement('style');s.textContent=\(String(reflecting: css));document.documentElement.appendChild(s);"
        cfg.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: true))

        let web = Bundle.main.resourceURL!.appendingPathComponent("web", isDirectory: true)
        webView.loadFileURL(web.appendingPathComponent("index.html"), allowingReadAccessTo: web)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }

    // <input type="file"> (importar copia, subir foto)
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let p = NSOpenPanel()
        p.canChooseFiles = true
        p.canChooseDirectories = false
        p.allowsMultipleSelection = parameters.allowsMultipleSelection
        p.beginSheetModal(for: window) { r in completionHandler(r == .OK ? p.urls : nil) }
    }

    // Los enlaces externos se abren en el navegador
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = action.request.url, url.scheme == "http" || url.scheme == "https" {
            NSWorkspace.shared.open(url)
            return decisionHandler(.cancel)
        }
        decisionHandler(.allow)
    }

    private func buildMenu() {
        let main = NSMenu()
        let appItem = NSMenuItem(); main.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "Acerca de Crece", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Ocultar Crece", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Salir de Crece", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu

        let editItem = NSMenuItem(); main.addItem(editItem)
        let edit = NSMenu(title: "Edición")
        edit.addItem(withTitle: "Deshacer", action: Selector(("undo:")), keyEquivalent: "z")
        edit.addItem(withTitle: "Rehacer", action: Selector(("redo:")), keyEquivalent: "Z")
        edit.addItem(.separator())
        edit.addItem(withTitle: "Cortar", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: "Copiar", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "Pegar", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "Seleccionar todo", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = edit

        let winItem = NSMenuItem(); main.addItem(winItem)
        let win = NSMenu(title: "Ventana")
        win.addItem(withTitle: "Minimizar", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        win.addItem(withTitle: "Cerrar", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        winItem.submenu = win
        NSApp.windowsMenu = win
        NSApp.mainMenu = main
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
