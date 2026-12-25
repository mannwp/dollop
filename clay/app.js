const C = DollopCore(), M = DollopMascots(C), $ = (s) => document.querySelector(s), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const view = $("#stage"), stage = DollopStage(view, C), KEY = "dollop";
if (!stage) { $("#hint").textContent = "Dollop needs WebGL 2, and this browser has it switched off or doesn't support it."; throw Error("no WebGL 2"); }

let model, shown, picked = 0, armed = null, dragging = false, past = [], future = [], mesh = null, room = null, glow = 0;
const part = (id = picked, m = model) => m.parts.find((p) => p.id === id);
const copy = (m) => JSON.parse(JSON.stringify(m));

// ---------- building happens in two workers: one rough and instant, one fine for when things settle ----------
const source = URL.createObjectURL(new Blob([`const C=(${DollopCore})();onmessage=({data:[id,m,o]})=>{const b=C.build(m,o);postMessage([id,b],[b.pos.buffer,b.nor.buffer,b.tone.buffer,b.bake.buffer,b.tri.buffer])}`], { type: "text/javascript" }));
const rough = new Worker(source), fine = new Worker(source);
let ticket = 0, waiting = null, busy = false, fineBusy = false, fineTimer = 0;
const light = (m) => C.MOODS[m.mood].dir;
function show(m) { shown = m; ticket++; waiting = m; clearTimeout(fineTimer); pump(); }
function pump() { if (busy || !waiting) return; busy = true; rough.postMessage([ticket, waiting, { res: 42, floor: 28, light: light(waiting) }]); waiting = null; }
rough.onmessage = ({ data: [id, b] }) => { busy = false; accept(b); if (waiting) pump(); else if (id === ticket) fineTimer = setTimeout(polish, 90); };
function polish() { if (fineBusy) return void (fineTimer = setTimeout(polish, 60)); fineBusy = true; fine.postMessage([ticket, shown, { res: 124, floor: 72, light: light(shown) }]); }
fine.onmessage = ({ data: [id, b] }) => { fineBusy = false; if (id === ticket) accept(b); };
function accept(b) { mesh = stage.upload(b, mesh); room = stage.room(shown); aimFrame(); touch(); }

// ---------- camera ----------
const cam = { yaw: 0.55, pitch: 0.24, far: 9, at: [0, 0, 0] }, want = { yaw: 0.55, pitch: 0.24, zoom: 1, far: 9, at: [0, 0, 0] };
let lens = null, drawing = false, first = true;
function aimFrame() { const f = stage.framing(mesh.box); want.at = f.at; want.base = f.far * (narrow() ? 1.12 : 1.26); if (first) { first = false; cam.at = f.at; cam.far = f.far * 1.25; } }
const touch = () => { if (!drawing) { drawing = true; requestAnimationFrame(frame); } };
function frame() {
  drawing = false; if (!mesh) return;
  want.far = want.base * want.zoom; const k = calm ? 1 : 0.18; let move = 0;
  for (const p of ["yaw", "pitch", "far"]) { const d = want[p] - cam[p]; cam[p] += d * k; move += Math.abs(d); }
  cam.at = cam.at.map((v, i) => { const d = want.at[i] - v; move += Math.abs(d); return v + d * k; });
  glow *= 0.88; const w = view.width, h = view.height;
  lens = stage.lens(cam, w / h, shift());
  stage.draw(mesh, room, lens, { picked: shown.parts.findIndex((p) => p.id === picked), glow });
  placeAim(); if (move > 0.002 || glow > 0.01) touch();
}
const narrow = () => innerWidth <= 760, shift = () => (narrow() ? [0, picked ? 0.35 : 0.08] : [$("#commands").hidden ? 0 : 0.2, 0.13]);   // keep clear of the tray and panels
new ResizeObserver(() => { const d = Math.min(devicePixelRatio || 1, 2); view.width = Math.round(view.clientWidth * d); view.height = Math.round(view.clientHeight * d); touch(); }).observe(view);

