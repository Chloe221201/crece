'use strict';
/* ================= Utilidades ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addD = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const todayS = () => ymd(new Date());
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dateES = s => { const d = parseD(s); return `${cap(DIAS[d.getDay()])}, ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
const shortES = s => { const d = parseD(s); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`; };
const monthES = ym => `${cap(MESES[+ym.slice(5) - 1])} ${ym.slice(0, 4)}`;
const md = s => `${+s.slice(8)}/${+s.slice(5, 7)}`;
const sum = (a, f) => a.reduce((x, y) => x + f(y), 0);
const eachDay = (a, b) => { const r = []; for (let d = a; d <= b; d = addD(d, 1)) r.push(d); return r; };
const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return ymd(new Date(y, m, 0)); };
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ================= Reglas del juego ================= */
const ATTRS = [
  { k: 'career', n: 'Carrera', c: '#c8664b' },
  { k: 'wealth', n: 'Finanzas', c: '#c79a3a' },
  { k: 'health', n: 'Salud', c: '#5d9b6b' },
  { k: 'growth', n: 'Crecimiento', c: '#6f68b8' },
  { k: 'happy', n: 'Felicidad', c: '#c76b88' },
  { k: 'social', n: 'Social', c: '#4f8fbf' },
];
const AT = Object.fromEntries(ATTRS.map(a => [a.k, a]));
const tag = k => `<span class="tag" style="--c:${AT[k].c}">${AT[k].n}</span>`;
const DIFF = { easy: { n: 'Fácil', exp: 5, coin: 3 }, normal: { n: 'Normal', exp: 10, coin: 5 }, hard: { n: 'Reto', exp: 20, coin: 10 } };
const REPEAT = { daily: 'Cada día', weekday: 'Entre semana', weekend: 'Fines de semana', once: 'Una vez' };
const PRIO = { normal: 'Normal', high: 'Importante' };
// Atributos: el peso de cada registro se reduce a la mitad cada 14 días (los días de descanso no cuentan).
// 100 = ganar de forma constante 20 XP al día en ese atributo.
const HALF_LIFE = 14, FULL_DAILY = 20;
const FULL_SCORE = FULL_DAILY / (1 - Math.pow(0.5, 1 / HALF_LIFE));
const STAGES = [
  [0, 'Semilla', 'Todo empieza aquí: ya has plantado la esperanza.'],
  [100, 'Brote', 'Asoma la primera hoja; todo está pasando en silencio.'],
  [300, 'Plantón', 'Las raíces se afianzan. Despacio también se llega.'],
  [600, 'Árbol joven', 'Las ramas se abren día a día, igual que tú.'],
  [1000, 'En flor', 'Ha florecido: cada día constante está brillando.'],
  [2000, 'Con frutos', 'El esfuerzo por fin da frutos dulces.'],
  [4000, 'Frondoso', 'Lleno de vida: estás viviendo como te gusta.'],
];
const stageOf = exp => { let i = 0; STAGES.forEach((s, j) => { if (exp >= s[0]) i = j; }); return i; };
const TITLES = [[1, 'Primeros pasos'], [5, 'Aprendiz'], [10, 'Constancia'], [15, 'Exploración'], [20, 'Diseño de vida'], [30, 'Arquitectura feliz'], [50, 'Maestría']];
const titleOf = lv => { let t = TITLES[0][1]; TITLES.forEach(([l, n]) => { if (lv >= l) t = n; }); return t; };
const BADGES = [
  ['first', 'Primer paso', '1', 'Completa tu primera tarea', s => s.taskCount >= 1],
  ['d3', 'Tres días', '3d', 'Racha de 3 días', s => s.maxStreak >= 3],
  ['d7', 'Una semana', '7d', 'Racha de 7 días', s => s.maxStreak >= 7],
  ['d21', 'Veintiún días', '21d', 'Racha de 21 días', s => s.maxStreak >= 21],
  ['d30', 'Un mes firme', '30d', 'Racha de 30 días', s => s.maxStreak >= 30],
  ['t100', 'Cien cosas', '100', 'Completa 100 tareas', s => s.taskCount >= 100],
  ['book', 'Ratos de lectura', 'Aa', '30 tareas de Crecimiento', s => s.cnt.growth >= 30],
  ['vital', 'Pura energía', '+', '30 tareas de Salud', s => s.cnt.health >= 30],
  ['wish1', 'Primer capricho', '♡', 'Canjea tu primera recompensa', s => s.redCount >= 1],
  ['bank', 'Pequeña hucha', '500', 'Gana 500 monedas en total', s => s.earned >= 500],
  ['bloom', 'Floración', '✿', '1000 XP: el árbol florece', s => s.exp >= 1000],
  ['fruit', 'Cosecha', '●', '2000 XP: el árbol da frutos', s => s.exp >= 2000],
  ['all', 'En todo', '6', 'XP en los seis atributos', s => ATTRS.every(a => s.raw[a.k] > 0)],
  ['goal', 'Propósito cumplido', '✓', 'Cumple un propósito', s => s.goalsDone >= 1],
  ['lv10', 'Nivel 10', 'L10', 'Llega al nivel 10', s => s.level >= 10],
  ['lv20', 'Nivel 20', 'L20', 'Llega al nivel 20', s => s.level >= 20],
  ['mood', 'Coleccionista', '10', 'Anota 10 días de ánimo o diario', s => s.diary >= 10],
  ['rest', 'Saber descansar', '~', 'Marca tu primer día de descanso', s => s.rest >= 1],
  ['gift5', 'Mimos merecidos', '5♡', 'Canjea 5 recompensas', s => s.redCount >= 5],
  ['lush', 'Frondosidad', '✦', '4000 XP: el árbol frondoso', s => s.exp >= 4000],
];
const MOODS = ['😄', '😊', '🥰', '😌', '😐', '😔', '😢', '😤'];
const NAV = [
  ['home', 'Mi mundo'], ['tasks', 'Tareas'], ['attrs', 'Atributos'], ['tree', 'Mi árbol'], '-',
  ['shop', 'Recompensas'], ['badges', 'Logros'], ['calendar', 'Calendario'], '-',
  ['goals', 'Propósitos del año'], ['mgoals', 'Propósitos del mes'], '-',
  ['report', 'Informe'], ['data', 'Datos'], ['settings', 'Ajustes'],
];
const PAGE_KEYS = NAV.filter(n => n !== '-').map(n => n[0]);

/* ================= Almacenamiento =================
   Dentro de Crece.app: base de datos SQLite gestionada por la app nativa (puente WebKit).
   En un navegador normal: localStorage como alternativa. */
const NATIVE = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.store);
const bridge = (op, args = {}) => window.webkit.messageHandlers.store.postMessage({ op, ...args });
const LKEY = { real: 'crece_real_v1', demo: 'crece_demo_v1' };
let MODE = 'real', S = null, LC = null, DB_OK = true;

function defaultTasks(from) {
  return [
    ['Leer 20 minutos', 'growth', 'easy'], ['30 minutos de ejercicio', 'health', 'normal'], ['Terminar una tarea importante', 'career', 'hard'],
    ['Anotar los gastos del día', 'wealth', 'easy'], ['Cocinarme algo que me guste', 'happy', 'normal'], ['Escribir a un amigo', 'social', 'easy'],
    ['Dormir antes de las 23:00', 'health', 'easy'], ['Aprender algo nuevo', 'growth', 'normal'], ['Una frase en el diario', 'growth', 'easy'],
  ].map(([name, attr, diff]) => ({ id: uid(), name, attr, diff, repeat: 'daily', prio: 'normal', from, date: from, active: true }));
}
function defaultWishes() {
  return [['Un café especial', 30], ['Un ramo de flores', 50], ['Ir al cine', 80], ['Un libro que me apetezca', 150],
    ['Un masaje', 300], ['Esa prenda que me encanta', 500], ['Escapada de fin de semana', 1000], ['El viaje soñado', 3000]]
    .map(([name, cost]) => ({ id: uid(), name, cost, repeat: false }));
}
function freshState() {
  const t = todayS();
  return {
    v: 1, created: t,
    profile: { name: '梦', avatar: '', title: 'Juego de la vida 2027', motto: 'Cuídate como a tu personaje favorito y vive los días como te gustan.', quote: 'Un nuevo día, una nueva ilusión.', year: 2027 },
    tasks: defaultTasks(t), logs: [], days: {}, wishes: defaultWishes(), redemptions: [], goals: [], badges: {},
  };
}
function migrate(s) {
  const f = freshState();
  s.profile = { ...f.profile, ...(s.profile || {}) };
  for (const k of ['tasks', 'logs', 'wishes', 'redemptions', 'goals']) if (!Array.isArray(s[k])) s[k] = [];
  s.days ||= {}; s.badges ||= {};
  s.goals.forEach(g => { g.subs ||= []; g.linked ||= []; g.scope ||= 'year'; });
  return s;
}
async function readRaw(mode) {
  if (NATIVE) return await bridge('load', { mode });
  return localStorage.getItem(LKEY[mode]);
}
async function load() {
  LC = null;
  let raw = null;
  try { raw = await readRaw(MODE); setDb(true); } catch (e) { console.error(e); setDb(false); }
  if (raw) { try { S = migrate(JSON.parse(raw)); return; } catch (e) { console.error(e); } }
  S = MODE === 'demo' ? genDemo() : freshState();
  save();
}
function save() {
  LC = null;
  S.savedAt = Date.now();
  const json = JSON.stringify(S);
  if (!NATIVE) { localStorage.setItem(LKEY[MODE], json); return; }
  bridge('save', { mode: MODE, json, savedAt: S.savedAt }).then(() => setDb(true)).catch(e => { console.error(e); setDb(false); });
}
async function savePrefs() {
  const p = JSON.stringify({ mode: MODE });
  if (NATIVE) { try { await bridge('save', { mode: 'prefs', json: p, savedAt: Date.now() }); } catch (e) { } } else localStorage.setItem('crece_prefs', p);
}
async function loadPrefs() {
  try { const raw = NATIVE ? await bridge('load', { mode: 'prefs' }) : localStorage.getItem('crece_prefs'); if (raw) MODE = JSON.parse(raw).mode === 'demo' ? 'demo' : 'real'; } catch (e) { }
}
function setDb(ok) {
  const was = DB_OK; DB_OK = ok;
  const el = $('#dbline'); if (el) el.innerHTML = dbLabel();
  if (was && !ok) toast('No se pudo guardar en la base de datos');
}
const dbLabel = () => NATIVE ? `<i class="${DB_OK ? '' : 'off'}"></i>${DB_OK ? 'Guardado en la base de datos' : 'Error al guardar'}` : '<i class="off"></i>Modo navegador (sin base de datos)';
function logsOn(d) {
  if (!LC) { LC = {}; S.logs.forEach(l => (LC[l.date] ||= []).push(l)); }
  return LC[d] || [];
}

