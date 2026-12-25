// Puts a living mascot on any web page:
//   <script src="https://your-site/dollop/embed.js"></script>
//   <dollop-mascot model="..."></dollop-mascot>
// It loads core.js and render.js from the folder it came from. Nothing else is fetched, and nothing is sent anywhere.
const DollopLive = (() => {
  const base = document.currentScript ? document.currentScript.src.replace(/[^/]*$/, "") : "", calm = matchMedia("(prefers-reduced-motion: reduce)");
  const load = (f) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = base + f; s.onload = ok; s.onerror = () => no(Error(`Dollop could not load ${base + f}`)); document.head.append(s); });
  let C = null, need = null;
  const ready = () => (need ||= (async () => { if (typeof DollopCore === "undefined") await load("core.js"); if (typeof DollopStage === "undefined") await load("render.js"); return (C = DollopCore()); })());

  // ---------- building, off the main thread where the page allows it ----------
  let worker, jobs = new Map(), count = 0;
  function build(model, res) {
    const opts = { res, floor: 48, light: C.MOODS[model.mood].dir }, here = () => C.build(model, opts);
    if (worker === undefined) try {
      worker = new Worker(URL.createObjectURL(new Blob([`const C=(${DollopCore})();onmessage=({data:[id,m,o]})=>{const b=C.build(m,o);postMessage([id,b],[b.pos.buffer,b.nor.buffer,b.tone.buffer,b.bake.buffer,b.tri.buffer])}`], { type: "text/javascript" })));
      worker.onmessage = ({ data: [id, b] }) => { jobs.get(id)?.done(b); jobs.delete(id); };
      worker.onerror = () => { worker = null; for (const j of jobs.values()) j.done(j.here()); jobs.clear(); };     // some sites forbid workers
    } catch { worker = null; }
    if (!worker) return new Promise((r) => setTimeout(() => r(here())));
    return new Promise((done) => { jobs.set(++count, { done, here }); worker.postMessage([count, model, opts]); });
  }

  // ---------- which parts can move ----------
  const ROLES = [["arm", /^(arm|wing|hand|fin|flipper)/], ["top", /^(ear|leaf|stem|stalk|antenna|tuft|feather|swirl|straw)/], ["tail", /^(tail|tentacle)/], ["", /^(leg|foot|horn|beak|point|petal|plate|spot|body)/]];
  function rig(model, b) {
    const list = C.flatten(model), P = model.parts, bones = [], bearing = new Set(P.filter((p) => p.shape === "eye" || p.shape === "mouth").map((p) => p.on)), owner = P.map(() => []);
    P.forEach((p, i) => {
      if (!p.on || p.carve || !["limb", "horn", "fin"].includes(p.shape)) return;
      const copies = list.filter((c) => c.index === i), kin = C.branch(model, p.id), c = copies[0]; if (!c || bones.length + copies.length > 8 || [...bearing].some((id) => kin.has(id)) || owner[i].length) return;
      const named = ROLES.find(([, re]) => re.test(p.name)), role = named ? named[0] : p.shape === "horn" ? "" : c.M[1][1] > 0.8 ? "top" : copies.length === 2 && Math.abs(c.o[0]) > 0.2 && c.M[1][1] > -0.7 ? "arm" : ""; if (!role) return;
      const mine = copies.map((c) => {
        const at = C.add(c.o, c.M[1], -c.m.by), tip = c.m.t === 1 ? C.add(C.out(c.M, C.arcAt(c.m, 1).p), c.o) : C.add(c.o, c.M[1], c.m.h[1]), d = C.add(tip, at, -1), side = Math.sign(c.o[0]) || 1;
        const n = bones.push({ at, role, side, reach: p.shape === "fin" ? 0.18 : 1, mid: c.mid, len: Math.hypot(...d), rise: Math.atan2(d[1], Math.hypot(d[0], d[2])), axis: role === "tail" ? [0, 1, 0] : [0, 0, side] }); return n;
      });
      P.forEach((q, j) => { if (kin.has(q.id)) owner[j] = mine; });
    });
    const n = b.pos.length / 3, skin = new Uint8Array(n * 2);
    for (let i = 0; i < n; i++) {
      const mine = owner[b.bake[i * 4 + 2]]; if (!mine || !mine.length) continue; const p = [b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]], far = (q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      let best = mine[0]; for (const k of mine) if (far(bones[k - 1].mid) < far(bones[best - 1].mid)) best = k;
      const B = bones[best - 1], t = C.clamp((far(B.at) / B.len - 0.28) / 0.5, 0, 1); skin[i * 2] = best; skin[i * 2 + 1] = 255 * t * t * (3 - 2 * t);
    }
    b.skin = skin; return bones;
  }

  // ---------- faces: the same model with a different mouth ----------
  const mouths = { happy: (p) => ({ curl: 4, turn: 0, stretch: Math.min(7, p.stretch + 1) }), sad: (p) => ({ curl: 3, turn: 4, stretch: Math.max(1, p.stretch - 1) }), open: (p) => ({ shape: "ball", carve: true, curl: 0, stretch: 4, melt: 0, size: Math.max(1, p.size - 1) }) };
  function withFace(model, face) { if (!mouths[face] || !model.parts.some((p) => p.shape === "mouth")) return null; return C.clean({ ...model, parts: model.parts.map((p) => (p.shape === "mouth" ? { ...p, ...mouths[face](p) } : p)) }); }

  // ---------- acting. Each mood turns seconds into a handful of numbers. ----------
  // hop, squash, yaw, pitch, roll, sway; raise: arms, 0 as built to 1 overhead; flap: extra arm swing; ears, tail; shut and arc: eyelids; gx gy: gaze
  const { sin, cos, abs, max, min, PI, exp } = Math, REST = { hop: 0, squash: 0, yaw: 0, pitch: 0, roll: 0, sway: 0, left: 0, right: 0, flap: 0, wave: 0, ears: 0, tail: 0, shut: 0, arc: 1, gx: 0, gy: 0, look: 1 };
  const hop = (t, len) => { const k = (t % len) / len, air = C.clamp((k - 0.2) / 0.6, 0, 1), up = 4 * air * (1 - air); return { hop: up, squash: k < 0.2 ? -0.16 * sin((k / 0.2) * PI) : k > 0.8 ? -0.13 * sin(((k - 0.8) / 0.2) * PI) : 0.07 * abs(cos(air * PI)) }; };
  const MOODS = {
    idle:  { act: (t) => ({ squash: 0.013 * sin(t * 2.1), sway: 0.02 * sin(t * 0.9), flap: 0.07 * sin(t * 2.1), ears: 0.06 * sin(t * 1.3), tail: 0.22 * sin(t * 2.4) }) },
    think: { act: (t) => ({ roll: 0.1, sway: 0.03 * sin(t * 1.1), gx: 0.45, gy: 0.55 + 0.08 * sin(t * 1.6), look: 0, right: 0.6, flap: 0.05 * sin(t * 5), squash: 0.012 * sin(t * 2), ears: 0.1 * sin(t * 2), tail: 0.1 * sin(t) }) },
    talk:  { act: (t) => ({ pitch: 0.035 * sin(t * 7.3), roll: 0.03 * sin(t * 2.9), squash: 0.018 * sin(t * 9), flap: 0.22 * sin(t * 4.1), left: 0.2 + 0.2 * sin(t * 1.7), right: 0.2 + 0.2 * sin(t * 2.3), ears: 0.08 * sin(t * 5), tail: 0.2 * sin(t * 3) }), face: (t) => (sin(t * 13) + sin(t * 7.7) > 0 ? "open" : "") },
    happy: { act: (t) => ({ ...hop(t, 0.9), hop: hop(t, 0.9).hop * 0.35, roll: 0.05 * sin(t * 3.5), flap: 0.3 * sin(t * 7), ears: 0.15 * sin(t * 7), tail: 0.6 * sin(t * 9) }), face: "happy" },
    sad:   { act: (t) => ({ pitch: 0.12, squash: -0.05 + 0.008 * sin(t * 1.4), roll: 0.03 * sin(t * 0.8), shut: 0.35, gy: -0.5, look: 0, ears: -0.35, flap: -0.12 }), face: "sad" },
    sleep: { act: (t) => ({ shut: 1, arc: 1, roll: 0.13, pitch: 0.06, squash: 0.035 * sin(t * 1.25), look: 0, ears: -0.2 + 0.05 * sin(t * 1.25), flap: -0.05 }) },
    shy:   { act: (t) => ({ shut: 1, arc: -1, yaw: 0.5, roll: -0.09, pitch: 0.08, squash: 0.012 * sin(t * 2.5), look: 0, left: 0.55, right: 0.55, ears: -0.12 }) },
    wave:  { last: 2.4, act: (t) => ({ roll: -0.07, right: 1, wave: 0.38 * sin(t * 12), left: 0, squash: 0.02 * sin(t * 6), ears: 0.12 * sin(t * 8), tail: 0.5 * sin(t * 9) }), face: "happy" },
    cheer: { last: 2.2, act: (t) => ({ ...hop(min(t, 2.199), 0.733), left: 1, right: 1, flap: 0.2 * sin(t * 14), yaw: 2 * PI * C.clamp((t - 0.88) / 0.44, 0, 1), shut: 1, arc: -1, ears: 0.25 * sin(t * 9), tail: 0.5 * sin(t * 12) }), face: "happy" },
    nod:   { last: 1.2, act: (t) => ({ pitch: 0.13 * (1 - cos(t * 10.5)) * 0.5 * (1 - t / 1.4), squash: -0.03 * (1 - cos(t * 10.5)), ears: 0.1 * sin(t * 10) }), face: "happy" },
    no:    { last: 1.2, act: (t) => ({ yaw: 0.42 * sin(t * 13) * (1 - t / 1.3), flap: 0.2 * sin(t * 13), ears: 0.2 * sin(t * 13) }), face: "sad" },
    wow:   { last: 1.5, act: (t) => ({ ...(t < 0.6 ? hop(t, 0.6) : {}), left: 0.7, right: 0.7, flap: 0.1 * sin(t * 18), ears: 0.3, gy: 0.2 }), face: "open" },
  };
  const angles = (yaw, pitch, roll) => { const [a, b, c, d, e, f] = [cos(yaw), sin(yaw), cos(pitch), sin(pitch), cos(roll), sin(roll)], turn = ([x, y, z]) => { [x, y] = [x * e - y * f, x * f + y * e]; [y, z] = [y * c - z * d, y * d + z * c]; return [x * a + z * b, y, z * a - x * b]; }; return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(turn); };

  // One mascot and what it is doing. Knows nothing about canvases, so a page can draw forty of them on one.
  function actor(model, bones, box) {
    const tall = box[1][1] - box[0][1]; let base = "idle", now = "idle", since = 0, from = REST, cur = REST, blink = 1 + Math.random() * 3, gx = 0, gy = 0, clock = 0;
    const go = (name) => { from = cur; now = name; since = clock; };
    return {
      face: "", get mood() { return now; }, get base() { return base; },
      play(name) { if (!Object.hasOwn(MOODS, name)) throw Error(`Moods: ${Object.keys(MOODS).join(", ")}.`); if (!MOODS[name].last) base = name; go(name); },
      // toward: where to look, -1 to 1 each way, or null.
      step(dt, toward) {
        clock += dt; let t = clock - since; if (MOODS[now].last && t > MOODS[now].last) { go(base); t = 0; }
        const still = calm.matches, a = { ...REST, ...MOODS[now].act(still ? 0 : t) }, k = still ? 1 : min(1, t / 0.28), e = k * k * (3 - 2 * k); if (still) a.hop = 0;
        cur = {}; for (const key in REST) cur[key] = from[key] + (a[key] - from[key]) * (key === "arc" ? +(k > 0.5) : e); if (now === "cheer" && t > 1.32) from = { ...from, yaw: 0 };
        const f = MOODS[now].face; this.face = still && now === "talk" ? "" : typeof f === "function" ? f(t) : f || "";
        const ease = still ? 1 : 1 - exp(-dt * 7); gx += ((toward ? toward[0] : 0) - gx) * ease; gy += ((toward ? toward[1] : 0) - gy) * ease;
        let shut = cur.shut, arc = cur.arc; blink -= dt; if (blink < 0) { if (blink < -0.16) blink = Math.random() < 0.18 ? 0.12 : 2 + Math.random() * 3.5; else if (!still) shut = max(shut, sin((-blink / 0.16) * PI)); }
        const s = 1 + cur.squash, w = 1 / Math.sqrt(s), raise = { "-1": cur.left, 1: cur.right }, l = cur.look, full = cur.yaw >= 2 * PI - 0.001 ? 0 : cur.yaw;
        return { squash: [w, s, w], shift: [0, cur.hop * tall * 0.2, 0], air: cur.hop, sway: [0, 0, 1, cur.sway / tall], turn: angles(full + gx * 0.32 * l, cur.pitch - gy * 0.13 * l, cur.roll), shut, arc, gaze: [(cur.gx + gx * 0.75 * l) * 0.8, (cur.gy + gy * 0.6 * l) * 0.8, 0],
          bones: bones.map((b) => ({ ...b, angle: b.role === "arm" ? (1.05 - b.rise) * raise[b.side] * b.reach + cur.flap + (b.side > 0 ? cur.wave * b.reach : 0) : b.role === "top" ? cur.ears : cur.tail * 0.8 })) };
      },
    };
  }

  // ---------- the tag ----------
  class Mascot extends HTMLElement {
    static observedAttributes = ["model", "mood", "label"];
    #root = this.attachShadow({ mode: "open" }); #stage = null; #actor = null; #meshes = {}; #room = null; #frame = null; #model = null; #ticket = 0; #seen = true; #raf = 0; #last = 0; #to = null; #queue = null; #at = null; #off = null; #size = null;
    constructor() {
      super(); this.#root.innerHTML = `<style>:host{display:inline-block;width:240px;height:240px;position:relative}:host([hidden]){display:none}:host([corner]){position:fixed;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));width:150px;height:150px;z-index:2147483000}:host([corner=left]){right:auto;left:12px}canvas{width:100%;height:100%;display:block;-webkit-mask:linear-gradient(90deg,#0000,#000 7%,#000 93%,#0000);mask:linear-gradient(90deg,#0000,#000 7%,#000 93%,#0000)}</style><canvas aria-hidden="true"></canvas><slot hidden></slot>`;
    }
    connectedCallback() {
      if (!this.hasAttribute("role")) this.setAttribute("role", "img");
      const canvas = this.#root.querySelector("canvas"), move = (e) => { if (e.pointerType === "touch" && e.type === "pointermove") return; if (C) this.#to = this.#aim(e.clientX, e.clientY); }, gone = () => (this.#to = null);
      const seen = new IntersectionObserver(([e]) => { this.#seen = e.isIntersecting; this.#wake(); }), size = new ResizeObserver(() => { const d = min(devicePixelRatio || 1, 2); this.#size = [max(1, Math.round(canvas.clientWidth * d)), max(1, Math.round(canvas.clientHeight * d))]; this.#wake(); });
      seen.observe(this); size.observe(canvas); addEventListener("pointermove", move, { passive: true }); addEventListener("pointerdown", move, { passive: true }); document.documentElement.addEventListener("pointerleave", gone);
      this.#off = () => { seen.disconnect(); size.disconnect(); removeEventListener("pointermove", move); removeEventListener("pointerdown", move); document.documentElement.removeEventListener("pointerleave", gone); cancelAnimationFrame(this.#raf); this.#raf = 0; };
      this.#show();
    }
    disconnectedCallback() { this.#off?.(); }
    attributeChangedCallback(k, was, v) { if (was === v || !this.isConnected) return; if (k === "model") this.#show(); else if (k === "mood") this.play(v || "idle"); else this.#name(); }
    #name() { this.setAttribute("aria-label", this.getAttribute("label") || `${this.name}, the mascot`); }
    get name() { const n = this.#model?.parts[0].name || "mascot"; return n[0].toUpperCase() + n.slice(1); }
    get model() { return this.getAttribute("model"); } set model(v) { this.setAttribute("model", v); }
    get mood() { return this.#actor?.base || this.getAttribute("mood") || "idle"; } set mood(v) { this.setAttribute("mood", v); }
    static moods = Object.keys(MOODS);
    // wave, cheer, nod, no and wow happen once. The others last until you choose another.
    play(name) { if (!Object.hasOwn(MOODS, name)) throw Error(`Moods: ${Object.keys(MOODS).join(", ")}.`); if (this.#actor) { this.#actor.play(name); this.#wake(); } else this.#queue = name; }
    // Watch something on the page instead of the pointer; lookAt(null) goes back to the pointer.
    lookAt(node) { this.#at = node; }
    #aim(x, y) { const b = this.getBoundingClientRect(), s = max(260, b.width * 1.6); return [C.clamp((x - b.left - b.width / 2) / s, -1, 1), C.clamp((b.top + b.height * 0.45 - y) / s, -1, 1)]; }
    async #show() {
      if (!this.hasAttribute("model")) return;
      const id = ++this.#ticket; await ready(); if (id !== this.#ticket) return; const text = this.getAttribute("model") || "", m = C.unpack(text.split("#").pop()); if (!m) return this.#fail("The model text is missing or damaged.");
      this.#stage ||= DollopStage(this.#root.querySelector("canvas"), C); if (!this.#stage) return this.#fail("This browser has no WebGL 2.");
      const shape = JSON.stringify(m.parts.map(({ name, ...p }) => p)), was = this.#model; this.#model = m; this.#name(); this.#room = this.#stage.room(m);
      if (was && this.#shape === shape && was.mood === m.mood) { this.#wake(); return; } this.#shape = shape;                       // only the colours changed
      const fine = Math.round(C.clamp(this.clientWidth / 4, 80, 128)), b = await build(m, fine); if (id !== this.#ticket) return; const old = this.#actor?.base, bones = rig(m, b);
      this.#meshes = { "": this.#stage.upload(b, this.#meshes[""]) }; this.#frame = this.#stage.framing(b.box); this.#actor = actor(m, bones, b.box);
      this.#actor.play(old || this.getAttribute("mood") || "idle"); if (this.#queue) { this.#actor.play(this.#queue); this.#queue = null; } this.#wake(); this.dispatchEvent(new Event("ready"));
      for (const f of ["happy", "open", "sad"]) { const v = withFace(m, f); if (!v) break; const q = await build(v, fine); if (id !== this.#ticket) return; rig(v, q); this.#meshes[f] = this.#stage.upload(q); }
    }
    #shape = "";
    #fail(why) { console.warn("dollop-mascot:", why); this.#root.querySelector("canvas").hidden = true; this.#root.querySelector("canvas").style.display = "none"; this.#root.querySelector("slot").hidden = false; }
    #wake() { if (!this.#raf && this.#seen && this.#actor && this.isConnected) { this.#last = 0; this.#raf = requestAnimationFrame(this.#tick); } }
    #tick = (t) => {
      this.#raf = 0; if (!this.#seen || !this.#stage) return; const c = this.#stage.canvas, dt = this.#last ? min(0.05, (t - this.#last) / 1000) : 0.016; this.#last = t;
      if (this.#size && (c.width !== this.#size[0] || c.height !== this.#size[1])) [c.width, c.height] = this.#size;
      const pose = this.#actor.step(dt, this.#at?.isConnected ? (({ left, top, width, height }) => this.#aim(left + width / 2, top + height / 2))(this.#at.getBoundingClientRect()) : this.getAttribute("follow") === "off" ? null : this.#to), mesh = this.#meshes[this.#actor.face] || this.#meshes[""];
      this.#stage.draw(mesh, this.#room, frameLens(this.#stage, this.#frame, c.width / c.height), { pose, shadow: this.getAttribute("shadow") === "off" ? 0 : 1 - 0.6 * pose.air });
      this.#raf = requestAnimationFrame(this.#tick);
    };
  }
  const frameLens = (stage, f, aspect) => stage.lens({ yaw: 0.2, pitch: 0.12, at: f.at, far: f.far * 1.12 }, aspect, [0, -0.06]);
  if (!customElements.get("dollop-mascot")) customElements.define("dollop-mascot", Mascot);
  return { ready, build, rig, actor, withFace, frameLens, moods: Object.fromEntries(Object.entries(MOODS).map(([k, v]) => [k, !!v.last])) };
})();