// ---------- changing the model ----------
function commit(next, say) {
  past.push(copy(model)); if (past.length > 200) past.shift(); future = [];
  model = C.clean(next); keep(); refresh(); show(model); hint(say);
}
function travel(from, to) { if (!from.length) return; to.push(copy(model)); model = from.pop(); picked = 0; keep(); refresh(); show(model); hint(); }
function keep() { const s = C.pack(model); try { localStorage.setItem(KEY, s); } catch {} history.replaceState(null, "", "#" + s); }
function edit(change, say) { const m = copy(model), p = part(picked, m); if (p) { change(p, m); commit(m, say); } }
function select(id, flash = true) { picked = id; if (id && flash) glow = 0.5; panel(); touch(); }
// New parts swell into place.
function pop(id) {
  if (calm) return; const t0 = performance.now(), end = model;
  const tick = () => { if (model !== end || dragging) return; const t = (performance.now() - t0) / 340; if (t >= 1) return show(end); const m = copy(end), p = part(id, m); p.size += -3.5 * (1 - t) ** 2 * Math.cos(t * 5.2); show(m); requestAnimationFrame(tick); };
  tick();
}
let quiet = 0;
function hint(say) { clearTimeout(quiet); $("#hint").textContent = say || (armed ? `Click the model to put the ${armed} there. Press Esc to stop.` : "Drag a shape onto the model. Drag a part to move it, or drag the background to look around."); if (say) quiet = setTimeout(hint, 4500); }