/* ================= Cálculos ================= */
function appliesOn(t, d) {
  if (!t.active || t.from > d) return false;
  const w = parseD(d).getDay();
  if (t.repeat === 'weekday') return w >= 1 && w <= 5;
  if (t.repeat === 'weekend') return w === 0 || w === 6;
  if (t.repeat === 'once') return t.date === d;
  return true;
}
const tasksFor = d => S.tasks.filter(t => appliesOn(t, d));
function dayInfo(d) {
  const done = logsOn(d), ids = new Set(tasksFor(d).map(t => t.id));
  done.forEach(l => ids.add(l.taskId));
  const rec = S.days[d] || {};
  return { d, done, planned: ids.size, exp: sum(done, l => l.exp), coins: sum(done, l => l.coins), rate: ids.size ? done.length / ids.size : 0, rest: !!rec.rest, mood: rec.mood || '', diary: rec.diary || '' };
}
function stats(cut = todayS()) {
  const logs = S.logs.filter(l => l.date <= cut);
  const raw = {}, cnt = {}, live = {}, last = {};
  ATTRS.forEach(a => { raw[a.k] = 0; cnt[a.k] = 0; live[a.k] = 0; last[a.k] = null; });
  let exp = 0, earned = 0;
  for (const l of logs) { exp += l.exp; earned += l.coins; raw[l.attr] += l.exp; cnt[l.attr]++; }
  const reds = S.redemptions.filter(r => r.date <= cut);
  const spent = sum(reds, r => r.cost), level = Math.floor(exp / 100) + 1;
  const isRest = x => !!(S.days[x] && S.days[x].rest);
  const act = new Set(logs.map(l => l.date));
  const dayEntries = Object.entries(S.days).filter(([d]) => d <= cut);
  dayEntries.forEach(([d, v]) => { if (v.rest) act.add(d); });
  let d = cut, streak = 0;
  if (!act.has(d)) d = addD(d, -1);
  while (act.has(d)) { streak++; d = addD(d, -1); }
  let mx = 0, run = 0, prev = null;
  for (const x of [...act].sort()) { run = prev && addD(prev, 1) === x ? run + 1 : 1; mx = Math.max(mx, run); prev = x; }
  const age = { [cut]: 0 }, first = logs.reduce((m, l) => l.date < m ? l.date : m, cut);
  for (let x = cut; x > first;) { const p = addD(x, -1); age[p] = age[x] + (isRest(x) ? 0 : 1); x = p; }
  for (const l of logs) { live[l.attr] += l.exp * Math.pow(0.5, age[l.date] / HALF_LIFE); if (!last[l.attr] || l.date > last[l.attr]) last[l.attr] = l.date; }
  const idx = {}, idle = {};
  ATTRS.forEach(a => { idx[a.k] = Math.min(100, Math.round(live[a.k] / FULL_SCORE * 100)); idle[a.k] = last[a.k] ? age[last[a.k]] : null; });
  return {
    exp, earned, spent, coins: earned - spent, level, streak, maxStreak: mx, raw, cnt, idx, idle,
    taskCount: logs.length, redCount: reds.length,
    diary: dayEntries.filter(([, v]) => v.diary || v.mood).length, rest: dayEntries.filter(([, v]) => v.rest).length,
    goalsDone: S.goals.filter(g => g.done && g.doneDate <= cut).length,
    toNext: level * 100 - exp, stage: stageOf(exp), title: titleOf(level),
  };
}
function periodStats(a, b) {
  const days = eachDay(a, b).map(dayInfo), logs = days.flatMap(x => x.done), work = days.filter(x => !x.rest && x.planned);
  const attr = {}; ATTRS.forEach(x => attr[x.k] = 0); logs.forEach(l => attr[l.attr] += l.exp);
  const pl = sum(work, x => x.planned);
  return {
    days, logs, tasks: logs.length, exp: sum(logs, l => l.exp), coins: sum(logs, l => l.coins), attr,
    rate: pl ? Math.round(sum(work, x => x.done.length) / pl * 100) : 0,
    newBadges: Object.values(S.badges).filter(d => d >= a && d <= b).length,
  };
}
function range(kind) {
  const T = todayS(), w = (parseD(T).getDay() + 6) % 7;
  if (kind === 'today') return [T, T];
  if (kind === 'week') return [addD(T, -w), T];
  if (kind === 'month') return [T.slice(0, 8) + '01', T];
  return [T.slice(0, 5) + '01-01', T];
}
function checkBadges(cut = todayS(), silent = false) {
  const st = stats(cut);
  BADGES.forEach(([id, n, , , cond]) => { if (!S.badges[id] && cond(st)) { S.badges[id] = cut; if (!silent) setTimeout(() => toast(`Nuevo logro: ${n}`), 400); } });
}
function pushLog(t, date) { const df = DIFF[t.diff]; S.logs.push({ id: uid(), date, taskId: t.id, name: t.name, attr: t.attr, exp: df.exp, coins: df.coin, at: Date.now() }); }

/* ================= Datos de demostración ================= */
function genDemo() {
  const keep = S, T = todayS(), start = addD(T, -40);
  S = freshState(); S.created = start; S.tasks = defaultTasks(start);
  const rnd = mulberry32(20261222), W = S.wishes, plan = { 10: W[0], 20: W[1], 30: W[3], 36: W[4] };
  const diaries = ['Hoy también me he cuidado.', 'He leído una frase preciosa.', 'Después de entrenar me siento ligera.', 'Larga charla con una amiga.', 'Gran avance en el trabajo.', 'Me he hecho una tortilla riquísima.', 'Cansada, pero lo he conseguido.', 'Qué atardecer tan bonito.', 'He aprendido un truco nuevo.', 'Pronto a dormir, pronto en pie.'];
  const ym = T.slice(0, 7);
  S.goals = [
    { id: uid(), scope: 'year', attr: 'growth', title: 'Leer cada día', desc: '20 minutos al día, que leer sea tan natural como respirar.', deadline: '2027-06-30', subs: [{ t: 'Terminar el primer libro', done: true }, { t: 'Preparar un rincón de lectura', done: true }, { t: '30 días seguidos leyendo', done: true }, { t: 'Terminar el tercer libro', done: false }], linked: [S.tasks[0].id, S.tasks[8].id], done: false },
    { id: uid(), scope: 'year', attr: 'happy', title: 'Un viaje sola', desc: 'Ver el mundo también en buena compañía: la mía.', deadline: '2027-10-01', subs: [{ t: 'Elegir la ciudad', done: true }, { t: 'Ahorrar para el viaje', done: false }, { t: 'Hacer la lista de la maleta', done: false }], linked: [], done: false },
    { id: uid(), scope: 'year', attr: 'happy', title: 'Cinco platos estrella', desc: 'Que la cocina huela a hogar.', deadline: '2027-03-01', subs: ['Tortilla', 'Alitas', 'Costillas', 'Pescado al horno', 'Tiramisú'].map(t => ({ t, done: true })), linked: [S.tasks[4].id], done: true, doneDate: addD(start, 26) },
  ];
  S.goals.push({ id: uid(), scope: 'month', month: ym, parent: S.goals[0].id, attr: 'growth', title: 'Terminar una novela', desc: 'Una de las del montón de pendientes.', deadline: monthEnd(ym), subs: [{ t: 'Primera mitad', done: true }, { t: 'Segunda mitad', done: false }], linked: [S.tasks[0].id], done: false });
  let i = 0;
  for (let d = start; d <= T; d = addD(d, 1), i++) {
    if (d === T) S.tasks.slice(0, 4).forEach(t => pushLog(t, d));
    else if (i > 3 && rnd() < 0.06) S.days[d] = { rest: true, mood: '😌', diary: 'Descansar también es crecer.' };
    else { const p = Math.min(0.95, 0.45 + i * 0.012 + rnd() * 0.25); S.tasks.forEach(t => { if (rnd() < p) pushLog(t, d); }); }
    if (d !== T && !S.days[d] && rnd() < 0.4) S.days[d] = { mood: MOODS[Math.floor(rnd() * 4)], diary: diaries[Math.floor(rnd() * diaries.length)] };
    const w = plan[i];
    if (w && stats(d).coins >= w.cost) S.redemptions.push({ id: uid(), wishId: w.id, name: w.name, cost: w.cost, date: d });
    LC = null; checkBadges(d, true);
  }
  const out = S; S = keep; LC = null; return out;
}

