// Dibuja el icono de la app (árbol minimalista) en PNG de 1024 px
import Cocoa
let size: CGFloat = 1024
let img = NSImage(size: NSSize(width: size, height: size))
img.lockFocus()
let ctx = NSGraphicsContext.current!.cgContext
let inset: CGFloat = 100
let rect = CGRect(x: inset, y: inset, width: size - inset * 2, height: size - inset * 2)
let bg = NSBezierPath(roundedRect: rect, xRadius: 185, yRadius: 185)
NSColor(red: 0.969, green: 0.969, blue: 0.957, alpha: 1).setFill(); bg.fill()
NSColor(red: 0.85, green: 0.85, blue: 0.82, alpha: 1).setStroke(); bg.lineWidth = 4; bg.stroke()
let ink = NSColor(red: 0.11, green: 0.11, blue: 0.10, alpha: 1)
let green = NSColor(red: 0.365, green: 0.608, blue: 0.42, alpha: 1)
// suelo
ctx.setStrokeColor(NSColor(red: 0.8, green: 0.8, blue: 0.77, alpha: 1).cgColor); ctx.setLineWidth(10); ctx.setLineCap(.round)
ctx.move(to: CGPoint(x: 300, y: 270)); ctx.addLine(to: CGPoint(x: 724, y: 270)); ctx.strokePath()
// tronco
ctx.setStrokeColor(ink.cgColor); ctx.setLineWidth(34)
ctx.move(to: CGPoint(x: 512, y: 272)); ctx.addLine(to: CGPoint(x: 512, y: 520)); ctx.strokePath()
// copa
for (x, y, r) in [(512.0, 600.0, 170.0), (420.0, 540.0, 115.0), (604.0, 540.0, 115.0)] {
    let c = CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)
    ctx.setFillColor(green.withAlphaComponent(0.18).cgColor); ctx.fillEllipse(in: c)
    ctx.setStrokeColor(green.cgColor); ctx.setLineWidth(12); ctx.strokeEllipse(in: c)
}
// frutos
ctx.setFillColor(NSColor(red: 0.85, green: 0.51, blue: 0.37, alpha: 1).cgColor)
for (x, y) in [(455.0, 640.0), (580.0, 600.0), (500.0, 520.0)] { ctx.fillEllipse(in: CGRect(x: x - 26, y: y - 26, width: 52, height: 52)) }
img.unlockFocus()
let rep = NSBitmapImageRep(data: img.tiffRepresentation!)!
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