// ---------- pointing at the model ----------
const spot = (e) => { const b = view.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2]; };
const hitAt = (e, skip, m = model) => (lens ? C.pick(C.flatten(m), lens.eye, lens.ray(...spot(e)), skip) : null);
const details = (m) => m.parts.filter((p) => p.shape === "eye" || p.shape === "mouth" || p.carve).map((p) => m.parts.indexOf(p));
// Seat a part where the pointer is. Near the middle it snaps to the middle; off to one side it gets a twin.
function seat(m, p, e) {
  const gone = C.branch(m, p.id), skip = new Set([...details(m), ...m.parts.map((q, i) => (gone.has(q.id) ? i : -1))]), h = hitAt(e, skip, m); if (!h) return false;
  const host = m.parts[h.index], at = h.at.map((v) => Math.round(v * 1000) / 1000), central = Math.abs(h.it.mid[0]) < 0.02;
  if (Math.abs(at[0] * h.it.m.h[0]) < 0.09 * h.it.m.R + 0.02) at[0] = 0;
  p.on = host.id; p.at = at; if (p.arrange === "one" || p.arrange === "pair") p.arrange = at[0] && central ? "pair" : "one";
  p.size = Math.min(p.size, host.size + 1); m.parts = C.reorder(m.parts); return true;
}
function ghost(shape, e) {
  const m = copy(model), S = C.SHAPES[shape], id = Math.max(...m.parts.map((p) => p.id)) + 1, h = hitAt(e, new Set(details(m)), m); if (!h || m.parts.length >= C.MAX_PARTS) return null;
  const p = { id, name: shape, shape, on: 0, at: [0, 1, 0], aim: null, size: C.clamp(m.parts[h.index].size + S.step, 1, 9), stretch: 4, curl: shape === "mouth" ? 3 : 0, turn: 0, tone: S.tone, melt: 1, arrange: "one", count: 6, carve: false, look: 0 };
  m.parts.push(p); return seat(m, p, e) ? { m, id } : null;
}
function arm(shape) { armed = shape; view.classList.toggle("armed", !!shape); document.querySelectorAll("#tray button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.shape === shape)); if (!shape && shown !== model) show(model); hint(); }
function drop(e, again) {
  const g = ghost(armed, e); if (!g) return false;
  if (!again) arm(null); commit(g.m); select(model.parts.at(-1).id); pop(picked); return true;
}

// ---------- mouse, pen and fingers ----------
const down = new Map(); let act = null, gap = 0;
view.addEventListener("pointerdown", (e) => {
  view.setPointerCapture(e.pointerId); down.set(e.pointerId, [e.clientX, e.clientY]);
  if (down.size === 2) { const [a, b] = [...down.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); if (act?.part && act.moved) show(model); act = { orbit: true, moved: true }; dragging = false; return; }
  if (armed) { act = { place: true, x: e.clientX, y: e.clientY }; const g = ghost(armed, e); if (g) show(g.m); return; }
  const h = e.button === 0 && !e.shiftKey ? hitAt(e) : null, p = h && model.parts[h.index];
  act = { x: e.clientX, y: e.clientY, part: p && p.on ? p.id : 0, hit: p ? p.id : 0, orbit: !p || !p.on };
});
view.addEventListener("pointermove", (e) => {
  const was = down.get(e.pointerId);
  if (!was) { if (armed) { const g = ghost(armed, e); g ? show(g.m) : shown !== model && show(model); } else if (e.pointerType === "mouse") view.classList.toggle("over", !!hitAt(e)); return; }
  down.set(e.pointerId, [e.clientX, e.clientY]); if (!act) return;
  if (down.size === 2) { const [a, b] = [...down.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); want.zoom = C.clamp(want.zoom * (gap / g), 0.35, 2.2); gap = g; }
  if (act.place) { const g = ghost(armed, e); if (g) show(g.m); return; }
  if (!act.moved && Math.hypot(e.clientX - act.x, e.clientY - act.y) < 5) return;
  act.moved = true; view.classList.add("busy");
  if (act.orbit) { want.yaw -= ((e.clientX - was[0]) * 0.0075) / down.size; want.pitch = C.clamp(want.pitch + ((e.clientY - was[1]) * 0.006) / down.size, 0.02, 1.35); touch(); return; }
  if (!dragging) { dragging = true; select(act.part, false); }
  const m = copy(model), p = part(act.part, m); if (seat(m, p, e)) { act.next = m; show(m); }
});
function lift(e) {
  if (!down.delete(e.pointerId) || !act || down.size) return; const a = act; act = null; dragging = false; view.classList.remove("busy");
  if (a.place) { if (e.type === "pointerup" && !drop(e, e.shiftKey)) { show(model); hint("That missed the model. Click somewhere on it."); } return; }
  if (a.next) { const keepId = picked, nm = part(keepId, a.next).name; commit(a.next); picked = model.parts.find((p) => p.name === nm).id; panel(); } else if (!a.moved) select(a.hit);
}
view.addEventListener("pointerup", lift); view.addEventListener("pointercancel", lift);
view.addEventListener("wheel", (e) => { e.preventDefault(); want.zoom = C.clamp(want.zoom * Math.exp(e.deltaY * 0.0012), 0.35, 2.2); touch(); }, { passive: false });
view.addEventListener("contextmenu", (e) => e.preventDefault());

// ---------- the white handle: pull to tilt and stretch ----------
const knob = $("#aim"); let pull = null;
const inst = (id, m = shown) => C.flatten(m).find((i) => i.part.id === id);
const reach = (m) => (m.t === 1 ? m.L : m.h[1] + (m.t === 4 ? m.h[1] : 0));
function placeAim() {
  const p = picked && part(picked, shown), it = p && p.on && p.shape !== "eye" && p.shape !== "mouth" && !p.carve && !armed && inst(picked); knob.hidden = !it; if (!it) return;
  const q = lens.point(C.add(it.o, it.M[1], reach(it.m) + it.m.R * 0.12)); knob.style.transform = `translate(${((q[0] + 1) / 2) * view.clientWidth}px,${((1 - q[1]) / 2) * view.clientHeight}px)`;
}
knob.addEventListener("pointerdown", (e) => { knob.setPointerCapture(e.pointerId); pull = { m: null }; dragging = true; });
knob.addEventListener("pointermove", (e) => {
  if (!pull) return; const m = copy(model), p = part(picked, m), it = inst(picked, m), host = inst(p.on, m), foot = C.add(it.o, it.M[1], -it.m.by), d = lens.ray(...spot(e)), n = C.unit(C.add(lens.eye, foot, -1));
  const t = C.dot(C.add(foot, lens.eye, -1), n) / C.dot(d, n), v = C.add(C.add(lens.eye, d, t), foot, -1), far = Math.hypot(...v); if (!(far > 0.02)) return;
  const l = C.into(host.M, C.unit(v)); if (!p.at[0] && Math.abs(l[0]) < 0.12) l[0] = 0; p.aim = C.unit(l);
  if (C.SHAPES[p.shape].dials.includes("stretch")) { let best = 9e9; for (let s = 1; s <= 7; s++) { const k = C.measure({ ...p, stretch: s }), gapTo = Math.abs(reach(k) + k.by + k.R * 0.12 - far); if (gapTo < best) { best = gapTo; p.stretch = s; } } }
  pull.m = m; show(m);
});
for (const t of ["pointerup", "pointercancel"]) knob.addEventListener(t, () => { if (pull) { dragging = false; const m = pull.m; pull = null; if (m) commit(m); } });
knob.addEventListener("keydown", (e) => { const d = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }[e.key]; if (d) { e.preventDefault(); command(`set ${part().name} lean ${d}`); } });

// ---------- controls ----------
function radios(box, name, options, value, face, pickIt) {
  options.forEach(([v, label], i) => { const l = document.createElement("label"), r = document.createElement("input"), f = face(v, i); r.type = "radio"; r.name = name; r.value = v; r.checked = v === value; r.setAttribute("aria-label", label); l.title = label; r.onchange = () => pickIt(v); l.append(r, f); box.append(l); });
}
const word = (v, label) => { const s = document.createElement("span"); s.className = "word"; s.textContent = label ?? v; return s; }, cap = (s) => s[0].toUpperCase() + s.slice(1);
for (const [key, list] of [["palette", Object.keys(C.PALETTES)], ["mood", Object.keys(C.MOODS)], ["finish", C.FINISHES]])
  radios($("#" + key), key, list.map((v) => [v, cap(v)]), null, (v) => { if (key !== "palette") return word(cap(v)); const s = document.createElement("span"); s.className = "strip"; s.append(...C.PALETTES[v].tones.map((t) => { const i = document.createElement("i"); i.style.background = t; return i; })); return s; }, (v) => { commit({ ...copy(model), [key]: v }); });

function panel() {
  const box = $("#part"), p = part(); box.hidden = !p; if (!p) return box.replaceChildren(); box.replaceChildren();
  const S = C.SHAPES[p.shape], el = (t, props = {}, ...kids) => { const e = Object.assign(document.createElement(t), props); e.append(...kids); box.append(e); return e; };
  el("input", { type: "text", value: p.name, maxLength: 20, ariaLabel: "Name of this part", onchange: (e) => edit((q) => (q.name = e.target.value)) });
  const dial = (key, label, a, b) => {
    const r = Object.assign(document.createElement("input"), { type: "range", min: a, max: b, step: 1, value: p[key] }); let base = null;
    r.oninput = () => { const m = copy(model); part(picked, m)[key] = +r.value; base = m; show(C.clean(m)); }; r.onchange = () => { if (base) edit((q) => (q[key] = +r.value)); };
    el("label", { className: "dial" }, label, r);
  };
  const host = p.on && part(p.on); dial("size", "Size", host ? Math.max(1, host.size - 5) : 4, host ? Math.min(9, host.size + (p.carve ? 0 : 1)) : 9);
  if (S.dials.includes("stretch")) dial("stretch", p.shape === "mouth" ? "Width" : "Stretch", 1, 7);
  if (S.dials.includes("curl")) dial("curl", p.shape === "mouth" ? "Smile" : "Curl", 0, 5);
  if (S.dials.includes("turn") && p.on) dial("turn", "Turn", 0, 7);
  const group = (title, name, opts, value, face, set) => { const f = document.createElement("fieldset"), l = document.createElement("legend"), r = document.createElement("div"); l.textContent = title; r.className = "row"; f.append(l, r); radios(r, name, opts, value, face, set); box.append(f); };
  group("Colour", "tone", C.TONES.map((t, i) => [i, cap(t)]), p.tone, (i) => { const d = document.createElement("span"); d.className = "dot"; d.style.background = C.palette(model.palette).tones[i]; return d; }, (v) => edit((q) => (q.tone = v)));
  if (p.shape === "eye") group("Look", "eyeLook", C.LOOKS.map((t, i) => [i, cap(t)]), p.look, (i) => word(cap(C.LOOKS[i])), (v) => edit((q) => (q.look = v)));
  if (p.on) group("Copies", "arrange", C.ARRANGE.map((t) => [t, cap(t)]), p.arrange, (t) => word(cap(t)), (v) => edit((q) => (q.arrange = v)));
  if (p.arrange === "ring" || p.arrange === "row") dial("count", "How many", 2, C.MAX_COPIES);
  if (p.shape !== "eye" && p.shape !== "mouth") {
    group("Join", "melt", C.MELTS.map((t, i) => [i, cap(t)]), p.melt, (i) => word(cap(C.MELTS[i])), (v) => edit((q) => (q.melt = v)));
    if (p.on) { const c = Object.assign(document.createElement("input"), { type: "checkbox", checked: p.carve, onchange: () => edit((q) => (q.carve = c.checked)) }); const l = el("label", {}, c, "Cut this shape out"); l.style.cssText = "display:flex;align-items:center;min-height:2.2rem;cursor:pointer"; }
  }
  if (p.on) { const a = el("div", { className: "actions" }); a.append(Object.assign(document.createElement("button"), { textContent: "Duplicate", onclick: twin }), Object.assign(document.createElement("button"), { textContent: "Remove", onclick: remove })); }
}
function remove() { const p = part(); if (!p) return; if (!p.on) return hint("That is the first part, so it has to stay. Use Start fresh to begin again."); picked = 0; command(`remove ${p.name}`); }
function twin() {
  const m = copy(model), p = part(picked, m), ids = C.branch(m, p.id), map = new Map(); let next = Math.max(...m.parts.map((q) => q.id));
  if (m.parts.length + ids.size > C.MAX_PARTS) return hint(`A model can have ${C.MAX_PARTS} parts.`);
  for (const q of m.parts.filter((q) => ids.has(q.id))) { map.set(q.id, ++next); m.parts.push({ ...copy(q), id: next, on: map.get(q.on) || q.on }); }
  const c = part(map.get(p.id), m); c.at = [c.at[0], c.at[1] * 0.6 + (c.at[1] > 0.3 ? -0.3 : 0.45), c.at[2]]; const place = m.parts.indexOf(c); commit(m); select(model.parts[place].id); pop(picked);
}

function refresh() {
  const R = stage.room(model), bg = stage.css(R.bg), L = (h) => C.dot(C.rgb(h), [0.2126, 0.7152, 0.0722]), T = C.palette(model.palette).tones, against = (h) => { const a = L(h) + 0.05, b = L(bg) + 0.05; return a > b ? a / b : b / a; };
  const ink = against(T[4]) > against(T[3]) ? T[4] : T[3]; document.documentElement.style.setProperty("--ink", ink); document.documentElement.style.setProperty("--paper", bg);
  for (const k of ["palette", "mood", "finish"]) document.querySelectorAll(`[name=${k}]`).forEach((r) => (r.checked = r.value === model[k]));
  $("#undo").disabled = !past.length; $("#redo").disabled = !future.length; panel(); thumbs();
}
// The shapes in the tray are the real thing, drawn in the current palette, light and finish.
const samples = {}; let lookNow = "";
for (const s of Object.keys(C.SHAPES)) {
  const b = document.createElement("button"), c = document.createElement("canvas"); c.width = c.height = 160; b.dataset.shape = s; b.setAttribute("aria-pressed", "false"); b.append(c, cap(s)); $("#tray").append(b); let start = null;
  b.onpointerdown = (e) => { start = [e.clientX, e.clientY]; if (e.pointerType === "mouse") b.setPointerCapture(e.pointerId); };
  b.onpointermove = (e) => { if (!start || e.pointerType !== "mouse") return; if (!armed && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 8) { arm(s); b.dragged = true; } if (b.dragged) { const g = ghost(s, e); g ? show(g.m) : shown !== model && show(model); } };
  b.onpointerup = (e) => { start = null; if (b.dragged) { if (!drop(e)) arm(null); setTimeout(() => (b.dragged = false)); } };
  b.onclick = (e) => { if (b.dragged) return; if (e.detail === 0) { command(`add ${s} on ${host().name}`, true); return; } arm(armed === s ? null : s); };
}
const host = () => { const p = part(); return p && p.shape !== "eye" && p.shape !== "mouth" && !p.carve ? p : model.parts[0]; };
function thumbs() {
  const now = [model.palette, model.mood, model.finish].join(); if (now === lookNow) return; lookNow = now;
  const R = stage.room(model), w = view.width, h = view.height; view.width = view.height = 160;
  for (const b of document.querySelectorAll("#tray button")) {
    const s = b.dataset.shape, S = C.SHAPES[s];
    if (!samples[s]) { const face = s === "mouth" || s === "eye", m = C.clean({ parts: [{ id: 1, shape: face ? "ball" : s, size: 7, stretch: s === "horn" || s === "limb" ? 5 : 4, curl: { horn: 1, limb: 2, fin: 1 }[s], tone: face ? 0 : S.tone }] }); if (face) m.parts.push({ ...m.parts[0], id: 2, shape: s, on: 1, at: [0, 0, 1], size: s === "eye" ? 8 : 7, curl: 3, tone: 4, look: 1 }); samples[s] = { mesh: stage.upload(C.build(m, { res: 40, floor: 2, light: [-0.5, 0.8, 0.6] })), yaw: face ? 0.2 : s === "horn" || s === "limb" || s === "fin" ? 1.2 : 0.6 }; }
    const { mesh: q, yaw } = samples[s], f = stage.framing(q.box); stage.draw(q, R, stage.lens({ yaw, pitch: 0.3, at: f.at, far: f.far * 0.92 }, 1), { floor: false }); const x = b.firstChild.getContext("2d"); x.clearRect(0, 0, 160, 160); x.drawImage(view, 0, 0);
  }
  view.width = w; view.height = h; if (mesh) { room = R; frame(); }
}

// ---------- commands, for people who type and for agents ----------
function command(text, animate) {
  const r = C.run(model, text); if (!r.ok) { hint(r.error); return { ok: false, error: r.error }; }
  const before = new Set(model.parts.map((p) => p.name)); commit(r.model); const p = r.last && model.parts.find((q) => q.name === r.last); if (!part()) picked = 0; if (p) { select(p.id); if (animate && !before.has(p.name)) pop(p.id); } else { panel(); touch(); }
  return { ok: true, ...C.report(model) };
}
const VIEWS = { front: [0, 0.12], back: [Math.PI, 0.12], left: [-Math.PI / 2, 0.12], right: [Math.PI / 2, 0.12], top: [0, 1.5], corner: [0.55, 0.28] };
function look(name = "corner", size = 800) {
  size = C.clamp(Math.round(+size) || 800, 64, 2400); if (name !== "sheet" && !Object.hasOwn(VIEWS, name)) throw Error(`Views: ${Object.keys(VIEWS).join(", ")}, sheet.`);
  const q = stage.upload(C.build(model, { res: 110, floor: 64, light: light(model) })), R = stage.room(model), w = view.width, h = view.height, f = stage.framing(q.box); view.width = view.height = size;
  const one = (v, box) => stage.draw(q, R, stage.lens({ yaw: VIEWS[v][0], pitch: VIEWS[v][1], ...f }, 1), { view: box }), k = size >> 1;
  if (name === "sheet") { one("front", [0, k, k, k]); one("right", [k, k, k, k]); one("back", [0, 0, k, k]); one("corner", [k, 0, k, k]); } else one(name, [0, 0, size, size]);
  const url = view.toDataURL("image/png"); view.width = w; view.height = h; frame(); return url;
}
const link = () => location.href.split("#")[0] + "#" + C.pack(model);
window.dollop = { help: () => C.HELP, run: (text) => command(text), report: () => C.report(model), look, link, undo: () => travel(past, future), redo: () => travel(future, past), model: () => copy(model), glb: () => C.glb(model), stl: () => C.stl(model) };

const answer = $("#answer");
$("#type").onclick = () => { const c = $("#commands"); c.hidden = !c.hidden; $("#type").setAttribute("aria-expanded", !c.hidden); if (!c.hidden) $("#script").focus(); touch(); };
$("#run").onclick = () => { const r = command($("#script").value); answer.textContent = r.ok ? ["Done.", `${r.size.wide} wide, ${r.size.tall} tall, ${r.size.deep} deep.`, ...r.notes.map((n) => "Note: " + n), "", ...r.parts].join("\n") : r.error; if (r.ok) $("#script").value = ""; };
$("#script").onkeydown = (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) $("#run").click(); };
$("#help").onclick = () => { answer.textContent = C.HELP; };
$("#lookToggle").onclick = () => { const o = $("#looks").classList.toggle("open"); $("#lookToggle").setAttribute("aria-expanded", o); };
document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#looks, #lookToggle")) $("#looks").classList.remove("open"); if (!e.target.closest("#save")) $("#save").open = false; });