/* ================= Gráficos (SVG) ================= */
const niceMax = m => Math.max(3, Math.ceil(m * 1.15 / 3) * 3);
function treeSVG(stage) {
  const ink = '#1c1c1a', bx = 300, by = 300, rnd = mulberry32(7);
  let s = `<svg viewBox="0 0 600 340" class="chart"><line x1="40" y1="${by}" x2="560" y2="${by}" stroke="#d9d8d2" stroke-width="1.5"/>`;
  if (stage === 0) return s + `<ellipse cx="${bx}" cy="${by - 6}" rx="7" ry="5" fill="${ink}"/></svg>`;
  if (stage === 1) return s + `<path d="M${bx} ${by} V${by - 46}" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/><path d="M${bx} ${by - 40} q-26 -6 -30 -26 q24 2 30 26z" fill="#5d9b6b"/><path d="M${bx} ${by - 46} q22 -10 26 -32 q-22 4 -26 32z" fill="#7fb38b"/></svg>`;
  const cfg = { 2: [95, 34], 3: [120, 58], 4: [132, 72], 5: [140, 84], 6: [146, 98] }[stage], [th, R] = cfg, cy = by - th - R * .35;
  const w = 3 + stage * 1.6;
  s += `<path d="M${bx} ${by} V${by - th}" stroke="${ink}" stroke-width="${w}" stroke-linecap="round"/>`;
  if (stage >= 3) s += `<path d="M${bx} ${by - th * .55} L${bx - R * .55} ${cy + R * .15}" stroke="${ink}" stroke-width="${w * .55}" stroke-linecap="round"/><path d="M${bx} ${by - th * .65} L${bx + R * .55} ${cy + R * .05}" stroke="${ink}" stroke-width="${w * .55}" stroke-linecap="round"/>`;
  const blobs = stage === 2 ? [[0, 0, 1], [-.7, .3, .6], [.7, .3, .6]] : [[0, 0, 1], [-.65, .2, .65], [.65, .2, .65], [-.35, -.5, .6], [.4, -.5, .6], [0, .4, .55]];
  blobs.forEach(([x, y, r]) => s += `<circle cx="${(bx + x * R).toFixed(1)}" cy="${(cy + y * R).toFixed(1)}" r="${(r * R).toFixed(1)}" fill="rgba(93,155,107,.16)" stroke="#5d9b6b" stroke-width="1.5"/>`);
  const pts = n => { const o = rnd() * 6; return Array.from({ length: n }, (_, k) => { const a = o + k / n * Math.PI * 2 + (rnd() - .5) * .5, rr = (k % 3 === 0 ? .3 : .68 + rnd() * .2) * R; return [bx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .85]; }); };
  if (stage >= 4) pts(stage === 4 ? 10 : 7).forEach(([x, y]) => s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" fill="#c76b88"/>`);
  if (stage >= 5) pts(stage === 5 ? 7 : 11).forEach(([x, y]) => s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7.5" fill="#d9825f"/>`);
  return s + '</svg>';
}
function radarSVG(vals, { w = 340, h = 280 } = {}) {
  const cx = w / 2, cy = h / 2 + 4, R = Math.min(w, h) / 2 - 56;
  const pt = (i, r) => { const a = -Math.PI / 2 + i * Math.PI / 3; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  const poly = r => ATTRS.map((_, i) => pt(i, r).map(v => v.toFixed(1)).join(',')).join(' ');
  let s = `<svg viewBox="0 0 ${w} ${h}" class="chart">`;
  [1, .66, .33].forEach(k => s += `<polygon points="${poly(R * k)}" fill="none" stroke="#e8e7e1"/>`);
  ATTRS.forEach((_, i) => { const [x, y] = pt(i, R); s += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#efeee9"/>`; });
  const dp = ATTRS.map((a, i) => pt(i, R * Math.max(.03, vals[a.k] / 100)));
  s += `<polygon points="${dp.map(p => p.join(',')).join(' ')}" fill="rgba(28,28,26,.06)" stroke="#1c1c1a" stroke-width="1.5" stroke-linejoin="round"/>`;
  dp.forEach(([x, y], i) => s += `<circle cx="${x}" cy="${y}" r="3.5" fill="${ATTRS[i].c}"/>`);
  ATTRS.forEach((a, i) => { const [x, y] = pt(i, R + 28); s += `<text x="${x}" y="${y - 1}" text-anchor="middle" font-size="12" fill="#4a4a46">${a.n}</text><text x="${x}" y="${y + 14}" text-anchor="middle" font-size="12" font-weight="600" fill="#1c1c1a">${vals[a.k]}</text>`; });
  return s + '</svg>';
}
function barSVG(items, { h = 190 } = {}) {
  const n = items.length, W = Math.max(340, n * 64), pl = 30, pb = 26, pt = 22, ch = h - pb - pt, top = niceMax(Math.max(0, ...items.map(i => i.value))), bw = Math.min(28, (W - pl) / n * .4);
  let s = `<svg viewBox="0 0 ${W} ${h}" class="chart">`;
  for (let k = 0; k <= 3; k++) { const y = pt + ch - ch * k / 3; s += `<line x1="${pl}" x2="${W}" y1="${y}" y2="${y}" class="gl"/><text x="${pl - 8}" y="${y + 4}" text-anchor="end" class="ax">${Math.round(top * k / 3)}</text>`; }
  items.forEach((it, i) => {
    const cx = pl + (W - pl) / n * (i + .5), bh = ch * it.value / top, y = pt + ch - bh;
    if (bh > 0) s += `<rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${bh}" rx="3" fill="${it.hi ? '#1c1c1a' : '#cfd9d2'}"/>`;
    s += `<text x="${cx}" y="${y - 6}" text-anchor="middle" class="vl">${it.value}</text><text x="${cx}" y="${h - 6}" text-anchor="middle" class="ax">${it.label}</text>`;
  });
  return s + '</svg>';
}
function lineSVG(items, { h = 210, color = '#1c1c1a' } = {}) {
  const n = items.length, W = Math.max(520, n * 30), pl = 32, pr = 14, pt = 16, pb = 26, ch = h - pt - pb, cw = W - pl - pr;
  const top = niceMax(Math.max(0, ...items.map(i => i.value)));
  const x = i => n === 1 ? pl + cw / 2 : pl + cw * i / (n - 1), y = v => pt + ch - ch * v / top;
  let s = `<svg viewBox="0 0 ${W} ${h}" class="chart">`;
  for (let k = 0; k <= 3; k++) { const yy = pt + ch - ch * k / 3; s += `<line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" class="gl"/><text x="${pl - 8}" y="${yy + 4}" text-anchor="end" class="ax">${Math.round(top * k / 3)}</text>`; }
  const P = items.map((it, i) => [x(i).toFixed(1), y(it.value).toFixed(1)]);
  if (n > 1) s += `<path d="M${P[0][0]} ${pt + ch} L${P.map(p => p.join(' ')).join(' L')} L${P[n - 1][0]} ${pt + ch}Z" fill="${color}" opacity=".05"/><path d="M${P.map(p => p.join(' ')).join(' L')}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>`;
  const step = Math.ceil(n / 8);
  P.forEach(([px, py], i) => { s += `<circle cx="${px}" cy="${py}" r="2.8" fill="#fff" stroke="${color}" stroke-width="1.5"><title>${items[i].label}: ${items[i].value}</title></circle>`; if (i % step === 0 || i === n - 1) s += `<text x="${px}" y="${h - 6}" text-anchor="middle" class="ax">${items[i].label}</text>`; });
  return s + '</svg>';
}
function donutSVG(segs, center, sub) {
  const total = sum(segs, s => s.value), r = 70, C = 2 * Math.PI * r;
  let s = `<svg viewBox="0 0 200 200" class="chart" style="max-width:200px"><circle cx="100" cy="100" r="${r}" fill="none" stroke="#f0efea" stroke-width="14"/>`, off = 0;
  if (total) segs.forEach(sg => { const len = sg.value / total * C; if (len > 0) s += `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${sg.color}" stroke-width="14" stroke-dasharray="${Math.max(0, len - 2)} ${C - len + 2}" stroke-dashoffset="${-off}" transform="rotate(-90 100 100)"/>`; off += len; });
  return s + `<text x="100" y="104" text-anchor="middle" font-size="30" font-weight="300" fill="#1c1c1a">${center}</text><text x="100" y="126" text-anchor="middle" font-size="12" fill="#8c8b84">${sub}</text></svg>`;
}

/* ================= Componentes ================= */
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 2300); setTimeout(() => t.remove(), 2800);
}
function modal(title, body, { onOk, okText = 'Guardar', wide = false } = {}) {
  const m = document.createElement('div'); m.className = 'mask';
  m.innerHTML = `<div class="dlg ${wide ? 'wide' : ''}"><div class="dlg-h"><span>${title}</span><button class="x" type="button" aria-label="Cerrar">×</button></div><div class="dlg-b">${body}</div>${onOk ? `<div class="dlg-f"><button class="btn cancel" type="button">Cancelar</button><button class="btn primary ok" type="button">${okText}</button></div>` : ''}</div>`;
  document.body.appendChild(m);
  const close = () => { m.remove(); document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  $('.x', m).onclick = close; $('.cancel', m)?.addEventListener('click', close);
  m.addEventListener('mousedown', e => { if (e.target === m) close(); });
  $('.ok', m)?.addEventListener('click', async () => { if (await onOk(m) !== false) close(); });
  setTimeout(() => $('input:not([type=checkbox]),textarea', m)?.focus(), 30);
  return m;
}
const confirmBox = (msg, onYes, okText = 'Aceptar') => modal('¿Seguro?', `<p style="margin:0;line-height:1.6">${msg}</p>`, { okText, onOk: onYes });
const fv = (m, n) => m.querySelector(`[name="${n}"]`)?.value?.trim() ?? '';
const opts = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v}</option>`).join('');
const attrOpts = cur => ATTRS.map(a => `<option value="${a.k}" ${a.k === cur ? 'selected' : ''}>${a.n}</option>`).join('');
const kpi = (label, v, unit = '') => `<div class="kpi"><div class="eyebrow">${label}</div><div class="v">${v}${unit ? `<small>${unit}</small>` : ''}</div></div>`;
const bar = (p, color) => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, p))}%;${color ? 'background:' + color : ''}"></i></div>`;
const tabs = (list, cur, act) => `<div class="tabs">${list.map(([k, n]) => `<button class="${k === cur ? 'on' : ''}" data-act="${act}" data-v="${k}">${n}</button>`).join('')}</div>`;
const avatarHTML = (p) => p.avatar && p.avatar.startsWith('data:') ? `<img src="${p.avatar}" alt="">` : esc((p.name || '·').slice(0, 1));
const idleHint = n => n === null ? '<div class="r">Aún sin empezar</div>' : n >= 7 ? `<div class="w">${n} días sin practicar · bajando</div>` : '';
const pageHead = (title, sub, acts = '') => `<div class="page-h"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;

/* ================= Render ================= */
let cur = PAGE_KEYS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
const UI = { taskDate: todayS(), taskTab: 'list', attrPeriod: 'month', attrSel: '', shopTab: 'list', badgeTab: 'all', calMonth: todayS().slice(0, 7), goalTab: { year: 'doing', month: 'doing' }, goalMonth: todayS().slice(0, 7), report: 'week', avatarPick: null };
function render() {
  LC = null;
  const st = stats(), p = S.profile;
  let i = 0;
  $('#side').innerHTML = `<div class="me"><div class="avatar">${avatarHTML(p)}</div><div><b>${esc(p.name)}</b><span>Nivel ${st.level} · ${st.title}</span></div></div>
    <nav class="nav">${NAV.map(n => n === '-' ? '<div class="sep"></div>' : `<a class="${n[0] === cur ? 'on' : ''}" data-act="go" data-p="${n[0]}"><span class="n">${pad(++i)}</span>${n[1]}</a>`).join('')}</nav>
    <div class="side-foot"><div class="seg"><button class="${MODE === 'real' ? 'on' : ''}" data-act="mode" data-v="real">Mis datos</button><button class="${MODE === 'demo' ? 'on' : ''}" data-act="mode" data-v="demo">Demo</button></div>
    <div class="dbline" id="dbline">${dbLabel()}</div></div>`;
  $('#main').innerHTML = PAGES[cur](st);
  document.title = p.title;
}
const PAGES = {};

PAGES.home = st => {
  const T = todayS(), today = tasksFor(T), done = logsOn(T), doneIds = new Set(done.map(l => l.taskId)), stg = STAGES[st.stage];
  const total = Math.max(today.length, done.length);
  const wishes = S.wishes.filter(w => w.repeat || !S.redemptions.some(r => r.wishId === w.id)).sort((a, b) => a.cost - b.cost).slice(0, 4);
  const got = BADGES.filter(b => S.badges[b[0]]).sort((a, b) => S.badges[b[0]].localeCompare(S.badges[a[0]])).slice(0, 2);
  const show = [...got, ...BADGES.filter(b => !S.badges[b[0]])].slice(0, 4);
  const ym = T.slice(0, 7), mg = S.goals.filter(g => g.scope === 'month' && g.month === ym);
  return `${pageHead(esc(S.profile.title), esc(S.profile.motto), `<span class="muted small">${dateES(T)}</span>`)}
  <div class="grid g4">${kpi('Nivel', st.level)}${kpi('Experiencia', st.exp, 'XP')}${kpi('Monedas', st.coins)}${kpi('Racha', st.streak, st.streak === 1 ? 'día' : 'días')}</div>
  <div class="grid g32 mt">
    <div class="card"><div class="card-h"><h2>Hoy</h2><div class="acts"><span class="chip ${total && done.length === total ? 'ok' : ''}">${done.length}/${total} hechas</span><button class="btn sm" data-act="addTask">Añadir</button></div></div>
      <div class="list">${today.length ? today.map(t => taskRow(t, T, doneIds.has(t.id), true)).join('') : '<div class="empty">No hay tareas para hoy. <a href="#" data-act="addTask">Añade una</a>.</div>'}</div></div>
    <div class="stack">
      <div class="card" style="cursor:pointer" data-act="go" data-p="tree"><div class="card-h"><h2>Mi árbol</h2><span class="chip">${stg[1]}</span></div><div class="tree-box">${treeSVG(st.stage)}</div>
        <p class="small muted" style="margin:12px 0 8px">Faltan ${st.toNext} XP para el nivel ${st.level + 1}</p>${bar(100 - st.toNext)}</div>
      <div class="card"><div class="card-h"><h2>Atributos</h2><button class="btn ghost sm" data-act="go" data-p="attrs">Ver detalle</button></div>
        <div class="legend" style="grid-template-columns:1fr">${ATTRS.map(a => `<div><span class="nm">${a.n}</span>${bar(st.idx[a.k], a.c)}<b>${st.idx[a.k]}</b></div>`).join('')}</div></div>
    </div>
  </div>
  <div class="grid g2 mt">
    <div class="card"><div class="card-h"><h2>Recompensas cerca</h2><button class="btn ghost sm" data-act="go" data-p="shop">Ver todas</button></div>
      <div class="list">${wishes.map(w => `<div class="row"><div class="t"><b>${esc(w.name)}</b><div class="meta">${st.coins >= w.cost ? 'Ya puedes canjearla' : `Faltan ${w.cost - st.coins} monedas`}</div></div><span class="num">${w.cost} mon.</span></div>`).join('') || '<div class="empty">Añade alguna recompensa</div>'}</div></div>
    <div class="card"><div class="card-h"><h2>${cap(MESES[+ym.slice(5) - 1])}: propósitos</h2><button class="btn ghost sm" data-act="go" data-p="mgoals">Abrir</button></div>
      <div class="list">${mg.map(g => `<div class="row ${g.done ? 'done' : ''}"><div class="t"><b>${esc(g.title)}</b><div class="meta">${tag(g.attr)}${g.subs.length ? `${g.subs.filter(x => x.done).length}/${g.subs.length} pasos` : ''}</div></div>${g.done ? '<span class="chip ok">Cumplido</span>' : ''}</div>`).join('') || '<div class="empty">Sin propósitos este mes. <a href="#" data-act="go" data-p="mgoals">Escribe uno</a>.</div>'}</div></div>
  </div>
  <div class="card mt"><div class="card-h"><h2>Logros recientes</h2><button class="btn ghost sm" data-act="go" data-p="badges">${Object.keys(S.badges).length} de ${BADGES.length}</button></div><div class="badges mini">${show.map(badgeHTML).join('')}</div></div>
  <div class="mt" style="padding:24px 4px"><div class="quote">${esc(S.profile.quote)}</div><p class="muted small" style="margin:6px 0 0">Hoy llevas ${done.length} ${done.length === 1 ? 'cosa hecha' : 'cosas hechas'} · ${st.streak} ${st.streak === 1 ? 'día' : 'días'} de racha</p></div>`;
};
function badgeHTML([id, n, mk, desc]) {
  const d = S.badges[id];
  return `<div class="badge ${d ? '' : 'lock'}" title="${esc(desc)}"><div class="mk">${mk}</div><div><b>${n}</b><small>${d ? shortES(d) + ' ' + d.slice(0, 4) : desc}</small></div></div>`;
}
function taskRow(t, d, done, compact) {
  const df = DIFF[t.diff];
  return `<div class="row ${done ? 'done' : ''}"><span class="check ${done ? 'on' : ''}" data-act="toggle" data-id="${t.id}" data-d="${d}">${done ? '✓' : ''}</span>
  <div class="t"><b>${esc(t.name)}</b><div class="meta">${tag(t.attr)}${compact ? '' : `<span>${df.n} · +${df.exp} XP · +${df.coin} mon.</span><span>${REPEAT[t.repeat]}</span>`}${t.prio === 'high' ? '<span style="color:var(--warn)">Importante</span>' : ''}</div></div>
  ${compact ? `<span class="num">+${df.exp} XP</span>` : `<div class="acts"><button class="btn ghost sm" data-act="editTask" data-id="${t.id}">Editar</button><button class="btn ghost sm danger" data-act="delTask" data-id="${t.id}">Borrar</button></div>`}</div>`;
}

PAGES.tasks = st => {
  const d = UI.taskDate, info = dayInfo(d), doneIds = new Set(info.done.map(l => l.taskId)), list = tasksFor(d);
  const orphan = info.done.filter(l => !list.some(t => t.id === l.taskId));
  let body = '';
  if (UI.taskTab === 'list') {
    list.sort((a, b) => (b.prio === 'high') - (a.prio === 'high'));
    body = `<div class="card"><div class="list">${list.map(t => taskRow(t, d, doneIds.has(t.id))).join('')}${orphan.map(l => `<div class="row done"><span class="check on" data-act="toggle" data-id="${l.taskId}" data-d="${d}">✓</span><div class="t"><b>${esc(l.name)}</b><div class="meta">${tag(l.attr)}+${l.exp} XP · tarea borrada</div></div></div>`).join('')}${!list.length && !orphan.length ? '<div class="empty">No hay tareas para este día</div>' : ''}</div></div>`;
    const days = eachDay(addD(d, -6), d).map(x => ({ label: md(x), value: logsOn(x).length, hi: x === d }));
    body += `<div class="card mt"><div class="card-h"><h2>Últimos 7 días</h2><span class="muted small">Cada tarea da recompensa una vez al día; al desmarcarla se devuelve</span></div>${barSVG(days)}</div>`;
  } else if (UI.taskTab === 'all') {
    body = `<div class="card"><div class="list">${S.tasks.map(t => `<div class="row" style="${t.active ? '' : 'opacity:.5'}"><div class="t"><b>${esc(t.name)}</b><div class="meta">${tag(t.attr)}<span>${DIFF[t.diff].n} · +${DIFF[t.diff].exp} XP · +${DIFF[t.diff].coin} mon.</span><span>${REPEAT[t.repeat]}${t.repeat === 'once' ? ' · ' + shortES(t.date) : ''}</span>${t.prio === 'high' ? '<span style="color:var(--warn)">Importante</span>' : ''}</div></div>
      <div class="acts" style="opacity:1"><button class="btn ghost sm" data-act="pauseTask" data-id="${t.id}">${t.active ? 'Pausar' : 'Activar'}</button><button class="btn ghost sm" data-act="editTask" data-id="${t.id}">Editar</button><button class="btn ghost sm danger" data-act="delTask" data-id="${t.id}">Borrar</button></div></div>`).join('') || '<div class="empty">Aún no hay tareas</div>'}</div></div>`;
  } else {
    const dates = [...new Set(S.logs.map(l => l.date))].sort().reverse().slice(0, 45);
    body = `<div class="card">${dates.map(x => { const ls = logsOn(x); return `<div class="row" style="align-items:flex-start"><div class="t"><b>${dateES(x)}</b><div class="meta">${ls.map(l => esc(l.name)).join(' · ')}</div></div><span class="num">${ls.length} · +${sum(ls, l => l.exp)} XP</span></div>`; }).join('') || '<div class="empty">Aún no hay historial. Empieza hoy.</div>'}</div>`;
  }
  return `${pageHead('Tareas', 'Cada pequeña cosa va cambiando tu vida', `<input type="date" value="${d}" max="${todayS()}" data-chg="taskDate" style="width:auto"><button class="btn primary" data-act="addTask">Nueva tarea</button>`)}
  <div class="grid g4" style="margin-bottom:24px">${kpi(d === todayS() ? 'Hechas hoy' : 'Hechas ese día', `${info.done.length}/${info.planned}`)}${kpi('XP del día', info.exp)}${kpi('Monedas del día', info.coins)}${kpi('Racha', st.streak, 'días')}</div>
  ${tabs([['list', 'Lista del día'], ['all', 'Todas las tareas'], ['hist', 'Historial']], UI.taskTab, 'taskTab')}${body}`;
};

PAGES.attrs = st => {
  const [a, b] = range(UI.attrPeriod), ps = periodStats(a, b), sel = UI.attrSel;
  let trend;
  if (UI.attrPeriod === 'year') {
    const months = []; for (let m = 1; m <= +b.slice(5, 7); m++) months.push(b.slice(0, 4) + '-' + pad(m));
    trend = months.map(m => ({ label: MESES[+m.slice(5) - 1].slice(0, 3), value: sum(S.logs.filter(l => l.date.startsWith(m) && (!sel || l.attr === sel)), l => l.exp) }));
  } else trend = (UI.attrPeriod === 'today' ? eachDay(addD(b, -6), b) : eachDay(a, b)).map(x => ({ label: md(x), value: sum(logsOn(x).filter(l => !sel || l.attr === sel), l => l.exp) }));
  const pname = { today: 'hoy', week: 'esta semana', month: 'este mes', year: 'este año' }[UI.attrPeriod];
  const detail = sel ? Object.entries(ps.logs.filter(l => l.attr === sel).reduce((o, l) => (o[l.name] = (o[l.name] || 0) + 1, o), {})).sort((x, y) => y[1] - x[1]) : [];
  return `${pageHead('Atributos', 'Reflejan tu estado reciente: bajan poco a poco si no los practicas. La experiencia acumulada nunca se resta.')}
  ${tabs([['today', 'Hoy'], ['week', 'Semana'], ['month', 'Mes'], ['year', 'Año']], UI.attrPeriod, 'attrPeriod')}
  <div class="grid g2">
    <div class="card"><div class="card-h"><h2>Radar</h2><span class="muted small">0–100</span></div>${radarSVG(st.idx)}</div>
    <div class="stack"><div class="acards">${ATTRS.map(x => `<div class="acard ${sel === x.k ? 'on' : ''}" data-act="attrSel" data-v="${x.k}">${tag(x.k)}<div class="v">${st.idx[x.k]}<small> /100</small></div><div class="r">Total ${st.raw[x.k]} XP · ${pname} +${ps.attr[x.k]}</div>${idleHint(st.idle[x.k])}</div>`).join('')}</div>
      <div class="card"><h2 style="margin:0 0 8px;font-size:15px">Resumen</h2><p style="margin:0;line-height:1.7" class="small">${cap(pname)}: <b>${ps.tasks}</b> tareas, <b>${ps.exp}</b> XP y <b>${ps.coins}</b> monedas. ${sel ? `Viendo <b>${AT[sel].n}</b>: ${detail.map(([n, c]) => `${esc(n)} ×${c}`).join(', ') || 'nada en este periodo'}. <a href="#" data-act="attrSel" data-v="${sel}">Quitar filtro</a>` : 'Pulsa un atributo para ver sus tareas.'}</p></div></div>
  </div>
  <div class="card mt"><div class="card-h"><h2>XP ${pname}${sel ? ' · ' + AT[sel].n : ''}</h2></div>${lineSVG(trend, sel ? { color: AT[sel].c } : {})}</div>
  <p class="note mt">Cada tarea suma su XP a su atributo. La puntuación mira tu estado reciente: el peso de cada registro se reduce a la mitad cada ${HALF_LIFE} días, así que un atributo sin practicar baja a la mitad en dos semanas y a una cuarta parte en un mes, y vuelve a subir rápido cuando retomas. Los días de descanso no cuentan. 100 equivale a ganar ${FULL_DAILY} XP al día de forma constante en ese atributo (por ejemplo, un reto diario). La experiencia, el nivel, las monedas y el árbol nunca se restan.</p>`;
};

PAGES.tree = st => {
  const stg = STAGES[st.stage], next = STAGES[st.stage + 1], T = todayS();
  const days = eachDay(addD(T, -6), T).map(x => ({ label: md(x), value: sum(logsOn(x), l => l.exp), hi: x === T }));
  return `${pageHead('Mi árbol', 'Crece contigo, poco a poco', `<span class="chip">${st.exp} XP · ${stg[1]}</span>`)}
  <div class="card"><div class="tree-box" style="border:none;background:none">${treeSVG(st.stage)}</div>
  <div class="stages">${STAGES.map((s, i) => `<div class="${i === st.stage ? 'on' : i < st.stage ? 'past' : ''}">${s[1]}<small>${s[0]}+</small></div>`).join('')}</div></div>
  <div class="grid g2 mt">
    <div class="card"><div class="eyebrow">Etapa actual</div><h2 style="font-size:24px;font-weight:600;margin:6px 0">${stg[1]}</h2><p class="muted" style="margin:0 0 14px;line-height:1.6">${stg[2]} Faltan <b style="color:var(--ink)">${st.toNext}</b> XP para el nivel ${st.level + 1}.${next ? ` Con ${next[0] - st.exp} XP más llegará a «${next[1]}».` : ' Ya está en su máximo esplendor.'}</p>
      ${bar(100 - st.toNext)}${next ? `<p class="small muted" style="margin:14px 0 6px">Progreso de etapa ${st.exp - stg[0]} / ${next[0] - stg[0]}</p>${bar((st.exp - stg[0]) / (next[0] - stg[0]) * 100)}` : ''}</div>
    <div class="card"><div class="card-h"><h2>XP de los últimos 7 días</h2><span class="muted small">Total ${sum(days, x => x.value)}</span></div>${barSVG(days)}</div>
  </div>`;
};

PAGES.shop = st => {
  const redOf = w => S.redemptions.filter(r => r.wishId === w.id);
  const body = UI.shopTab === 'list'
    ? `<div class="card"><div class="wishes">${S.wishes.map(w => {
      const n = redOf(w).length, done = n && !w.repeat, can = st.coins >= w.cost;
      return `<div class="wish ${done ? 'got' : ''}"><div class="t"><b>${esc(w.name)}</b><div class="small muted">${w.cost} monedas · ${done ? 'canjeada' : can ? 'disponible' : `faltan ${w.cost - st.coins}`}${w.repeat && n ? ` · ${n} ${n === 1 ? 'vez' : 'veces'}` : ''}</div>${bar(done ? 100 : st.coins / w.cost * 100, done ? '#c8c7c0' : '')}</div>
      <div class="acts">${done ? '' : `<button class="btn sm ${can ? 'primary' : ''}" data-act="redeem" data-id="${w.id}" ${can ? '' : 'disabled'}>Canjear</button>`}<button class="btn ghost sm" data-act="editWish" data-id="${w.id}">Editar</button><button class="btn ghost sm danger" data-act="delWish" data-id="${w.id}">Borrar</button></div></div>`;
    }).join('') || '<div class="empty">Aún no hay recompensas</div>'}</div></div>`
    : `<div class="card"><div class="list">${[...S.redemptions].reverse().map(r => `<div class="row"><div class="t"><b>${esc(r.name)}</b><div class="meta">${dateES(r.date)}</div></div><span class="num">−${r.cost} mon.</span><button class="btn ghost sm" data-act="undoRedeem" data-id="${r.id}">Deshacer</button></div>`).join('') || '<div class="empty">Aún no has canjeado nada</div>'}</div></div>`;
  return `${pageHead('Recompensas', 'Las monedas son puntos del juego, no dinero real. Vive en serio y prémiate en serio.', `<span class="chip">${st.coins} monedas</span><button class="btn primary" data-act="addWish">Nueva recompensa</button>`)}
  ${tabs([['list', 'Recompensas'], ['hist', 'Historial']], UI.shopTab, 'shopTab')}${body}`;
};

PAGES.badges = () => {
  const list = BADGES.filter(b => UI.badgeTab === 'all' || (UI.badgeTab === 'got') === !!S.badges[b[0]]);
  return `${pageHead('Logros', 'Cada logro sale de días que has vivido de verdad', `<span class="chip">${Object.keys(S.badges).length} de ${BADGES.length}</span>`)}
  ${tabs([['all', 'Todos'], ['got', 'Conseguidos'], ['lock', 'Pendientes']], UI.badgeTab, 'badgeTab')}
  <div class="badges">${list.map(badgeHTML).join('') || '<div class="empty">Nada por aquí</div>'}</div>
  <p class="note mt">Los logros se desbloquean solos según tus tareas, canjes, diario y propósitos.</p>`;
};

PAGES.calendar = st => {
  const [y, m] = UI.calMonth.split('-').map(Number), T = todayS(), first = `${UI.calMonth}-01`, days = new Date(y, m, 0).getDate(), lead = (parseD(first).getDay() + 6) % 7;
  let cells = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(w => `<div class="wd">${w}</div>`).join('') + '<div class="cell blank"></div>'.repeat(lead);
  const infos = [];
  for (let i = 1; i <= days; i++) {
    const d = `${UI.calMonth}-${pad(i)}`, inf = dayInfo(d); infos.push(inf);
    const attrs = [...new Set(inf.done.map(l => l.attr))];
    const bg = !inf.rest && inf.done.length ? `background:rgba(47,107,79,${(.05 + .22 * inf.rate).toFixed(2)})` : '';
    cells += `<div class="cell ${inf.rest ? 'rest' : ''} ${d === T ? 'today' : ''} ${d > T ? 'future' : ''}" style="${bg}" data-act="day" data-d="${d}"><b>${i}</b>${inf.mood ? `<span class="mood">${inf.mood}</span>` : ''}<small>${inf.rest ? 'Descanso' : inf.exp ? '+' + inf.exp + ' XP' : ''}</small>${inf.diary ? `<small class="muted" style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${esc(inf.diary)}</small>` : ''}<div class="dots">${attrs.map(a => `<i style="background:${AT[a].c}"></i>`).join('')}</div></div>`;
  }
  const past = infos.filter(x => x.d <= T && !x.rest && x.planned), pl = sum(past, x => x.planned);
  return `${pageHead('Calendario', 'Cada día tiene su color; los de descanso también merecen recordarse', `<button class="btn" data-act="calMove" data-v="-1">‹</button><b style="min-width:130px;text-align:center">${monthES(UI.calMonth)}</b><button class="btn" data-act="calMove" data-v="1">›</button><button class="btn primary" data-act="day" data-d="${T}">Anotar hoy</button>`)}
  <div class="cal">${cells}</div>
  <div class="grid g4 mt">${kpi('Cumplimiento', pl ? Math.round(sum(past, x => x.done.length) / pl * 100) : 0, '%')}${kpi('Tareas', sum(infos, x => x.done.length))}${kpi('XP del mes', sum(infos, x => x.exp))}${kpi('Racha', st.streak, 'días')}</div>
  <p class="note mt">Cuanto más oscuro, más tareas cumplidas ese día. Los días rayados son de descanso: no restan nada ni rompen la racha. Pulsa un día para anotar tu ánimo y una frase.</p>`;
};

const scopeOf = g => g.scope || 'year';
function goalsPage(scope) {
  const isM = scope === 'month', ym = UI.goalMonth, tab = UI.goalTab[scope], thisMonth = todayS().slice(0, 7);
  const g = S.goals.filter(x => scopeOf(x) === scope && (!isM || x.month === ym));
  const prog = x => x.subs.length ? x.subs.filter(s => s.done).length / x.subs.length : (x.done ? 1 : 0);
  const list = g.filter(x => tab === 'done' ? x.done : !x.done), avg = g.length ? Math.round(sum(g, prog) / g.length * 100) : 0;
  const head = isM
    ? pageHead(`Propósitos de ${MESES[+ym.slice(5) - 1]}`, `${ym.slice(0, 4)} · Lo pequeño de este mes también merece tomarse en serio`, `<button class="btn" data-act="goalMonth" data-v="-1">‹</button>${ym !== thisMonth ? '<button class="btn" data-act="goalMonth" data-v="0">Este mes</button>' : ''}<button class="btn" data-act="goalMonth" data-v="1">›</button><button class="btn primary" data-act="addGoal" data-scope="month">Nuevo propósito</button>`)
    : pageHead(`Propósitos ${esc(S.profile.year)}`, 'Divide lo grande en pasos y avanza poco a poco', '<button class="btn primary" data-act="addGoal" data-scope="year">Nuevo propósito</button>');
  return `${head}
  <div class="grid g4" style="margin-bottom:24px">${kpi(isM ? 'Este mes' : 'Este año', g.length)}${kpi('Cumplidos', g.filter(x => x.done).length)}${kpi('Progreso medio', avg, '%')}${kpi('Pasos', sum(g, x => x.subs.length))}</div>
  ${tabs([['doing', 'En marcha'], ['done', 'Cumplidos']], tab, 'goalTab')}
  <div class="card">${list.map(x => {
    const linked = (x.linked || []).map(id => S.tasks.find(t => t.id === id)?.name).filter(Boolean);
    const parent = isM && x.parent ? S.goals.find(y => y.id === x.parent) : null, kids = !isM ? S.goals.filter(y => y.parent === x.id) : [];
    const overdue = isM && !x.done && x.month < thisMonth;
    return `<div class="goal"><div class="goal-h">${tag(x.attr)}<b>${esc(x.title)}</b>${x.done ? `<span class="chip ok">Cumplido ${x.doneDate ? shortES(x.doneDate) : ''}</span>` : ''}${overdue ? '<span class="chip">Este mes ya pasó</span>' : ''}<span class="dl">Hasta ${x.deadline ? shortES(x.deadline) + ' ' + x.deadline.slice(0, 4) : '—'}</span></div>
    <div class="desc">${esc(x.desc)}${x.subs.length ? `${x.desc ? ' · ' : ''}${x.subs.filter(s => s.done).length}/${x.subs.length} pasos` : ''}${parent ? ` · Parte de «${esc(parent.title)}»` : ''}${kids.length ? ` · ${kids.length} propósito${kids.length > 1 ? 's' : ''} mensual${kids.length > 1 ? 'es' : ''} (${kids.filter(k => k.done).length} cumplido${kids.filter(k => k.done).length === 1 ? '' : 's'})` : ''}</div>${bar(prog(x) * 100, AT[x.attr].c)}
    <div class="subs">${x.subs.map((s, i) => `<label><input type="checkbox" ${s.done ? 'checked' : ''} data-chg="sub" data-id="${x.id}" data-i="${i}">${esc(s.t)}</label>`).join('')}</div>
    <div class="goal-f">${linked.length ? 'Tareas: ' + linked.map(esc).join(', ') : 'Sin tareas vinculadas'}<span class="sp"></span>${overdue ? `<button class="btn sm" data-act="moveGoal" data-id="${x.id}">Pasar a este mes</button>` : ''}<button class="btn ghost sm" data-act="editGoal" data-id="${x.id}">Editar</button><button class="btn sm ${x.done ? '' : 'primary'}" data-act="doneGoal" data-id="${x.id}">${x.done ? 'Desmarcar' : 'Marcar cumplido'}</button><button class="btn ghost sm danger" data-act="delGoal" data-id="${x.id}">Borrar</button></div></div>`;
  }).join('') || `<div class="empty">${tab === 'done' ? 'Aquí aparecerán los propósitos cumplidos' : isM ? '¿Qué te gustaría lograr este mes?' : '¿Qué te gustaría lograr este año?'}</div>`}</div>`;
}
PAGES.goals = () => goalsPage('year');
PAGES.mgoals = () => goalsPage('month');

PAGES.report = st => {
  const [a, b] = range(UI.report), ps = periodStats(a, b);
  const trend = UI.report === 'year'
    ? Array.from({ length: +b.slice(5, 7) }, (_, i) => { const m = b.slice(0, 4) + '-' + pad(i + 1); return { label: MESES[i].slice(0, 3), value: S.logs.filter(l => l.date.startsWith(m)).length }; })
    : ps.days.map(x => ({ label: md(x.d), value: x.done.length }));
  const name = { week: 'Esta semana', month: 'Este mes', year: 'Este año' }[UI.report];
  const sorted = ATTRS.map(x => [x, ps.attr[x.k]]).sort((p, q) => q[1] - p[1]), top = sorted[0], low = sorted[5];
  const words = ps.tasks
    ? `${name} completaste <b>${ps.tasks}</b> tareas y ganaste <b>${ps.exp}</b> XP y <b>${ps.coins}</b> monedas, con un cumplimiento del <b>${ps.rate}%</b>. <b>${top[0].n}</b> es donde más has crecido${low[1] < top[1] / 3 ? `; quizá <b>${low[0].n}</b> merezca un poco más de atención` : ''}. Has desbloqueado <b>${ps.newBadges}</b> logro${ps.newBadges === 1 ? '' : 's'} y tu árbol está en la etapa «${STAGES[st.stage][1]}».`
    : `${name} aún no hay tareas registradas. No pasa nada: empieza hoy con algo pequeño.`;
  return `${pageHead('Informe', `${shortES(a)} ${a.slice(0, 4)} – ${shortES(b)} ${b.slice(0, 4)} · Datos de tus registros`, `<button class="btn no-print" data-act="pdf">Guardar como PDF</button>`)}
  <div class="no-print">${tabs([['week', 'Semanal'], ['month', 'Mensual'], ['year', 'Anual']], UI.report, 'report')}</div>
  <div class="grid g4">${kpi('Tareas', ps.tasks)}${kpi('Experiencia', ps.exp, 'XP')}${kpi('Monedas', ps.coins)}${kpi('Cumplimiento', ps.rate, '%')}</div>
  <div class="card mt"><div class="card-h"><h2>Tareas completadas</h2></div>${lineSVG(trend, { h: 180, color: '#2f6b4f' })}</div>
  <div class="grid g2 mt">
    <div class="card"><div class="card-h"><h2>XP por atributo</h2></div><div style="display:flex;align-items:center;gap:24px;flex-wrap:wrap">${donutSVG(ATTRS.map(x => ({ value: ps.attr[x.k], color: x.c })), ps.exp, 'XP')}<div class="legend" style="grid-template-columns:1fr;flex:1">${ATTRS.map(x => `<div>${tag(x.k)}<span style="margin-left:auto;font-weight:600">${ps.attr[x.k]}</span></div>`).join('')}</div></div></div>
    <div class="card"><div class="card-h"><h2>Radar</h2></div>${radarSVG(st.idx)}</div>
  </div>
  <div class="card mt"><div class="card-h"><h2>Para ti</h2></div><p style="line-height:1.8;margin:0">${words}</p><p class="quote" style="margin:14px 0 0;font-size:16px">«${esc(S.profile.quote)}»</p></div>`;
};

PAGES.data = () => `${pageHead('Datos', 'Todo se guarda en este ordenador; nada se sube a ninguna parte')}
  <div class="grid g4" style="margin-bottom:16px">${kpi('Tareas', S.tasks.length)}${kpi('Registros', S.logs.length)}${kpi('Días anotados', Object.keys(S.days).length)}${kpi('Propósitos', S.goals.length)}</div>
  <div class="grid g2">
    <div class="card"><h2 style="margin:0 0 6px;font-size:15px">Base de datos</h2><p class="muted small" style="line-height:1.7;margin:0 0 14px">${NATIVE ? 'Tus datos están en un archivo SQLite (crece.db). Cada día se guarda una copia automática y se conservan las últimas 30.' : 'Ahora la app está abierta en un navegador y guarda en el propio navegador. Abre Crece.app para usar la base de datos.'}</p>
      <div class="acts">${NATIVE ? '<button class="btn" data-act="backups">Copias automáticas</button><button class="btn ghost" data-act="reveal">Mostrar en Finder</button>' : ''}</div></div>
    <div class="card"><h2 style="margin:0 0 6px;font-size:15px">Exportar</h2><p class="muted small" style="line-height:1.7;margin:0 0 14px">Guarda todos los datos de «${MODE === 'demo' ? 'Demo' : 'Mis datos'}» en un archivo JSON, o el historial de tareas en CSV para Excel o Numbers.</p><div class="acts"><button class="btn primary" data-act="export">Exportar JSON</button><button class="btn" data-act="exportCsv">Exportar CSV</button></div></div>
    <div class="card"><h2 style="margin:0 0 6px;font-size:15px">Importar</h2><p class="muted small" style="line-height:1.7;margin:0 0 14px">Restaura un JSON exportado antes. También sirve el de la versión china de la app. Sustituye los datos actuales de este modo.</p><label class="btn" style="display:inline-flex;font-weight:500;font-size:13px;color:var(--ink)">Elegir archivo…<input type="file" accept=".json,application/json" data-chg="import" hidden></label></div>
    <div class="card"><h2 style="margin:0 0 6px;font-size:15px">Empezar de cero</h2><p class="muted small" style="line-height:1.7;margin:0 0 14px">Borra los registros de este modo (las tareas y recompensas vuelven a las de serie). Tu perfil se mantiene. ${MODE === 'demo' ? '' : 'Exporta antes una copia.'}</p><div class="acts">${MODE === 'demo' ? '<button class="btn" data-act="regenDemo">Nueva demo</button>' : ''}<button class="btn danger" data-act="reset">Borrar datos de este modo</button></div></div>
  </div>`;

PAGES.settings = () => {
  const p = S.profile, pick = UI.avatarPick ?? p.avatar;
  return `${pageHead('Ajustes', 'Hazla a tu manera', '<button class="btn primary" data-act="saveSettings">Guardar</button>')}
  <div class="card"><div class="form" id="setForm">
    <label>Nombre<input name="name" value="${esc(p.name)}" maxlength="16"></label>
    <label>Año de los propósitos<input name="year" type="number" value="${esc(p.year)}" min="2000" max="2100"></label>
    <label class="full">Título<input name="title" value="${esc(p.title)}" maxlength="30"></label>
    <label class="full">Lema<input name="motto" value="${esc(p.motto)}" maxlength="80"></label>
    <label class="full">Frase del día<input name="quote" value="${esc(p.quote)}" maxlength="60"></label>
    <div class="full"><label style="margin-bottom:8px">Foto de perfil</label><div class="acts"><div class="avatar" style="width:56px;height:56px;font-size:22px">${avatarHTML({ ...p, avatar: pick })}</div>
      <label class="btn" style="display:inline-flex;font-weight:500;font-size:13px;color:var(--ink)">Subir foto…<input type="file" accept="image/*" data-chg="avatarFile" hidden></label>${pick ? '<button class="btn ghost" data-act="clearAv">Usar inicial</button>' : ''}</div></div>
  </div></div>
  <div class="card mt"><h2 style="margin:0 0 6px;font-size:15px">Reglas</h2><p class="muted small" style="margin:0;line-height:1.8">${Object.values(DIFF).map(d => `${d.n}: +${d.exp} XP, +${d.coin} monedas`).join(' · ')}<br>Cada 100 XP subes un nivel (la experiencia nunca se resta). Los atributos reflejan tu estado reciente: su peso se reduce a la mitad cada ${HALF_LIFE} días y los días de descanso no cuentan. El árbol cambia de etapa a los 100, 300, 600, 1000, 2000 y 4000 XP.</p></div>`;
};

/* ================= Acciones ================= */
function afterChange(before) {
  checkBadges(); save();
  const after = stats();
  if (before && after.level > before.level) setTimeout(() => toast(`¡Subes al nivel ${after.level}!`), 200);
  if (before && after.stage > before.stage) setTimeout(() => toast(`Tu árbol ahora está: ${STAGES[after.stage][1]}`), 700);
  render();
}
function taskForm(t) {
  const isNew = !t;
  t = t || { name: '', attr: 'growth', diff: 'easy', repeat: 'daily', prio: 'normal', date: UI.taskDate };
  const m = modal(isNew ? 'Nueva tarea' : 'Editar tarea', `<div class="form">
    <label class="full">Nombre<input name="name" value="${esc(t.name)}" placeholder="p. ej. Beber 8 vasos de agua" maxlength="50"></label>
    <label>Atributo<select name="attr">${attrOpts(t.attr)}</select></label>
    <label>Dificultad<select name="diff">${Object.entries(DIFF).map(([k, d]) => `<option value="${k}" ${k === t.diff ? 'selected' : ''}>${d.n} · +${d.exp} XP · +${d.coin} mon.</option>`).join('')}</select></label>
    <label>Repetir<select name="repeat">${opts(REPEAT, t.repeat)}</select></label>
    <label>Prioridad<select name="prio">${opts(PRIO, t.prio)}</select></label>
    <label class="full" id="onceDate" style="${t.repeat === 'once' ? '' : 'display:none'}">Fecha<input type="date" name="date" value="${t.date || UI.taskDate}"></label>
    ${isNew ? '' : '<p class="full muted small" style="margin:0">Cambiar la dificultad solo afecta a lo que ganes a partir de ahora.</p>'}</div>`, {
    onOk: m => {
      const name = fv(m, 'name'); if (!name) { toast('Ponle un nombre'); return false; }
      const v = { name, attr: fv(m, 'attr'), diff: fv(m, 'diff'), repeat: fv(m, 'repeat'), prio: fv(m, 'prio'), date: fv(m, 'date') || todayS() };
      if (isNew) S.tasks.push({ id: uid(), ...v, from: v.repeat === 'once' ? v.date : UI.taskDate < todayS() ? UI.taskDate : todayS(), active: true });
      else { Object.assign(t, v); if (v.repeat === 'once' && v.date < t.from) t.from = v.date; }
      save(); render(); toast(isNew ? 'Tarea añadida' : 'Guardado');
    },
  });
  $('[name=repeat]', m).onchange = e => { $('#onceDate', m).style.display = e.target.value === 'once' ? '' : 'none'; };
}
function wishForm(w) {
  const isNew = !w;
  w = w || { name: '', cost: 100, repeat: false };
  modal(isNew ? 'Nueva recompensa' : 'Editar recompensa', `<div class="form">
    <label class="full">Recompensa<input name="name" value="${esc(w.name)}" placeholder="p. ej. Un trozo de tarta" maxlength="40"></label>
    <label>Precio en monedas<input name="cost" type="number" min="1" value="${w.cost}"></label>
    <label class="chk" style="align-self:end"><input type="checkbox" name="repeat" ${w.repeat ? 'checked' : ''}> Se puede canjear varias veces</label></div>`, {
    onOk: m => {
      const name = fv(m, 'name'), cost = Math.round(+fv(m, 'cost'));
      if (!name) { toast('Escribe la recompensa'); return false; }
      if (!(cost > 0)) { toast('El precio debe ser mayor que 0'); return false; }
      const v = { name, cost, repeat: $('[name=repeat]', m).checked };
      if (isNew) S.wishes.push({ id: uid(), ...v }); else Object.assign(w, v);
      save(); render(); toast('Recompensa guardada');
    },
  });
}
function goalForm(g, scope = 'year') {
  const isNew = !g; if (g) scope = scopeOf(g);
  const isM = scope === 'month';
  g = g || { attr: 'growth', title: '', desc: '', deadline: isM ? monthEnd(UI.goalMonth) : `${S.profile.year}-12-31`, subs: [], linked: [], month: UI.goalMonth, parent: '' };
  const years = S.goals.filter(y => scopeOf(y) === 'year');
  const m = modal((isNew ? 'Nuevo propósito' : 'Editar propósito') + (isM ? ' del mes' : ' del año'), `<div class="form">
    <label class="full">Propósito<input name="title" value="${esc(g.title)}" placeholder="${isM ? 'p. ej. Terminar una novela' : 'p. ej. Leer cada día'}" maxlength="40"></label>
    <label>Atributo<select name="attr">${attrOpts(g.attr)}</select></label>
    ${isM ? `<label>Mes<input type="month" name="month" value="${g.month}"></label>` : ''}
    <label>Fecha límite<input type="date" name="deadline" value="${g.deadline}"></label>
    ${isM && years.length ? `<label>Parte de un propósito anual<select name="parent"><option value="">Ninguno</option>${years.map(y => `<option value="${y.id}" ${y.id === g.parent ? 'selected' : ''}>${esc(y.title)}</option>`).join('')}</select></label>` : ''}
    <label class="full">Descripción<input name="desc" value="${esc(g.desc)}" maxlength="80" placeholder="¿Por qué es importante para ti?"></label>
    <label class="full">Pasos (uno por línea)<textarea name="subs" rows="4" placeholder="Primer paso&#10;Segundo paso">${esc(g.subs.map(s => s.t).join('\n'))}</textarea></label>
    <div class="full"><label style="margin-bottom:8px">Tareas diarias relacionadas</label><div class="linked">${S.tasks.map(t => `<label><input type="checkbox" value="${t.id}" ${g.linked.includes(t.id) ? 'checked' : ''}>${esc(t.name)}</label>`).join('')}</div></div></div>`, {
    wide: true,
    onOk: m => {
      const title = fv(m, 'title'); if (!title) { toast('Escribe tu propósito'); return false; }
      const old = Object.fromEntries(g.subs.map(s => [s.t, s.done]));
      const subs = fv(m, 'subs').split('\n').map(s => s.trim()).filter(Boolean).map(t => ({ t, done: !!old[t] }));
      const v = { title, attr: fv(m, 'attr'), deadline: fv(m, 'deadline'), desc: fv(m, 'desc'), subs, linked: $$('.linked input:checked', m).map(i => i.value), scope };
      if (isM) { v.month = fv(m, 'month') || UI.goalMonth; v.parent = fv(m, 'parent'); UI.goalMonth = v.month; }
      if (isNew) S.goals.push({ id: uid(), ...v, done: false }); else Object.assign(g, v);
      save(); render(); toast('Propósito guardado');
    },
  });
  const mi = $('[name=month]', m); if (mi) mi.onchange = () => { if (mi.value) $('[name=deadline]', m).value = monthEnd(mi.value); };
}
function dayModal(d) {
  const inf = dayInfo(d), rec = S.days[d] || {};
  const m = modal(dateES(d), `
    <div class="small muted">${inf.rest ? 'Día de descanso' : `${inf.done.length} de ${inf.planned} tareas · +${inf.exp} XP · +${inf.coins} monedas`}</div>
    ${inf.done.length ? `<div class="small">${inf.done.map(l => esc(l.name)).join(' · ')}</div>` : ''}
    <label>¿Cómo te sientes?<div class="opts">${MOODS.map(x => `<button type="button" class="${rec.mood === x ? 'on' : ''}" data-m="${x}">${x}</button>`).join('')}</div></label>
    <label>Una frase del día<textarea name="diary" rows="3" maxlength="200" placeholder="¿Qué pequeño momento quieres recordar?">${esc(rec.diary || '')}</textarea></label>
    <label class="chk"><input type="checkbox" name="rest" ${rec.rest ? 'checked' : ''}> Día de descanso (no resta nada ni rompe la racha)</label>
    ${d <= todayS() ? `<button class="btn" type="button" data-act="goTasks" data-d="${d}" style="align-self:flex-start">Anotar tareas de este día →</button>` : ''}`, {
    onOk: m => {
      const before = stats(), v = { mood: $('.opts .on', m)?.dataset.m || '', diary: fv(m, 'diary'), rest: $('[name=rest]', m).checked };
      if (!v.mood && !v.diary && !v.rest) delete S.days[d]; else S.days[d] = v;
      afterChange(before); toast('Anotado');
    },
  });
  $$('.opts button', m).forEach(b => b.onclick = () => { const on = b.classList.contains('on'); $$('.opts button', m).forEach(x => x.classList.remove('on')); if (!on) b.classList.add('on'); });
}
async function exportFile(name, content, type) {
  if (NATIVE) { try { const ok = await bridge('export', { name, content }); if (ok) toast('Archivo guardado'); } catch (e) { toast('No se pudo guardar el archivo'); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const ACT = {
  go: el => { cur = el.dataset.p; location.hash = cur; render(); window.scrollTo(0, 0); },
  goTasks: el => { $$('.mask').forEach(x => x.remove()); UI.taskDate = el.dataset.d; UI.taskTab = 'list'; ACT.go({ dataset: { p: 'tasks' } }); },
  mode: async el => { if (MODE === el.dataset.v) return; MODE = el.dataset.v; await savePrefs(); await load(); render(); toast(MODE === 'demo' ? 'Modo demo: juega sin miedo, tus datos no cambian' : 'De vuelta a tus datos'); },
  toggle: el => {
    const { id, d } = el.dataset, before = stats(), i = S.logs.findIndex(l => l.taskId === id && l.date === d);
    if (i >= 0) {
      const l = S.logs[i];
      if (before.coins - l.coins < 0) return toast('Esas monedas ya se usaron en una recompensa');
      S.logs.splice(i, 1); toast(`Desmarcada · −${l.exp} XP`);
    } else {
      if (d > todayS()) return toast('Ese día aún no ha llegado');
      const t = S.tasks.find(x => x.id === id); if (!t) return;
      pushLog(t, d); toast(`+${DIFF[t.diff].exp} XP · +${DIFF[t.diff].coin} monedas`);
    }
    afterChange(before);
  },
  addTask: () => taskForm(),
  editTask: el => taskForm(S.tasks.find(t => t.id === el.dataset.id)),
  delTask: el => { const t = S.tasks.find(x => x.id === el.dataset.id); confirmBox(`¿Borrar «${esc(t.name)}»? Lo que ya ganaste se mantiene.`, () => { S.tasks = S.tasks.filter(x => x !== t); S.goals.forEach(g => g.linked = (g.linked || []).filter(i => i !== t.id)); save(); render(); }, 'Borrar'); },
  pauseTask: el => { const t = S.tasks.find(x => x.id === el.dataset.id); t.active = !t.active; save(); render(); toast(t.active ? 'Tarea activada' : 'Tarea en pausa'); },
  taskTab: el => { UI.taskTab = el.dataset.v; render(); },
  attrPeriod: el => { UI.attrPeriod = el.dataset.v; render(); },
  attrSel: el => { UI.attrSel = UI.attrSel === el.dataset.v ? '' : el.dataset.v; render(); },
  shopTab: el => { UI.shopTab = el.dataset.v; render(); },
  addWish: () => wishForm(),
  editWish: el => wishForm(S.wishes.find(w => w.id === el.dataset.id)),
  delWish: el => { const w = S.wishes.find(x => x.id === el.dataset.id); confirmBox(`¿Borrar «${esc(w.name)}»? El historial se mantiene.`, () => { S.wishes = S.wishes.filter(x => x !== w); save(); render(); }, 'Borrar'); },
  redeem: el => {
    const w = S.wishes.find(x => x.id === el.dataset.id), st = stats();
    if (st.coins < w.cost) return toast('Aún no tienes suficientes monedas');
    confirmBox(`¿Canjear «${esc(w.name)}» por <b>${w.cost}</b> monedas?<br><span class="muted small">Te quedarán ${st.coins - w.cost}. ¡Y date el gusto de verdad!</span>`, () => {
      const before = stats(); S.redemptions.push({ id: uid(), wishId: w.id, name: w.name, cost: w.cost, date: todayS() }); afterChange(before); toast(`Canjeado: ${w.name}`);
    }, 'Canjear');
  },
  undoRedeem: el => { const r = S.redemptions.find(x => x.id === el.dataset.id); confirmBox(`¿Deshacer el canje de «${esc(r.name)}» y recuperar ${r.cost} monedas?`, () => { S.redemptions = S.redemptions.filter(x => x !== r); save(); render(); }); },
  badgeTab: el => { UI.badgeTab = el.dataset.v; render(); },
  calMove: el => { const [y, m] = UI.calMonth.split('-').map(Number); UI.calMonth = ymd(new Date(y, m - 1 + +el.dataset.v, 1)).slice(0, 7); render(); },
  day: el => dayModal(el.dataset.d),
  goalTab: el => { UI.goalTab[cur === 'mgoals' ? 'month' : 'year'] = el.dataset.v; render(); },
  goalMonth: el => { const n = +el.dataset.v, [y, m] = UI.goalMonth.split('-').map(Number); UI.goalMonth = n ? ymd(new Date(y, m - 1 + n, 1)).slice(0, 7) : todayS().slice(0, 7); render(); },
  moveGoal: el => { const g = S.goals.find(x => x.id === el.dataset.id), ym = todayS().slice(0, 7); g.month = ym; g.deadline = monthEnd(ym); UI.goalMonth = ym; save(); render(); toast('Pasado a este mes'); },
  addGoal: el => goalForm(null, el.dataset.scope || 'year'),
  editGoal: el => goalForm(S.goals.find(g => g.id === el.dataset.id)),
  delGoal: el => { const g = S.goals.find(x => x.id === el.dataset.id); confirmBox(`¿Borrar «${esc(g.title)}»?`, () => { S.goals = S.goals.filter(x => x !== g); S.goals.forEach(x => { if (x.parent === g.id) x.parent = ''; }); save(); render(); }, 'Borrar'); },
  doneGoal: el => { const g = S.goals.find(x => x.id === el.dataset.id), before = stats(); g.done = !g.done; g.doneDate = g.done ? todayS() : undefined; if (g.done) toast('¡Propósito cumplido!'); afterChange(before); },
  report: el => { UI.report = el.dataset.v; render(); },
  pdf: async () => {
    if (!NATIVE) return window.print();
    try { const ok = await bridge('pdf', { name: `Informe ${todayS()}.pdf` }); if (ok) toast('PDF guardado'); } catch (e) { toast('No se pudo crear el PDF'); }
  },
  export: () => exportFile(`Crece ${MODE === 'demo' ? 'demo' : 'copia'} ${todayS()}.json`, JSON.stringify({ app: 'life-game', mode: MODE, exportedAt: new Date().toISOString(), data: S }, null, 2), 'application/json'),
  exportCsv: () => {
    const rows = [['Fecha', 'Tarea', 'Atributo', 'XP', 'Monedas'], ...[...S.logs].sort((a, b) => a.date.localeCompare(b.date)).map(l => [l.date, l.name, AT[l.attr]?.n || l.attr, l.exp, l.coins])];
    exportFile(`Historial ${todayS()}.csv`, '\ufeff' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
  },
  backups: async () => {
    let list; try { list = await bridge('backups', { mode: MODE }); } catch (e) { return toast('No se pudieron leer las copias'); }
    const m = modal('Copias automáticas', list.length
      ? `<p class="muted small" style="margin:0">Restaurar sustituye los datos actuales por esa copia.</p><div class="list">${list.map(b => `<div class="row"><div class="t"><b>${esc(b.createdAt.replace('T', ' '))}</b><div class="meta">${b.tasks} tareas · ${b.logs} registros</div></div><button class="btn sm" data-restore="${b.id}">Restaurar</button></div>`).join('')}</div>`
      : '<div class="empty">Aún no hay copias. Se crea una cada día al usar la app.</div>');
    $$('[data-restore]', m).forEach(b => b.onclick = () => confirmBox('¿Sustituir los datos actuales por esta copia?', async () => {
      try { S = migrate(JSON.parse(await bridge('restore', { mode: MODE, id: +b.dataset.restore }))); m.remove(); render(); toast('Copia restaurada'); } catch (e) { toast('No se pudo restaurar'); }
    }, 'Restaurar'));
  },
  reveal: () => bridge('reveal').catch(() => { }),
  regenDemo: () => confirmBox('¿Crear una demo nueva? Se sustituye la demo actual (tus datos reales no cambian).', () => { S = genDemo(); save(); render(); toast('Demo nueva lista'); }),
  reset: () => confirmBox(`¿Borrar todos los registros de «${MODE === 'demo' ? 'Demo' : 'Mis datos'}»?${MODE === 'demo' ? '' : '<br><b style="color:var(--warn)">Si no has exportado una copia, se puede recuperar solo desde las copias automáticas.</b>'}`, () => { const p = S.profile; S = freshState(); S.profile = p; save(); render(); toast('Empezamos de nuevo'); }, 'Borrar'),
  clearAv: () => { UI.avatarPick = ''; render(); },
  saveSettings: () => {
    const f = $('#setForm'), g = n => $(`[name=${n}]`, f).value.trim();
    S.profile = { ...S.profile, name: g('name') || '梦', title: g('title') || 'Juego de la vida 2027', motto: g('motto'), quote: g('quote') || 'Un nuevo día, una nueva ilusión.', year: +g('year') || 2027, avatar: UI.avatarPick ?? S.profile.avatar };
    UI.avatarPick = null; save(); render(); toast('Ajustes guardados');
  },
};
const CHG = {
  taskDate: el => { if (el.value) { UI.taskDate = el.value > todayS() ? todayS() : el.value; render(); } },
  sub: el => { const g = S.goals.find(x => x.id === el.dataset.id); g.subs[+el.dataset.i].done = el.checked; save(); render(); },
  import: el => {
    const f = el.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const j = JSON.parse(r.result), data = j.data || j;
        if (!Array.isArray(data.tasks) || !Array.isArray(data.logs) || !data.profile) throw new Error('bad');
        confirmBox(`¿Importar «${esc(f.name)}»?<br>${data.tasks.length} tareas y ${data.logs.length} registros. Sustituye los datos actuales de este modo.`, () => { S = migrate(data); save(); render(); toast('Importado'); }, 'Importar');
      } catch (e) { toast('Ese archivo no parece una copia válida'); }
    };
    r.readAsText(f);
  },
  avatarFile: el => {
    const f = el.files[0]; if (!f) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'), z = 200; c.width = c.height = z;
      const s = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, z, z);
      UI.avatarPick = c.toDataURL('image/jpeg', .85); URL.revokeObjectURL(img.src); render();
    };
    img.src = URL.createObjectURL(f);
  },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || !ACT[el.dataset.act]) return;
  if (el.tagName === 'A') e.preventDefault();
  ACT[el.dataset.act](el, e);
});
document.addEventListener('change', e => { const el = e.target.closest('[data-chg]'); if (el && CHG[el.dataset.chg]) CHG[el.dataset.chg](el); });
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h !== cur && PAGE_KEYS.includes(h)) { cur = h; render(); } });
// Si la app sigue abierta al cambiar de día, refresca la vista
let lastDay = todayS();
setInterval(() => { if (todayS() !== lastDay) { lastDay = todayS(); UI.taskDate = lastDay; render(); } }, 60000);

(async () => {
  await loadPrefs();
  await load();
  const had = Object.keys(S.badges).length;
  checkBadges(todayS(), true);
  if (Object.keys(S.badges).length !== had) save();
  render();
})();
