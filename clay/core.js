// Dollop's engine. No DOM in here: the page, its workers and Node all run this same function.
//
// A model is a tree of soft shapes. Every part sits on the surface of its parent, so nothing can float.
// All shapes are signed distance fields, melted together and then turned into a mesh.
function DollopCore() {
  const { sqrt, abs, min, max, sin, cos, atan2, PI, hypot, floor, ceil, round } = Math;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ---------- the rules: everything a model can be is listed here ----------
  const SHAPES = {
    //      default tone, size relative to parent, which dials make sense
    ball:  { tone: 0, step: -1, dials: ["stretch"] },
    limb:  { tone: 0, step: -1, dials: ["stretch", "curl", "turn"] },
    horn:  { tone: 3, step: -2, dials: ["stretch", "curl", "turn"] },
    fin:   { tone: 2, step: -1, dials: ["stretch", "curl", "turn"] },
    block: { tone: 1, step: -1, dials: ["stretch", "turn"] },
    dome:  { tone: 1, step: 0, dials: ["stretch"] },
    ring:  { tone: 2, step: -2, dials: ["stretch", "turn"] },
    eye:   { tone: 4, step: -3, dials: [] },
    mouth: { tone: 4, step: -1, dials: ["stretch", "curl"] },
  };
  const TONES = ["main", "second", "accent", "light", "dark"];
  const MELTS = ["crisp", "soft", "gooey"], MELT_K = [0.07, 0.34, 0.8];
  const ARRANGE = ["one", "pair", "ring", "row"];
  const LOOKS = ["bead", "wide", "sleepy"];
  const PALETTES = {
    tidepool: { bg: "#9fcac5", tones: ["#e2583e", "#f3a477", "#f6cf57", "#fcefdf", "#1f3b45"] },
    lagoon:   { bg: "#f3c4a2", tones: ["#1f7a8c", "#58b0a8", "#ee5a5d", "#fdf3e1", "#16323f"] },
    moss:     { bg: "#ccd29c", tones: ["#4f7a4a", "#8fae5a", "#e8743b", "#f5efd6", "#25352b"] },
    plum:     { bg: "#dcb5c8", tones: ["#6b3a6e", "#b0578d", "#f2b33d", "#fbe9e4", "#2b1a35"] },
    canary:   { bg: "#8db3da", tones: ["#f3c33f", "#f08a3c", "#d8433b", "#fff6dc", "#33302b"] },
    arcade:   { bg: "#35315a", tones: ["#e84a7a", "#7b5be0", "#36d0b2", "#f7e7f2", "#16142b"] },
    glacier:  { bg: "#d3dfe9", tones: ["#6fa3cf", "#b9d4e8", "#f0705a", "#ffffff", "#24405c"] },
    brick:    { bg: "#b4c5b0", tones: ["#b5442f", "#dd8a5e", "#2f6f73", "#f3e6d2", "#3a211c"] },
    ink:      { bg: "#d6d6d2", tones: ["#2f3035", "#757a82", "#e5402a", "#f4f2ec", "#141416"] },
    sherbet:  { bg: "#b6dfc3", tones: ["#f59db0", "#fbc995", "#7c6ad6", "#fffaf0", "#4a3558"] },
  };
  const MOODS = {
    noon:   { dir: [-0.5, 0.85, 0.6], key: "#fff4e2", keyI: 2.0, sky: "#e6f0ff", amb: 0.95, tint: "#ffffff", mix: 0.0 },
    studio: { dir: [0.45, 0.75, 0.75], key: "#ffffff", keyI: 1.45, sky: "#ffffff", amb: 1.25, tint: "#ffffff", mix: 0.18 },
    dusk:   { dir: [-0.85, 0.36, 0.42], key: "#ff9a5c", keyI: 2.5, sky: "#9aa0e8", amb: 0.8, tint: "#d9705f", mix: 0.42 },
    fog:    { dir: [0.1, 0.95, 0.4], key: "#f4f7f8", keyI: 0.75, sky: "#f2f6f7", amb: 1.5, tint: "#e9eeee", mix: 0.55 },
    night:  { dir: [0.6, 0.7, -0.2], key: "#b8ccff", keyI: 2.1, sky: "#6f86d6", amb: 0.62, tint: "#141a3c", mix: 0.78 },
  };
  // Any brand colour works as a palette too: the other four tones and the backdrop are worked out from it.
  const HEX = /^#[0-9a-f]{6}$/, mixed = {};
  const palette = (name) => (has(PALETTES, name) ? PALETTES[name] : HEX.test(name) ? (mixed[name] ||= derive(name)) : PALETTES.tidepool);
  function derive(hex) {
    const [r, g, b] = rgb(hex), l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0815 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
    const L = 0.2105 * l + 0.7936 * m - 0.0041 * s, A = 1.978 * l - 2.4286 * m + 0.4506 * s, B = 0.0259 * l + 0.7828 * m - 0.8087 * s, c = hypot(A, B), grey = c < 0.03, h = grey ? 1 : atan2(B, A);
    const mix = (L, c, h) => { for (; ; c *= 0.94) {                    // OKLCH to hex, giving up colour strength until the screen can show it
      const a = c * cos(h), b = c * sin(h), l = (L + 0.3963 * a + 0.2158 * b) ** 3, m = (L - 0.1056 * a - 0.0639 * b) ** 3, s = (L - 0.0895 * a - 1.2915 * b) ** 3;
      const v = [4.0767 * l - 3.3077 * m + 0.231 * s, -1.2685 * l + 2.6098 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s];
      if (c < 0.004 || v.every((x) => x > -0.002 && x < 1.002)) return "#" + v.map((x) => { x = clamp(x, 0, 1); return round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0"); }).join(""); } };
    const main = L < 0.34 ? mix(0.34, c, h) : L > 0.93 ? mix(0.93, c, h) : hex;
    return { bg: mix(0.915, 0.042, h + 2.9), tones: [main, mix(L > 0.8 ? L - 0.13 : min(0.9, L + 0.16), grey ? 0.012 : c * 0.7, h + (L > 0.8 ? -0.3 : 0.12)), h > 0.75 && h < 2 && !grey ? mix(0.66, 0.19, 0.5) : mix(0.84, 0.15, 1.45), mix(0.965, 0.018, h), mix(0.27, 0.035, h)] };
  }
  const FINISHES = ["clay", "glaze", "felt", "pearl"];
  const MAX_PARTS = 60, MAX_COPIES = 12, MAX_INSTANCES = 220;

  // ---------- sizes come from ladders, so any two of them suit each other ----------
  const radius = (size) => 0.16 * 1.3 ** (size - 1);
  const factor = (stretch) => 1.28 ** (stretch - 4);
  const CURL = [0, 0.7, 1.4, 2.3, 3.3, 4.5];

  // Measurements of a part in its own frame: y is the way it points, z is the way it curls.
  // h, c: half size and centre of its box. by: how far below the origin its base is. sink: how deep it is set in.
  function measure(p, host) {
    const R = radius(p.size), f = factor(p.stretch), th = CURL[p.curl];
    switch (p.shape) {
      case "ball": { const a = R * f ** -0.35, b = R * f; return { t: 0, R, a, b, h: [a, b, a], c: [0, 0, 0], by: b, sink: 0.42 * min(a, b) }; }
      case "limb": return arc({ t: 1, R, r0: R * 0.4, r1: R * 0.36, L: R * 2.1 * f, th, sink: R * 0.2 });
      case "horn": return arc({ t: 1, R, r0: R * 0.52, r1: R * 0.09, L: R * 2.1 * f, th, sink: R * 0.22 });
      case "fin": { const a = R * 0.2, b = R * f, w = R * 0.62; const s = th * 0.16; return { t: 2, R, a, b, w, s, h: [a, b, w + s * b * 2], c: [0, 0, s * b], by: b, sink: 0.35 * min(b, R) }; }
      case "block": { const a = R * 0.82 * f ** -0.3, b = R * 0.82 * f; return { t: 3, R, a, b, e: 0.3 * min(a, b), h: [a, b, a], c: [0, 0, 0], by: b, sink: 0.35 * min(a, b) }; }
      case "dome": { const b = R * 0.95 * f; return { t: 4, R, a: R, b, e: 0.2 * min(R, b), h: [R, b / 2, R], c: [0, b / 2, 0], by: 0, sink: 0.16 * min(R, b) }; }
      case "ring": { const r = R * 0.25 * (f < 1 ? f ** -0.5 : 1), le = f > 1 ? R * (f - 1) * 0.8 : 0, M = R * 0.72; return { t: 5, R, r, le, M, h: [r, M + r + le, M + r], c: [0, 0, 0], by: M + r + le, sink: r + M * 0.4 }; }
      case "mouth": { const face = host ? min(host.h[0], host.h[1], host.h[2]) : 9, w = min(R * 0.62 * f, face * 0.75), r = min(R * 0.13, face * 0.2), q = CURL[p.curl] * 0.42 + 0.02; const rise = (w / q) * (1 - cos(q)), dep = min(0.55 * w + 0.12 * R, face * 0.5);
        return { t: 6, R, L: w, th: q, r, dep, h: [w + r, dep, rise / 2 + r], c: [0, 0, rise / 2], by: 0, sink: 0, rise }; }
      default: { const r = R * 0.55; return { t: 9, R, r, h: [r, r, r], c: [0, 0, 0], by: 0, sink: r * 0.3 }; }
    }
  }
  function arcAt(m, k) { // a point on the spine of a limb or horn, and which way it is heading
    const q = m.th * k;
    if (m.th < 0.02) return { p: [0, m.L * k, 0], d: [0, 1, 0] };
    const o = m.L / m.th;
    return { p: [0, o * sin(q), o * (1 - cos(q))], d: [0, cos(q), sin(q)] };
  }
  function arc(m) {
    const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let k = 0; k <= 16; k++) { const { p } = arcAt(m, k / 16), r = m.r0 + ((m.r1 - m.r0) * k) / 16; for (let i = 0; i < 3; i++) { lo[i] = min(lo[i], p[i] - r); hi[i] = max(hi[i], p[i] + r); } }
    m.h = [0, 1, 2].map((i) => (hi[i] - lo[i]) / 2); m.c = [0, 1, 2].map((i) => (hi[i] + lo[i]) / 2);
    m.by = 0; m.slope = 1 / hypot(1, (m.r0 - m.r1) / m.L);
    return m;
  }

  const oval = (x, y, z, a, b, c) => {
    const A = 1 / (a * a), B = 1 / (b * b), D = 1 / (c * c), X = x * x * A, Y = y * y * B, Z = z * z * D;
    const k0 = sqrt(X + Y + Z), k1 = sqrt(X * A + Y * B + Z * D);
    return k1 < 1e-6 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1;
  };
  function dist(m, x, y, z) {
    switch (m.t) {
      case 0: return oval(x, y, z, m.a, m.b, m.a);
      case 1: {
        if (m.th < 0.02) { const k = clamp(y / m.L, 0, 1); return (sqrt(x * x + (y - k * m.L) * (y - k * m.L) + z * z) - m.r0 - (m.r1 - m.r0) * k) * m.slope; }
        const o = m.L / m.th; let q = atan2(y, o - z);
        if (q < m.th / 2 - PI) q += 2 * PI;
        q = clamp(q, 0, m.th);
        const dy = y - o * sin(q), dz = z - o * (1 - cos(q));
        return (sqrt(x * x + dy * dy + dz * dz) - m.r0 - ((m.r1 - m.r0) * q) / m.th) * m.slope;
      }
      case 2: { const u = (y + m.b) / (2 * m.b); return oval(x, y, z - m.s * m.b * 2 * u * u, m.a, m.b, m.w * (1.15 - 0.4 * u)) * 0.8; }
      case 3: { const qx = abs(x) - m.a + m.e, qy = abs(y) - m.b + m.e, qz = abs(z) - m.a + m.e, X = max(qx, 0), Y = max(qy, 0), Z = max(qz, 0); return sqrt(X * X + Y * Y + Z * Z) + min(max(qx, qy, qz), 0) - m.e; }
      case 4: { const d = oval(x, y, z, m.a, m.b, m.a), g = -y, k = m.e, h = max(k - abs(d - g), 0) / k; return max(d, g) + h * h * k * 0.25; }
      case 5: { const Y = max(abs(y) - m.le, 0), q = sqrt(z * z + Y * Y) - m.M; return sqrt(q * q + x * x) - m.r; }
      case 6: {
        const X = abs(x), o = m.L / m.th, q = clamp(atan2(X, o - z), 0, m.th), dx = X - o * sin(q), dz = z - o * (1 - cos(q));
        const d = sqrt(dx * dx + dz * dz) - m.r * (1 - 0.35 * (q / m.th)), e = abs(y) - m.dep;
        return min(max(d, e), 0) + sqrt(max(d, 0) ** 2 + max(e, 0) ** 2);
      }
      default: return sqrt(x * x + y * y + z * z) - m.r;
    }
  }
  function slope(m, p) {
    const e = 1e-3, [x, y, z] = p, a = dist(m, x + e, y - e, z - e), b = dist(m, x - e, y - e, z + e), c = dist(m, x - e, y + e, z - e), d = dist(m, x + e, y + e, z + e);
    return unit([a - b - c + d, -a - b + c + d, -a + b - c + d]);
  }

  // ---------- small vector kit; a frame is [xAxis, yAxis, zAxis] ----------
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const unit = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const out = (M, v) => [0, 1, 2].map((i) => M[0][i] * v[0] + M[1][i] * v[1] + M[2][i] * v[2]);   // local to world
  const into = (M, v) => [dot(M[0], v), dot(M[1], v), dot(M[2], v)];                                  // world to local
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // Build a frame around `y`. Things curl towards the sky, except that upright things curl back and hanging things curl forward.
  function frame(y, up, front, turn) {
    const u = dot(y, up), w = smooth(0.72, 0.97, abs(u));
    let z = add([up[0] * (1 - w), up[1] * (1 - w), up[2] * (1 - w)], front, u > 0 ? -w : w);
    z = add(z, y, -dot(z, y));
    if (hypot(...z) < 1e-4) z = add(front, y, -dot(front, y));
    z = unit(z); let x = cross(y, z);
    if (turn) { const a = (turn * PI) / 4, c = cos(a), s = sin(a); [x, z] = [add([x[0] * c, x[1] * c, x[2] * c], z, -s), add([z[0] * c, z[1] * c, z[2] * c], x, s)]; }
    return [x, y, z];
  }

  // `at` is a point in the parent's box, -1 to 1 on each axis. Slide it onto the parent's skin.
  function onSkin(m, at) {
    let p = [0, 1, 2].map((i) => m.c[i] + at[i] * m.h[i]);
    for (let k = 0; k < 14; k++) { const d = dist(m, ...p); if (abs(d) < 1e-4) break; p = add(p, slope(m, p), -d); }
    return p;
  }
  // From outside, travel towards a target inside the parent until the skin is reached.
  function strike(m, dir, target) {
    const reach = 2.2 * hypot(...m.h), d = unit(dir);
    let p = add(target, d, reach), t = 0;
    while (t < 2 * reach) { const s = dist(m, ...p); if (s < 1e-3) break; p = add(p, d, -max(s, 1e-3)); t += max(s, 1e-3); }
    const at = [0, 1, 2].map((i) => clamp((p[i] - m.c[i]) / m.h[i], -1, 1));
    if (abs(at[0]) < 0.02) at[0] = 0;
    return at;
  }

  // One copy of a part, in its parent's frame.
  function seat(pm, at, part, m, up, front) {
    const p = onSkin(pm, at), n = slope(pm, p);
    if (abs(at[0]) < 1e-6 && abs(n[0]) < 0.05) { n[0] = 0; p[0] = 0; }
    let y = part.aim ? unit(part.aim) : n;
    if (part.shape === "eye") y = unit(add(n, front, part.aim ? 0 : 1.1));
    else if (part.shape === "mouth") y = n;
    else if (part.carve) y = part.aim ? y : [-n[0], -n[1], -n[2]];
    else { const k = dot(y, n); if (k < 0.25) y = unit(add(add(y, n, -k), n, 0.26)); }     // never let a part burrow into its parent
    const M = frame(y, up, front, part.shape === "mouth" ? (part.turn === 4 ? 4 : 0) : part.turn);
    const base = add(p, n, part.carve && part.shape !== "mouth" ? 0.35 * min(m.h[0], m.h[1]) : -m.sink);
    return { M, o: add(base, y, m.by) };
  }

  // Walk the tree and list every copy of every part, in order.
  function flatten(model) {
    const all = [], byId = new Map();
    const root = { M: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], o: [0, 0, 0] };
    model.parts.forEach((part, index) => {
      const parent = byId.get(part.on), m = measure(part, parent && parent.m), mine = [];
      const make = (a, l) => mine.push({ M: l.M.map((v) => out(a.M, v)), o: add(out(a.M, l.o), a.o), m, part, index, parent: parent ? parent.index : -1, k: 0 });
      if (!parent) make(root, { M: frame(part.aim ? unit(part.aim) : [0, 1, 0], [0, 1, 0], [0, 0, -1], part.turn), o: [0, 0, 0] });
      else if (parent.list.length) {                                   // (none left if the copy limit was reached)
        const A = parent.list[0].M, up = into(A, [0, 1, 0]), front = into(A, [0, 0, 1]), seats = [], n = part.arrange === "ring" || part.arrange === "row" ? clamp(floor(24 / parent.list.length), 1, part.count) : 1;
        for (let i = 0; i < n; i++) {
          let at = part.at, aim = part.aim;
          if (i && n > 1) {
            // ring: round the parent's own axis. row: over the top, like plates on a spine.
            const q = part.arrange === "ring" ? (2 * PI * i) / n : ((i % 2 ? 1 : -1) * ceil(i / 2) * 2.6) / n, c = cos(q), s = sin(q);
            const spin = part.arrange === "ring" ? ([x, y, z]) => [c * x + s * z, y, c * z - s * x] : ([x, y, z]) => [x, c * y - s * z, s * y + c * z];
            at = spin(at); aim = aim && spin(aim);
          }
          seats.push(seat(parent.m, at, { ...part, aim }, m, up, front));
        }
        if (part.arrange === "pair") { const s = seats[0], f = ([x, y, z]) => [-x, y, z]; seats.push({ M: s.M.map(f), o: f(s.o) }); }
        for (const a of parent.list) for (const l of seats) if (all.length + mine.length < MAX_INSTANCES) make(a, l);
      }
      const k = MELT_K[part.melt] * min(m.R, parent ? parent.m.R : m.R);
      for (const it of mine) {
        it.k = part.shape === "mouth" ? m.r * 0.7 : part.carve ? max(k * 0.5, m.R * 0.2) : k; it.carve = part.carve || part.shape === "mouth"; it.eye = part.shape === "eye";
        it.mid = add(out(it.M, m.c), it.o); it.rad = hypot(...m.h);
        it.f = [...it.M[0], ...it.M[1], ...it.M[2], ...it.o];
      }
      byId.set(part.id, { list: mine, m, index }); all.push(...mine);
    });
    // Eyes never drown: if other parts have melted over one, it rises until it sits on the surface again.
    const solid = all.filter((i) => !i.eye);
    for (const it of all) if (it.eye) { const r = it.m.r; for (let i = 0, rise = 0; i < 6; i++) { const d = field(solid, ...it.o); if (d > -0.55 * r || rise > 3 * r) break; const go = -d - 0.3 * r; rise += go; it.o = add(it.o, it.M[1], go); } it.mid = it.o; it.f = [...it.M[0], ...it.M[1], ...it.M[2], ...it.o]; }
    return all;
  }

  const distTo = (it, x, y, z) => {
    const f = it.f, a = x - f[9], b = y - f[10], c = z - f[11];
    return dist(it.m, a * f[0] + b * f[1] + c * f[2], a * f[3] + b * f[4] + c * f[5], a * f[6] + b * f[7] + c * f[8]);
  };
  function field(list, x, y, z, n = list.length) {
    let d = 1e3;
    for (let i = 0; i < n; i++) {
      const it = list[i], k = it.k, s = it.mid, X = x - s[0], Y = y - s[1], Z = z - s[2], far = sqrt(X * X + Y * Y + Z * Z) - it.rad;
      if (it.carve) {
        if (-far < d - k) continue;                                  // too far away to bite
        const e = -distTo(it, x, y, z), h = max(k - abs(d - e), 0) / k; d = max(d, e) + h * h * k * 0.25;
      } else {
        if (far > d + k) continue;
        const e = distTo(it, x, y, z), h = max(k - abs(d - e), 0) / k; d = min(d, e) - h * h * k * 0.25;
      }
    }
    return d;
  }
  // As field(), but also: which part owns this spot, which one it is melting into, and the mix of tones.
  function owner(list, x, y, z, band, w) {
    let d = 1e3, own = -1, near = -1;
    for (let n = 0; n < list.length; n++) {
      const it = list[n], e = it.carve ? -distTo(it, x, y, z) : distTo(it, x, y, z), gap = it.carve ? e - d : d - e;   // positive: the new part wins
      let steep = 1;                                                 // where two parts meet at a shallow angle the gap opens slowly; allow for it, so every seam is equally sharp
      if (own >= 0 && abs(gap) < band * 1.5) { const at = (X, Y, Z) => { const a = field(list, X, Y, Z, n), c = distTo(it, X, Y, Z); return it.carve ? -c - a : a - c; }; steep = clamp(hypot(at(x + band, y, z) - gap, at(x, y + band, z) - gap, at(x, y, z + band) - gap) / band, 0.12, 1); }
      const t = own < 0 ? 1 : clamp(0.5 + (0.5 * gap) / (band * steep), 0, 1), k = it.k, h = max(k - abs(gap), 0) / k;
      for (let i = 0; i < 5; i++) w[i] *= 1 - t;
      w[it.part.tone] += t;
      if (abs(gap) < k * 0.5 && own >= 0) near = gap > 0 ? own : it.index;
      if (gap > 0) own = it.index;
      d = it.carve ? max(d, e) + h * h * k * 0.25 : min(d, e) - h * h * k * 0.25;
    }
    return [own, near];
  }

  // ---------- field to mesh (surface nets, skipping blocks the surface never enters) ----------
  function build(model, opts = {}) {
    const res = opts.res || 48, all = flatten(model), solid = all.filter((i) => !i.eye), eyes = all.filter((i) => i.eye);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let fat = 0;
    for (const it of solid) {
      fat = max(fat, it.k); if (it.carve) continue;
      for (let i = 0; i < 3; i++) { const e = abs(it.M[0][i]) * it.m.h[0] + abs(it.M[1][i]) * it.m.h[1] + abs(it.M[2][i]) * it.m.h[2]; lo[i] = min(lo[i], it.mid[i] - e); hi[i] = max(hi[i], it.mid[i] + e); }
    }
    const cell = max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / res, B = res < 70 ? 4 : 8, sharp = solid.forEach((it) => { it.k = max(it.k, cell * 1.9); }), pad = cell * 2 + fat * 0.25;
    const nb = [0, 1, 2].map((i) => ceil((hi[i] - lo[i] + 2 * pad) / cell / B)), n = nb.map((b) => b * B), sx = n[0], sxy = n[0] * n[1];
    const org = lo.map((v) => v - pad), F = new Float32Array(n[0] * n[1] * n[2]).fill(1e3), slot = new Int32Array(F.length).fill(-1);
    const live = [], rb = (cell * B * sqrt(3)) / 2;
    for (let bz = 0; bz < nb[2]; bz++) for (let by = 0; by < nb[1]; by++) for (let bx = 0; bx < nb[0]; bx++) {
      const cx = org[0] + (bx * B + B / 2) * cell, cy = org[1] + (by * B + B / 2) * cell, cz = org[2] + (bz * B + B / 2) * cell;
      const d = field(solid, cx, cy, cz), on = abs(d) < rb * 1.7;
      const list = on ? solid.filter((it) => hypot(cx - it.mid[0], cy - it.mid[1], cz - it.mid[2]) - it.rad < rb + it.k + cell) : null;
      if (on) live.push([bx, by, bz, list]);
      for (let z = 0; z < B; z++) for (let y = 0; y < B; y++) { let i = (bz * B + z) * sxy + (by * B + y) * sx + bx * B; for (let x = 0; x < B; x++, i++) F[i] = on ? field(list, org[0] + (bx * B + x) * cell, org[1] + (by * B + y) * cell, org[2] + (bz * B + z) * cell) : d; }
    }
    let P = [], lists = [];
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float64Array(8);
    for (const [bx, by, bz, list] of live)
      for (let z = bz * B; z < min(bz * B + B, n[2] - 1); z++) for (let y = by * B; y < min(by * B + B, n[1] - 1); y++) for (let x = bx * B; x < min(bx * B + B, n[0] - 1); x++) {
        const i = z * sxy + y * sx + x; let neg = 0;
        for (let c = 0; c < 8; c++) { v[c] = F[i + (c & 1) + (c & 2 ? sx : 0) + (c & 4 ? sxy : 0)]; if (v[c] < 0) neg++; }
        if (!neg || neg === 8) continue;
        let X = 0, Y = 0, Z = 0, k = 0;
        for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); X += (a & 1) + t * ((b & 1) - (a & 1)); Y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); Z += (a >> 2) + t * ((b >> 2) - (a >> 2)); k++; }
        slot[i] = P.length / 3; P.push(org[0] + (x + X / k) * cell, org[1] + (y + Y / k) * cell, org[2] + (z + Z / k) * cell); lists.push(list);
      }
    let T = [];
    for (const [bx, by, bz] of live)
      for (let z = bz * B; z < bz * B + B; z++) for (let y = by * B; y < by * B + B; y++) for (let x = bx * B; x < bx * B + B; x++) {
        const i = z * sxy + y * sx + x; if (slot[i] < 0) continue;
        const s = F[i] < 0, quad = (a, b, c) => { const p = slot[i], q = slot[i - a], r = slot[i - a - b], t = slot[i - b]; if (q < 0 || r < 0 || t < 0) return; (s ? c : !c) ? T.push(p, q, r, p, r, t) : T.push(p, r, q, p, t, r); };
        if (y && z && s !== F[i + 1] < 0) quad(sx, sxy, true);
        if (x && z && s !== F[i + sx] < 0) quad(sxy, 1, true);
        if (x && y && s !== F[i + sxy] < 0) quad(1, sx, true);
      }
    // Carving can cut bits loose. Whatever is no longer attached falls away.
    let count = P.length / 3; const up = Int32Array.from({ length: count }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < T.length; i += 3) { const a = find(T[i]); up[find(T[i + 1])] = a; up[find(T[i + 2])] = a; }
    const heap = new Map(); for (let i = 0; i < count; i++) { const r = find(i); heap.set(r, (heap.get(r) || 0) + 1); }
    const most = max(0, ...heap.values()), pieces = [...heap.values()].filter((c) => c > most * 0.04).length, keep = new Set([...heap].filter(([, c]) => c === most).slice(0, 1).map(([r]) => r));
    if (keep.size < heap.size) {
      const to = new Int32Array(count).fill(-1), P2 = [], L2 = [];
      for (let i = 0; i < count; i++) if (keep.has(find(i))) { to[i] = L2.length; P2.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); L2.push(lists[i]); }
      T = T.filter((_, i) => to[T[i - (i % 3)]] >= 0).map((i) => to[i]); P = P2; lists = L2; count = L2.length;
    }
    // Pull vertices exactly onto the surface, then bake normals, tones, creases and shadow into them.
    const pos = Float32Array.from(P), nor = new Float32Array(count * 3), tone = new Uint8Array(count * 4), bake = new Uint8Array(count * 4), e = cell * 0.3;
    const owned = new Array(model.parts.length).fill(0), touch = new Map(), w = [0, 0, 0, 0, 0], g = [0, 0, 0, 0];
    const probe = (l, x, y, z) => { const a = field(l, x + e, y - e, z - e), b = field(l, x - e, y - e, z + e), c = field(l, x - e, y + e, z - e), d = field(l, x + e, y + e, z + e); const X = a - b - c + d, Y = -a - b + c + d, Z = -a + b - c + d, k = hypot(X, Y, Z) || 1; g[0] = X / k; g[1] = Y / k; g[2] = Z / k; };
    let floorY = 1e9, topY = -1e9; const box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]];
    for (let i = 0; i < count; i++) {
      const j = i * 3, l = lists[i]; let x = pos[j], y = pos[j + 1], z = pos[j + 2];
      probe(l, x, y, z); const d = clamp(field(l, x, y, z), -cell, cell); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; probe(l, x, y, z);
      pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; nor[j] = g[0]; nor[j + 1] = g[1]; nor[j + 2] = g[2];
      for (let a = 0; a < 3; a++) { box[0][a] = min(box[0][a], pos[j + a]); box[1][a] = max(box[1][a], pos[j + a]); }
      w.fill(0); const [own, near] = owner(l, x, y, z, cell * 1.3, w); owned[own]++;
      if (near >= 0 && near !== own) { const key = min(own, near) * 1000 + max(own, near); touch.set(key, (touch.get(key) || 0) + 1); }
      for (let a = 0; a < 4; a++) tone[i * 4 + a] = round(255 * w[a]);
      bake[i * 4 + 2] = own;
    }
    floorY = box[0][1]; topY = box[1][1];
    const L = unit(opts.light || MOODS.noon.dir), S = 0.35 * hypot(...box[1].map((v, i) => v - box[0][i]));
    const steps = res < 70 ? 11 : 26;
    const crease = (x, y, z, nx, ny, nz) => { let o = 0; for (const [h, k] of [[0.05, 1.6], [0.13, 1.1], [0.3, 0.7], [0.6, 0.35]]) { const t = h * S, d = min(field(solid, x + nx * t, y + ny * t, z + nz * t), y + ny * t - floorY + 0.4 * t); o += (max(0, t - d) / t) * k * 0.34; } return clamp(1 - o, 0, 1); };
    const shade = (x, y, z) => { let r = 1, t = 0.05 * S; for (let i = 0; i < steps; i++) { const Y = y + L[1] * t; if (Y > topY + 0.1) break; const d = field(solid, x + L[0] * t, Y, z + L[2] * t); r = min(r, 0.5 + (4.5 * d) / t); if (r <= 0) return 0; t += clamp(d * 0.8, (0.8 * S) / steps, (4.2 * S) / steps); } r = clamp(r, 0, 1); return r * r * (3 - 2 * r); };
    for (let i = 0; i < count; i++) {
      const j = i * 3, x = pos[j], y = pos[j + 1], z = pos[j + 2], a = nor[j], b = nor[j + 1], c = nor[j + 2], q = 0.04 * S;
      bake[i * 4] = 40 + 215 * crease(x, y, z, a, b, c);   // creases are dark, never black
      bake[i * 4 + 1] = a * L[0] + b * L[1] + c * L[2] > -0.3 ? 255 * shade(x + a * q, y + b * q, z + c * q) : 0;
    }
    const G = opts.floor || 40, half = 2.6 * S + 0.4, mid = [(box[0][0] + box[1][0]) / 2, (box[0][2] + box[1][2]) / 2], floorMap = new Uint8Array(G * G * 2);
    for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) { const x = mid[0] + ((c + 0.5) / G * 2 - 1) * half, z = mid[1] + ((r + 0.5) / G * 2 - 1) * half, i = (r * G + c) * 2; floorMap[i] = 255 * crease(x, floorY + 0.001, z, 0, 1, 0); floorMap[i + 1] = 255 * shade(x, floorY + 0.01, z); }
    for (let pass = 0; pass < 3; pass++) { const a = floorMap.slice(); for (let r = 1; r < G - 1; r++) for (let c = 1; c < G - 1; c++) { const i = (r * G + c) * 2 + 1, q = G * 2; floorMap[i] = (4 * a[i] + 2 * (a[i - 2] + a[i + 2] + a[i - q] + a[i + q]) + a[i - q - 2] + a[i - q + 2] + a[i + q - 2] + a[i + q + 2]) / 16; } }
    return {
      pos, nor, tone, bake, tri: Uint32Array.from(T), box, floorY, floorMap, floorN: G, floorMid: mid, floorHalf: half, owned, pieces,
      touch: [...touch].filter(([, c]) => c > 10).map(([k]) => [floor(k / 1000), k % 1000]),
      eyes: eyes.map((i) => ({ o: i.o, M: i.M, r: i.m.r, look: i.part.look, tone: i.part.tone, index: i.index, lid: model.parts[i.parent] ? model.parts[i.parent].tone : 0, depth: field(solid, ...i.o) })),
    };
  }

  // Follow a ray to the model. Returns the part it hits, which copy, and where on that copy.
  function pick(list, from, dir, skip) {
    const solid = list.filter((i) => !i.eye && !(skip && skip.has(i.index))), eyes = list.filter((i) => i.eye && !(skip && skip.has(i.index)));
    let t = 0, hit = null;
    for (let i = 0; i < 160 && t < 60; i++) { const p = add(from, dir, t), d = field(solid, ...p); if (d < 0.004) { hit = p; break; } t += d * 0.9; }
    let best = null;
    for (const it of eyes) { const a = add(from, it.o, -1), b = dot(a, dir), c = dot(a, a) - it.m.r ** 2, q = b * b - c; if (q > 0 && -b - sqrt(q) > 0 && (!hit || -b - sqrt(q) < t)) { t = -b - sqrt(q); hit = add(from, dir, t); best = it; } }
    if (!hit) return null;
    if (!best) { let low = 1e9; for (const it of solid) { const d = abs(distTo(it, ...hit)) + (it.carve ? 0.004 : 0); if (d < low) { low = d; best = it; } } }
    const q = into(best.M, add(hit, best.o, -1)), at = [0, 1, 2].map((i) => clamp((q[i] - best.m.c[i]) / best.m.h[i], -1, 1));
    return { it: best, index: best.index, at, p: hit, t };
  }

  // ---------- keeping models honest ----------
  const int = (v, a, b, d) => (Number.isFinite(+v) ? clamp(round(+v), a, b) : d);
  const vec = (v) => (Array.isArray(v) && v.length === 3 && v.every((n) => Number.isFinite(+n)) ? v.map((n) => round(clamp(+n, -1, 1) * 1000) / 1000) : null);
  const cleanName = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 20);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  function clean(m) {
    const seen = new Map(), names = new Set(), parts = [];
    for (const p of Array.isArray(m && m.parts) ? m.parts.slice(0, MAX_PARTS) : []) {
      if (!p || !has(SHAPES, p.shape)) continue;
      const first = !parts.length, host = parts.find((h) => h.id === seen.get(p.on)), special = p.shape === "eye" || p.shape === "mouth";
      if (first ? special : !seen.has(p.on)) continue;
      let name = cleanName(p.name) || p.shape, base = name; for (let i = 2; names.has(name); i++) name = base + "-" + i; names.add(name);
      const S = SHAPES[p.shape], id = seen.size + 1;
      const q = { id, name, shape: p.shape, on: first ? 0 : seen.get(p.on), at: first ? [0, 0, 0] : vec(p.at) || [0, 1, 0], aim: vec(p.aim), size: fit(int(p.size, 1, 9, 5), host, p.carve), stretch: int(p.stretch, 1, 7, 4), curl: int(p.curl, 0, 5, 0), turn: int(p.turn, 0, 7, 0),
        tone: int(p.tone, 0, 4, S.tone), melt: int(p.melt, 0, 2, 1), arrange: ARRANGE.includes(p.arrange) && !first ? p.arrange : "one", count: int(p.count, 2, MAX_COPIES, 6), carve: !!p.carve && !first && !special, look: int(p.look, 0, 2, 0) };
      if (q.aim && hypot(...q.aim) < 1e-3) q.aim = null;
      seen.set(p.id, id); parts.push(q);
    }
    if (!parts.length) parts.push({ id: 1, name: "body", shape: "ball", on: 0, at: [0, 0, 0], aim: null, size: 7, stretch: 4, curl: 0, turn: 0, tone: 0, melt: 1, arrange: "one", count: 6, carve: false, look: 0 });
    return { palette: m && (has(PALETTES, m.palette) || HEX.test(m.palette)) ? m.palette : "tidepool", mood: has(MOODS, m && m.mood) ? m.mood : "noon", finish: FINISHES.includes(m && m.finish) ? m.finish : "clay", parts };
  }
  const fit = (size, host, carve) => (host ? clamp(size, max(1, host.size - 5), min(9, host.size + (carve ? 0 : 1))) : max(4, size));  // in proportion to its parent
  const fresh = (look = {}) => clean({ ...look, parts: [] });
  // Nothing should share a parent's parts with its own children, so removing or moving works on whole branches.
  function branch(model, id) { const s = new Set([id]); for (const p of model.parts) if (s.has(p.on)) s.add(p.id); return s; }
  // Put children after their parents again (after a part has been moved to a new parent).
  function reorder(parts) { const done = new Set([0]), outp = []; let rest = [...parts]; while (rest.length) { const i = rest.findIndex((p) => done.has(p.on)); if (i < 0) break; done.add(rest[i].id); outp.push(rest.splice(i, 1)[0]); } return outp; }

  // ---------- the command language ----------
  const WAYS = { top: [0, 1, 0], up: [0, 1, 0], bottom: [0, -1, 0], down: [0, -1, 0], front: [0, 0, 1], back: [0, 0, -1], right: [1, 0, 0], left: [-1, 0, 0], side: [1, 0, 0], out: [1, 0, 0] };
  const SPOTS = { tip: 0.98, middle: 0.5, base: 0.12 };
  const HELP = `One command per line. Words after the shape can come in any order.

add <shape> [on <part>] [at <where>] [options]   shapes: ${Object.keys(SHAPES).join(" ")}
set <part> [options]                             change a part
move <part> [on <part>] at <where>               slide it somewhere else, or onto another part
remove <part>                                    removes everything attached to it as well
start [shape] [options]                          throw it all away and begin with one shape
palette ${Object.keys(PALETTES).join(" | ")}, or any colour such as #ff5a36
mood ${Object.keys(MOODS).join(" | ")}
finish ${FINISHES.join(" | ")}

where: any mix of top bottom front back left right side, or tip middle base of the parent.
       Repeat a word to lean that way: "front front top" is mostly front, slightly up.
options:
  name <word>    what you will call it        size 1-9       steps, each 1.3x the last
  stretch 1-7    4 is neutral                 curl 0-5       limb, horn, fin, mouth
  lean <ways>    tilt it, e.g. lean back up   lean none      straight out again
  turn 0-7       eighths of a turn            tone ${TONES.join(" | ")}
  melt ${MELTS.join(" | ")}                   look ${LOOKS.join(" | ")} (eyes)
  one | pair | ring <n> | row <n>             pair mirrors left and right, ring goes round, row runs along the spine
  carve | solid                               carve cuts the shape out of everything added before it
Anything placed off the centre line is paired unless you say "one".`;

  function run(model, text) {
    let m = JSON.parse(JSON.stringify(model)), last = null;
    const lines = String(text).split(/\n|;/);
    for (let n = 0; n < lines.length; n++) {
      const words = lines[n].replace(/(?<!palette\s+)#.*/i, "").trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
      if (!words.length) continue;
      try { last = step(words) || last; } catch (err) { return { ok: false, error: `Line ${n + 1}, "${lines[n].trim()}": ${err.message} Nothing was changed.`, model }; }
    }
    return { ok: true, model: clean({ ...m, parts: reorder(m.parts) }), last };

    function oneOf(v, list, what) { if (!list.includes(v)) throw Error(`${v ? `"${v}" is not a ${what}.` : `Which ${what}?`} Choose from: ${list.join(", ")}.`); return v; }
    function part(name) { const p = m.parts.find((p) => p.name === name); if (!p) throw Error(`There is no part called "${name || ""}". Parts: ${m.parts.map((p) => p.name).join(", ")}.`); return p; }
    function step([verb, ...w]) {
      if (verb === "palette") { m.palette = HEX.test(w[0]) ? w[0] : oneOf(w[0], Object.keys(PALETTES), "palette"); return; }
      if (verb === "mood") { m.mood = oneOf(w[0], Object.keys(MOODS), "mood"); return; }
      if (verb === "finish") { m.finish = oneOf(w[0], FINISHES, "finish"); return; }
      if (verb === "start") {
        const s = w.length && has(SHAPES, w[0]) ? w.shift() : "ball"; if (s === "eye" || s === "mouth") throw Error("Start with something solid.");
        m = { ...m, parts: [] }; const p = blank(s, "body"); p.size = 7; p.tone = 0; m.parts = [p]; options(p, w); return p.name;
      }
      if (verb === "remove") { const p = part(w[0]); if (!p.on) throw Error('That is the first part. Use "start" to begin again.'); const gone = branch(m, p.id); m.parts = m.parts.filter((q) => !gone.has(q.id)); return; }
      if (verb === "set" || verb === "move") { const p = part(w.shift()); options(p, w); return p.name; }
      if (verb === "add") {
        const shape = oneOf(w.shift(), Object.keys(SHAPES), "shape");
        if (m.parts.length >= MAX_PARTS) throw Error(`A model can have ${MAX_PARTS} parts.`);
        const p = blank(shape), on = w.indexOf("on"), host = on >= 0 ? part(w[on + 1]) : m.parts[0];
        p.on = host.id; p.size = clamp(host.size + SHAPES[shape].step, 1, 9); m.parts.push(p);
        if (!w.includes("at")) w.push("at", ...(shape === "eye" ? ["front", "front", "top", "side"] : shape === "mouth" ? ["front"] : ["top"]));
        options(p, w, true); return p.name;
      }
      throw Error(`"${verb}" is not a command. Commands: add, set, move, remove, start, palette, mood, finish.`);
    }
    function blank(shape, name) {
      let nm = name || shape; for (let i = 2; m.parts.some((p) => p.name === nm); i++) nm = `${name || shape}-${i}`;
      return { id: max(0, ...m.parts.map((p) => p.id)) + 1, name: nm, shape, on: 0, at: [0, 1, 0], aim: null, size: 5, stretch: 4, curl: shape === "mouth" ? 3 : 0, turn: 0, tone: SHAPES[shape].tone, melt: 1, arrange: "one", count: 6, carve: false, look: 0 };
    }
    function options(p, w, isNew) {
      let where = null, lean = null, arranged = false;
      const num = (key, a, b) => { const v = w.shift(); if (!/^[+-]?\d+$/.test(v || "")) throw Error(`${key} needs a whole number from ${a} to ${b}.`); return /^[+-]/.test(v) ? clamp(p[key] + +v, a, b) : clamp(+v, a, b); };
      const ways = (ok) => { const got = []; while (w.length && (has(WAYS, w[0]) || (ok && has(SPOTS, w[0])))) got.push(w.shift()); return got; };
      while (w.length) {
        const k = w.shift();
        if (k === "on") { const h = part(w.shift()); if (h.shape === "eye" || h.shape === "mouth") throw Error(`Nothing can be attached to an ${h.shape}.`.replace("an mouth", "a mouth")); if (branch(m, p.id).has(h.id)) throw Error("A part can't be attached to itself or to its own children."); if (!p.on && !isNew) throw Error("The first part has nothing to sit on."); p.on = h.id; }
        else if (k === "at") { where = ways(true); if (!where.length) throw Error(`Say where, using: ${Object.keys(WAYS).concat(Object.keys(SPOTS)).join(", ")}.`); }
        else if (k === "lean") { if (w[0] === "none") { w.shift(); p.aim = null; } else { lean = ways(false); if (!lean.length) throw Error("lean needs a direction, such as: lean back."); } }
        else if (k === "name") { const v = cleanName(w.shift()); if (!v) throw Error("name needs a word."); if (m.parts.some((q) => q !== p && q.name === v)) throw Error(`There is already a part called "${v}".`); p.name = v; }
        else if (k === "size") p.size = num(k, 1, 9); else if (k === "stretch") p.stretch = num(k, 1, 7); else if (k === "curl") p.curl = num(k, 0, 5); else if (k === "turn") p.turn = num(k, 0, 7);
        else if (k === "tone") p.tone = TONES.indexOf(oneOf(w.shift(), TONES, "tone")); else if (k === "melt") p.melt = MELTS.indexOf(oneOf(w.shift(), MELTS, "melt")); else if (k === "look") p.look = LOOKS.indexOf(oneOf(w.shift(), LOOKS, "look"));
        else if (ARRANGE.includes(k)) { p.arrange = k; arranged = true; if (/^\d+$/.test(w[0] || "")) p.count = clamp(+w.shift(), 2, MAX_COPIES); }
        else if (k === "carve") p.carve = true; else if (k === "solid") p.carve = false;
        else throw Error(`I don't know the word "${k}". Type "help" for the full list.`);
      }
      if ((where || lean) && (p.on || lean)) {
        const host = flatten({ parts: reorder(m.parts) }).find((i) => i.part.id === p.on);
        const M = host ? host.M : [[1, 0, 0], [0, 1, 0], [0, 0, 1]], sum = (l) => l.filter((x) => has(WAYS, x)).reduce((a, x) => add(a, WAYS[x]), [0, 0, 0]);
        if (where && host) {
          const spot = where.find((x) => has(SPOTS, x)), dir = sum(where), pm = host.m; let target = [...pm.c], d = into(M, dir), flat = hypot(...dir) < 1e-6;
          if (spot && pm.t === 1) { const a = arcAt(pm, SPOTS[spot]); target = a.p; if (flat) d = spot === "middle" ? into(M, [0, 1, 0]) : a.d.map((v) => (spot === "base" ? -v : v)); }
          else if (spot) { const s = spot === "tip" ? 1 : spot === "base" ? -1 : 0; if (flat) d = s ? [0, s, 0] : into(M, [0, 1, 0]); else d = add(d, [0, 1, 0], s); }
          else if (flat) throw Error("Those directions cancel out.");
          p.at = strike(pm, d, target);
          if (!arranged && isNew) p.arrange = abs(p.at[0]) > 0.04 && host.M && abs(host.mid[0]) < 0.05 ? "pair" : "one";
        }
        if (lean) { const l = into(M, sum(lean)); if (host) { const q = onSkin(host.m, p.at), nn = slope(host.m, q); p.aim = unit(add(nn, l, 0.9)); } else p.aim = unit(add([0, 1, 0], sum(lean), 0.9)); }
      }
    }
  }

  // What an agent cannot see for itself, in words.
  function report(model) {
    const b = build(model, { res: 44, floor: 4 }), notes = [], P = model.parts, name = (i) => P[i].name;
    P.forEach((p, i) => { if (p.shape !== "eye" && !b.owned[i]) notes.push(p.carve || p.shape === "mouth" ? `${p.name} doesn't cut anything. Make it bigger or move it.` : `${p.name} is completely hidden inside other parts. Make it bigger or move it.`); });
    const sunk = new Set(b.eyes.filter((e) => e.depth < -e.r * 0.95).map((e) => e.index)); sunk.forEach((i) => notes.push(`${name(i)} is hidden inside other parts.`));
    for (const [i, j] of b.touch) if (P[i].on !== P[j].id && P[j].on !== P[i].id && P[i].on !== P[j].on) notes.push(`${name(i)} is melting into ${name(j)}.`);
    if (b.pieces > 1) notes.push(`Carving cut ${b.pieces - 1 === 1 ? "a piece" : b.pieces - 1 + " pieces"} loose, so it fell away. Carve less, or add the part after the carving.`);
    if (flatten(model).length >= MAX_INSTANCES) notes.push("Too many copies: some are not shown.");
    const s = b.box[1].map((v, i) => round((v - b.box[0][i]) * 10) / 10), word = new Map(P.map((p) => [p.id, p.name]));
    return { size: { wide: s[0], tall: s[1], deep: s[2] }, look: `${model.palette}, ${model.mood}, ${model.finish}`,
      parts: P.map((p) => `${p.name}: ${p.carve ? "carved " : ""}${p.shape}${p.on ? ` on ${word.get(p.on)}` : ""}, size ${p.size}, ${TONES[p.tone]}${p.arrange === "one" ? "" : p.arrange === "pair" ? ", pair" : `, ${p.arrange} of ${p.count}`}`), notes };
  }

  // ---------- random models ----------
  function dice(seed) { let a = seed | 0; const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.of = (l) => l[floor(r() * l.length)]; r.int = (a, b) => a + floor(r() * (b - a + 1)); r.odds = (p) => r() < p; return r; }
  // A careless user: every setting picked blind. This is what the "never ugly" rules are tested against.
  function monkey(seed) {
    const r = dice(seed), kinds = Object.keys(SHAPES), solid = kinds.slice(0, 7), parts = [], n = r.int(3, 14);
    for (let i = 0; i < n; i++) {
      const hosts = parts.filter((p) => p.shape !== "eye" && p.shape !== "mouth"), v = () => r() * 2 - 1, host = i ? r.of(hosts) : null, shape = i ? r.of(kinds) : r.of(solid);
      parts.push({ id: i + 1, shape, on: host ? host.id : 0, at: [v(), v(), v()], aim: r.odds(0.4) ? [v(), v(), v()] : null, size: host ? clamp(host.size + SHAPES[shape].step + r.int(-2, 2), 1, 9) : r.int(5, 8), stretch: r.int(1, 7), curl: r.int(0, 5), turn: r.int(0, 7), tone: r.int(0, 4), melt: r.int(0, 2), arrange: r.of(ARRANGE), count: r.int(2, 9), carve: r.odds(0.12), look: r.int(0, 2) });
    }
    return clean({ palette: r.of(Object.keys(PALETTES)), mood: r.of(Object.keys(MOODS)), finish: r.of(FINISHES), parts });
  }
  // The "Surprise me" button: still random, but it starts from something with a face.
  function critter(seed) {
    const r = dice(seed), L = [], tall = r.int(3, 6), split = r.odds(0.55), face = split ? "head" : "body", s = r.int(6, 7);
    L.push(`palette ${r.of(Object.keys(PALETTES))}`, `finish ${r.of(FINISHES)}`, `mood ${r.of(["noon", "noon", "studio", "dusk", "fog", "night"])}`);
    L.push(`start ${r.of(["ball", "ball", "ball", "block", "dome"])} size ${s} stretch ${tall} melt gooey`);
    if (split) L.push(`add ball name head at ${r.of(["top", "top top front", "top front"])} size ${s - r.int(0, 2)} stretch ${r.int(3, 5)} melt gooey`);
    if (r.odds(0.2)) L.push(`add eye on ${face} at front front top size ${s - 1} look ${r.of(LOOKS)} one`); else L.push(`add eye on ${face} at front front ${r.of(["top side", "side", "top top side", "side top front"])} size ${s - r.int(2, 4)} look ${r.of(LOOKS)}`);
    L.push(`add mouth on ${face} at front front front ${r.of(["bottom", "bottom front"])} size ${s - r.int(0, 2)} curl ${r.int(1, 5)} stretch ${r.int(3, 5)}`);
    const legs = r.int(0, 3);
    if (legs === 0) L.push(`add limb name leg at bottom ${r.of(["side", "side bottom"])} size ${s - 1} stretch ${r.int(2, 5)}`, `add ball name foot on leg at tip size ${s - 2} stretch 3 tone second`);
    if (legs === 1) L.push(`add limb name leg at bottom side front size ${s - 1} stretch ${r.int(2, 4)} ring 4`);
    if (legs === 2) L.push(`add limb name tentacle at bottom side size ${s - 1} stretch ${r.int(5, 7)} curl ${r.int(2, 4)} turn 4 ring ${r.int(5, 8)}`);
    if (r.odds(0.7)) L.push(r.odds(0.6) ? `add limb name arm at side ${r.of(["top", "front", "side"])} size ${s - r.int(1, 2)} stretch ${r.int(4, 6)} curl ${r.int(0, 3)} ${r.odds(0.5) ? "lean down" : "lean up"}` : `add fin name wing at side back top size ${s} stretch ${r.int(4, 6)} curl ${r.int(1, 3)}`);
    const hat = r.int(0, 5);
    if (hat < 2) L.push(`add horn on ${face} at top top side size ${s - r.int(1, 2)} stretch ${r.int(3, 6)} curl ${r.int(0, 4)} ${r.of(["", "lean out", "lean back"])}`);
    if (hat === 2) L.push(`add dome name hat on ${face} at top size ${s - 1} stretch ${r.int(3, 6)}`, "add ball name bobble on hat at top size 3 tone accent");
    if (hat === 3) L.push(`add limb name stalk on ${face} at top top side size 4 stretch 6 curl 1`, "add ball name bulb on stalk at tip size 4 tone accent");
    if (hat === 4) L.push(`add fin name ear on ${face} at top side size ${s - 1} stretch ${r.int(4, 6)} turn 2 tone second`);
    if (r.odds(0.5)) L.push(`add ${r.of(["fin", "horn"])} name plate at top back size ${s - 2} row ${r.int(4, 8)} tone accent`);
    if (r.odds(0.5)) L.push(`add horn name tail at back ${r.of(["", "bottom"])} size ${s - 1} stretch ${r.int(4, 7)} curl ${r.int(1, 5)} tone main`);
    return run(fresh(), L.join("\n")).model;
  }

  // ---------- files ----------
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const rgb = (hex) => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const bright = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  // A dark bead on a dark face can't be seen, so it opens into a white eye with a pupil.
  const eyeLook = (e, T) => { const a = bright(T[e.tone]) + 0.05, b = bright(T[e.lid]) + 0.05; return e.look || (max(a, b) / min(a, b) < 2.4 ? 1 : 0); };
  // A smile needs to show: dark on a light face, light on a dark one.
  const readable = (model) => { const T = palette(model.palette).tones.map(rgb), l = (i) => bright(T[i]) + 0.05; return { ...model, parts: model.parts.map((p) => { const h = p.shape === "mouth" && model.parts.find((q) => q.id === p.on); return h ? { ...p, tone: max(l(h.tone), l(4)) / min(l(h.tone), l(4)) < 2.3 ? 3 : 4 } : p; }) }; };
  function solidMesh(model, res = 150) { // model and eyes as one coloured mesh
    const b = build(model, { res, floor: 2 }), T = palette(model.palette).tones.map(rgb), pos = [...b.pos], nor = [...b.nor], tri = [...b.tri], col = [];
    for (let i = 0; i < b.pos.length / 3; i++) { const w = [0, 1, 2, 3].map((k) => b.tone[i * 4 + k] / 255); w.push(max(0, 1 - w[0] - w[1] - w[2] - w[3])); for (let c = 0; c < 3; c++) col.push(clamp(w.reduce((s, v, k) => s + v * T[k][c], 0), 0, 1)); }
    for (const e of b.eyes) {
      const look = eyeLook(e, T);
      const s = pos.length / 3, A = 28, C = 40;
      for (let i = 0; i <= A; i++) for (let j = 0; j <= C; j++) { const u = (PI * i) / A, v = (2 * PI * j) / C, q = [sin(u) * cos(v), cos(u), sin(u) * sin(v)], n = out(e.M, q); pos.push(...add(e.o, n, e.r)); nor.push(...n); col.push(...(look === 0 ? T[e.tone] : look === 2 && q[2] > 0.1 ? T[e.lid] : u < 0.72 ? T[4] : [0.9, 0.9, 0.88])); }
      for (let i = 0; i < A; i++) for (let j = 0; j < C; j++) { const a = s + i * (C + 1) + j, d = a + C + 1; tri.push(a, a + 1, d, a + 1, d + 1, d); }
    }
    return { pos, nor, col, tri, box: b.box };
  }
  function glb(model) {
    const m = solidMesh(model), n = m.pos.length / 3, bufs = [Float32Array.from(m.pos), Float32Array.from(m.nor), Float32Array.from(m.col), Uint32Array.from(m.tri)];
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < bufs[0].length; i++) { lo[i % 3] = min(lo[i % 3], bufs[0][i]); hi[i % 3] = max(hi[i % 3], bufs[0][i]); }
    let off = 0; const views = bufs.map((b, i) => { const v = { buffer: 0, byteOffset: off, byteLength: b.byteLength, target: i === 3 ? 34963 : 34962 }; off += b.byteLength; return v; });
    const rough = { clay: 0.85, glaze: 0.15, felt: 1, pearl: 0.3 }[model.finish];
    const json = { asset: { version: "2.0", generator: "Dollop" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: model.parts[0].name }], meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }],
      materials: [{ pbrMetallicRoughness: { metallicFactor: model.finish === "pearl" ? 0.4 : 0, roughnessFactor: rough } }], buffers: [{ byteLength: off }], bufferViews: views,
      accessors: [{ bufferView: 0, componentType: 5126, count: n, type: "VEC3", min: lo, max: hi }, { bufferView: 1, componentType: 5126, count: n, type: "VEC3" }, { bufferView: 2, componentType: 5126, count: n, type: "VEC3" }, { bufferView: 3, componentType: 5125, count: m.tri.length, type: "SCALAR" }] };
    let text = JSON.stringify(json); while (text.length % 4) text += " ";
    const file = new Uint8Array(28 + text.length + off), dv = new DataView(file.buffer);
    [0x46546c67, 2, file.length, text.length, 0x4e4f534a].forEach((v, i) => dv.setUint32(i * 4, v, true)); file.set(new TextEncoder().encode(text), 20);
    dv.setUint32(20 + text.length, off, true); dv.setUint32(24 + text.length, 0x004e4942, true); let at = 28 + text.length; for (const b of bufs) { file.set(new Uint8Array(b.buffer), at); at += b.byteLength; }
    return file;
  }
  function stl(model, tall = 80) { // millimetres, standing on the print bed
    const m = solidMesh(model), k = tall / (m.box[1][1] - m.box[0][1]), n = m.tri.length / 3, file = new Uint8Array(84 + n * 50), dv = new DataView(file.buffer); dv.setUint32(80, n, true);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const v = m.tri[i * 3 + c] * 3, at = 84 + i * 50 + 12 + c * 12; dv.setFloat32(at, m.pos[v] * k, true); dv.setFloat32(at + 4, -m.pos[v + 2] * k, true); dv.setFloat32(at + 8, (m.pos[v + 1] - m.box[0][1]) * k, true); }
    return file;
  }

  // ---------- a whole model in a link ----------
  const KEYS = ["name", "shape", "on", "at", "aim", "size", "stretch", "curl", "turn", "tone", "melt", "arrange", "count", "carve", "look"];
  const pack = (m) => btoa(JSON.stringify([m.palette, m.mood, m.finish, ...m.parts.map((p) => KEYS.map((k) => (k === "carve" ? +p[k] : p[k])))])).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  function unpack(s) { try { const [palette, mood, finish, ...rows] = JSON.parse(atob(s.replace(/-/g, "+").replace(/_/g, "/"))); return clean({ palette, mood, finish, parts: rows.map((r, i) => { const p = { id: i + 1 }; KEYS.forEach((k, j) => (p[k] = r[j])); return p; }) }); } catch { return null; } }

  return { SHAPES, TONES, MELTS, ARRANGE, LOOKS, PALETTES, palette, dice, MOODS, FINISHES, MAX_PARTS, MAX_COPIES, HELP, measure, dist, arcAt, flatten, field, build, pick, onSkin, slope, frame, clean, fresh, branch, reorder, run, report, monkey, critter, glb, stl, pack, unpack, rgb, bright, eyeLook, readable, dot, add, unit, cross, out, into, clamp };
}
if (typeof module !== "undefined") module.exports = DollopCore();