$("#undo").onclick = () => travel(past, future); $("#redo").onclick = () => travel(future, past);
$("#surprise").onclick = () => { picked = 0; commit(M.make({ seed: (Math.random() * 1e9) | 0 })); want.zoom = 1; };
$("#fresh").onclick = () => { picked = 0; commit(C.fresh(model)); want.zoom = 1; };
const save = (data, ext, type) => { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([data], { type })); a.href = u; a.download = `${model.parts[0].name === "body" ? "dollop" : model.parts[0].name}.${ext}`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); $("#save").open = false; };
$("#web").onclick = () => (location.href = "view.html#" + C.pack(model));
$("#png").onclick = () => save(Uint8Array.from(atob(look("corner", 2000).split(",")[1]), (c) => c.charCodeAt(0)), "png", "image/png");
$("#glb").onclick = () => save(C.glb(model), "glb", "model/gltf-binary"); $("#stl").onclick = () => save(C.stl(model), "stl", "model/stl");
$("#link").onclick = async () => { $("#save").open = false; try { await navigator.clipboard.writeText(link()); hint("Link copied. The whole model is inside it."); } catch { hint("Copy the address from the address bar. The whole model is inside it."); } };
addEventListener("keydown", (e) => {
  if (e.target.matches("input[type=text], textarea")) return; const z = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (z && k === "z") { e.preventDefault(); e.shiftKey ? travel(future, past) : travel(past, future); } else if (z && k === "y") { e.preventDefault(); travel(future, past); }
  else if (z && k === "d" && part()?.on) { e.preventDefault(); twin(); } else if (e.key === "Escape") { if (armed) arm(null); else select(0); } else if ((e.key === "Delete" || e.key === "Backspace") && part()) { e.preventDefault(); remove(); }
});
addEventListener("hashchange", () => { const m = C.unpack(location.hash.slice(1)); if (m && C.pack(m) !== C.pack(model)) { picked = 0; commit(m); } });

let stored = null; try { stored = localStorage.getItem(KEY); } catch {}
model = (location.hash.length > 1 && C.unpack(location.hash.slice(1))) || (stored && C.unpack(stored)) || M.dollop();
keep(); refresh(); show(model); hint();
