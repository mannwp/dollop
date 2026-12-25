// A grid of living mascots, drawn one after another on a single hidden canvas. Used by the home page and Explore.
const keptList = () => { try { return JSON.parse(localStorage.getItem("dollop-kept")) || []; } catch { return []; } };
const toggleKept = (text) => { const l = keptList(); try { localStorage.setItem("dollop-kept", JSON.stringify(l.includes(text) ? l.filter((x) => x !== text) : [text, ...l].slice(0, 200))); } catch {} };
const mascotName = (m) => m.parts[0].name[0].toUpperCase() + m.parts[0].name.slice(1);
function DollopTiles(grid, C, { onkeep = () => {}, onbusy = () => {}, ondone = () => {} } = {}) {
  const stage = DollopStage(document.createElement("canvas"), C); if (!stage) return null;
  const L = DollopLive, tiles = new Map(), calm = matchMedia("(prefers-reduced-motion: reduce)"); let raf = 0, last = 0, making = 0;
  const inkOn = (bg, T) => { const l = (h) => C.bright(C.rgb(h)) + 0.05, d = (a, b) => Math.max(a, b) / Math.min(a, b); return d(l(T[4]), l(bg)) > d(l(T[3]), l(bg)) ? T[4] : T[3]; };
  function add(model, big) {
    const li = document.createElement("li"), a = document.createElement("a"), c = document.createElement("canvas"), n = document.createElement("span"), k = document.createElement("button"), text = C.pack(model), R = stage.room(model), bg = stage.css(R.bg);
    li.className = big ? "big" : ""; li.style.setProperty("--bg", bg); li.style.setProperty("--on", inkOn(bg, C.palette(model.palette).tones)); a.href = "view.html#" + text; n.className = "name"; n.textContent = mascotName(model); a.append(c, n);
    const mark = () => { const on = keptList().includes(text); k.setAttribute("aria-pressed", on); k.textContent = on ? "Kept" : "Keep"; k.setAttribute("aria-label", `${k.textContent} ${mascotName(model)}`); }; k.onclick = () => { toggleKept(text); mark(); onkeep(); }; mark();
    li.append(a, k); grid.append(li); const t = { model, c, R, faces: {}, until: 0 }; tiles.set(li, t); watch.observe(li);
    const enter = () => { t.over = true; act(t, "wave"); }, leave = () => { t.over = li.matches(":hover, :focus-within"); };
    li.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && enter()); li.addEventListener("pointerleave", leave); a.addEventListener("focus", () => a.matches(":focus-visible") && enter()); a.addEventListener("blur", leave);
  }
  const watch = new IntersectionObserver((list) => { for (const e of list) { const t = tiles.get(e.target); if (t && (t.seen = e.isIntersecting)) make(t); } }, { rootMargin: "300px" });
  async function make(t) {
    if (t.asked) return; t.asked = true; if (!making++) onbusy(); const b = await L.build(t.model, 72);
    if (!t.gone) { const bones = L.rig(t.model, b); t.mesh = stage.upload(b); t.frame = stage.framing(b.box); t.actor = L.actor(t.model, bones, b.box); t.pose = t.actor.step(0, null); draw(t); } if (!--making) ondone();
  }
  function draw(t) {
    const s = Math.min(900, Math.round(t.c.clientWidth * Math.min(devicePixelRatio || 1, 2))) || 300, v = stage.canvas; if (t.c.width !== s) t.c.width = t.c.height = s; if (v.width !== s) v.width = v.height = s;
    stage.draw(t.faces[t.actor.face] || t.mesh, t.R, L.frameLens(stage, t.frame, 1), { pose: t.pose, shadow: 1 - 0.6 * t.pose.air }); const x = t.c.getContext("2d"); x.clearRect(0, 0, s, s); x.drawImage(v, 0, 0);
  }
  // Whoever the pointer is on comes alive. The rest take turns.
  async function act(t, mood) {
    if (!t.actor) return; t.actor.play(mood); t.until = performance.now() + 2600; if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
    if (!t.dressing) { t.dressing = true; const v = L.withFace(t.model, "happy"); if (v) { const b = await L.build(v, 72); if (t.gone) return; L.rig(v, b); t.faces.happy = stage.upload(b); } }
  }
  function tick(now) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now; raf = 0; let busy = false;
    for (const t of tiles.values()) if (t.actor && t.seen && (t.over || t.until > now)) { busy = true; t.pose = t.actor.step(dt, null); draw(t); }
    if (busy) raf = requestAnimationFrame(tick);
  }
  setInterval(() => { if (calm.matches || document.hidden) return; const idle = [...tiles].filter(([li, t]) => { const b = li.getBoundingClientRect(); return t.actor && !t.over && t.until < performance.now() && b.bottom > 0 && b.top < innerHeight; }); if (idle.length) act(idle[Math.floor(Math.random() * idle.length)][1], ["wave", "nod", "cheer", "wow"][Math.floor(Math.random() * 4)]); }, 1700);
  let wide = innerWidth; addEventListener("resize", () => { if (wide !== innerWidth) { wide = innerWidth; requestAnimationFrame(() => { for (const t of tiles.values()) if (t.pose) draw(t); }); } });
  return { add, clear() { for (const t of tiles.values()) { t.gone = true; for (const m of [t.mesh, ...Object.values(t.faces)]) if (m) stage.drop(m); } tiles.clear(); watch.disconnect(); grid.replaceChildren(); } };
}
