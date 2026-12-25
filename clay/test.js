// node test.js            every section, side by side
// node test.js links     just one
const assert = require("assert"), C = require("./core.js");
const only = process.argv[2], sections = {};
const script = (t) => { const r = C.run(C.fresh(), t); assert(r.ok, r.error); return r.model; };
const beast = script(`start ball size 7 stretch 5
add ball name head at top top front
add eye on head at front front top side
add mouth on head at front front bottom
add horn on head at top top side curl 2 lean back
add limb name leg at bottom side
add horn name tail at back curl 3 tone main`);

sections.mesh = () => { // the mesh is watertight, faces outwards, and lies on the surface
  const b = C.build(beast, { res: 60 }), edges = new Map(), list = C.flatten(beast).filter((i) => !i.eye);
  let vol = 0, out = 0;
  for (let i = 0; i < b.tri.length; i += 3) {
    const t = [0, 1, 2].map((k) => b.tri[i + k]), p = t.map((v) => [...b.pos.slice(v * 3, v * 3 + 3)]);
    for (let k = 0; k < 3; k++) { const a = t[k], c = t[(k + 1) % 3]; edges.set(a + "," + c, (edges.get(a + "," + c) || 0) + 1); }
    vol += C.dot(p[0], C.cross(p[1], p[2])) / 6;
    if (C.dot(C.cross(C.add(p[1], p[0], -1), C.add(p[2], p[0], -1)), [...b.nor.slice(t[0] * 3, t[0] * 3 + 3)]) >= -1e-9) out++;
  }
  let open = 0; for (const [k, n] of edges) if ((edges.get(k.split(",").reverse().join(",")) || 0) !== n) open++;
  assert.equal(open, 0, "no holes"); assert(vol > 1, "faces point outwards"); assert(out / (b.tri.length / 3) > 0.985, "triangles agree with normals: " + out / (b.tri.length / 3));
  let off = 0; for (let i = 0; i < b.pos.length; i += 3) off = Math.max(off, Math.abs(C.field(list, b.pos[i], b.pos[i + 1], b.pos[i + 2]))); assert(off < 0.03, "vertices on the surface: " + off);
  let lop = 0; for (let i = 0; i < b.pos.length; i += 3) lop = Math.max(lop, Math.abs(C.field(list, -b.pos[i], b.pos[i + 1], b.pos[i + 2]))); assert(lop < 0.03, "left matches right: " + lop);
};
sections.attached = () => { // nothing floats: whatever a careless user does without carving, the model is one piece
  let loose = 0; for (let s = 1; s <= 60; s++) { const m = C.monkey(s); m.parts.forEach((p) => (p.carve = false)); m.parts = m.parts.filter((p) => p.shape !== "mouth"); if (C.build(C.clean(m), { res: 36, floor: 2 }).pieces !== 1) { loose++; console.log("  seed", s, "came apart"); } }
  assert.equal(loose, 0, "everything stays attached");
};
sections.commands = () => { // commands
  const bad = C.run(beast, "add ball on nobody\n"); assert(!bad.ok && /no part called "nobody"/.test(bad.error)); assert.equal(bad.model, beast);
  assert(!C.run(beast, "set head size 3\nset head colour red").ok); assert.equal(beast.parts[1].size, 6, "a failed script changes nothing");
  assert(!C.run(beast, "move head on horn").ok, "no loops");
  assert.equal(beast.parts.find((p) => p.name === "leg").arrange, "pair"); assert.equal(beast.parts.find((p) => p.name === "head").arrange, "one");
  assert.equal(C.run(beast, "set head size +2").model.parts[1].size, 8);
  assert.equal(C.run(beast, "remove head").model.parts.length, 3, "removing a part removes its branch");
  const moved = C.run(beast, "move head on tail at tip"); assert(moved.ok, moved.error);
  { const f = C.flatten(C.clean({ parts: [{ id: 1, shape: "ball" }, { id: 2, on: 1, shape: "horn", at: [0, 0, 1] }] }))[1]; assert(f.o[2] > 0.1, "z points to the front"); }
  const top = C.flatten(script("start\nadd horn at top")).find((i) => i.part.shape === "horn"); assert(top.M[1][1] > 0.999, "a horn on top points up");
  const hid = C.report(script("start size 9\nadd ball name pea size 1 at top\nadd ball name lid size 7 at top")); assert(hid.notes.some((n) => /pea/.test(n)), "hidden parts are reported");
};
sections.links = () => { // links and rubbish
  assert.deepEqual(C.unpack(C.pack(beast)), beast);
  for (const j of ["", "%%%", btoa("{}"), btoa('["x",1,null,[1],["<img>","ball",0,"no",{},1e99]]'), btoa("[1,2,3,null,4]")]) { const m = C.unpack(j); if (m) assert(C.build(m, { res: 20 }).pos.length); }
  const big = C.clean({ parts: Array.from({ length: 500 }, (_, i) => ({ id: i, on: i - 1, shape: "ball", arrange: "ring", count: 99 })) }); assert(big.parts.length <= C.MAX_PARTS && C.flatten(big).length <= 220);
};
sections.files = () => { // files
  const g = C.glb(beast), dv = new DataView(g.buffer), n = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(g.slice(20, 20 + n)));
  assert.equal(dv.getUint32(8, true), g.length); assert.equal(28 + n + j.buffers[0].byteLength, g.length);
  const s = C.stl(beast); assert.equal(s.length, 84 + 50 * new DataView(s.buffer).getUint32(80, true));
};
sections.mascots = () => { // every kind, many seeds: in one piece, face showing, readable, and repeatable
  const M = require("./mascots.js"), bad = [];
  for (const kind in M.KINDS) for (let s = 1; s <= 5; s++) {
    const m = M.make({ seed: s * 31, kind, name: "Zed", colour: s === 1 ? "#111111" : s === 2 ? "#ffffff" : undefined }), b = C.build(m, { res: 56, floor: 2 }), mouth = m.parts.findIndex((p) => p.shape === "mouth");
    if (b.pieces !== 1) bad.push(`${kind} ${s} fell apart`); if (mouth >= 0 && b.owned[mouth] < 4) bad.push(`${kind} ${s} has no visible mouth`); if (!b.eyes.length || b.eyes.some((e) => e.depth < -0.8 * e.r)) bad.push(`${kind} ${s} has buried eyes`);
    assert.equal(m.parts[0].name, "zed"); assert.deepEqual(C.unpack(C.pack(m)), m);
  }
  for (const kind in M.KINDS) for (let s = 1; s <= 25; s++) { const f = M.faults(M.make({ seed: s * 13, kind })); if (f.length) bad.push(`${kind} ${s}: ${f}`); }
  assert.deepEqual(M.faults(M.dollop()), [], "our own mascot passes");
  for (const [text, fault] of [["start ball", "no eyes"], ["start ball size 7\nadd eye at front front front front front front side size 6 look wide", "eyes touch"], ["start ball size 7\nadd eye at front side size 4\nadd ball name nose at front size 7", "an eye is covered"], ["start ball size 7\nadd eye at front side size 4\nadd mouth at front size 6 curl 4\nadd ball name nose at front size 5 melt crisp", "the mouth is covered"]]) assert(M.faults(C.run(C.fresh(), text).model).includes(fault), `the judge notices: ${fault}`);
  assert.deepEqual(bad, []); assert.deepEqual(M.make({ seed: 9 }), M.make({ seed: 9 }));
  assert.equal(M.ideas({ about: "Coffee shops" })[0].kind, "cup"); assert.equal(new Set(M.ideas({ n: 40 }).map((i) => i.model.parts[0].name)).size, 40, "no repeated names");
  for (const c of ["#ff5a36", "#000000", "#ffffff", "#ffff00", "#0000ff", "#777777"]) { const p = C.palette(c), l = (h) => C.bright(C.rgb(h)) + 0.05; assert(p.tones.concat(p.bg).every((h) => /^#[0-9a-f]{6}$/.test(h))); assert(l(p.bg) / l(p.tones[4]) > 7, `text is readable for ${c}`); assert.equal(C.clean({ palette: c }).palette, c); }
  for (const t of ["palette #ff5a36", "palette #FF5A36 # my brand", "# facade\npalette #ff5a36"]) assert.equal(C.run(C.fresh(), t).model.palette, "#ff5a36"); assert.equal(C.clean({ palette: "#zzz" }).palette, "tidepool");
};
sections.speed = () => { for (const [n, res] of [["quick", 44], ["fine", 128]]) { const t = performance.now(); let c = 0; for (let i = 1; i <= 6; i++) c += C.build(C.critter(i), { res, floor: res > 60 ? 64 : 32 }).pos.length / 3; console.log(`${n} build: ${((performance.now() - t) / 6).toFixed(0)} ms, ${Math.round(c / 6)} points`); } };

if (only) { sections[only](); console.log(only, "ok"); }
else Promise.all(Object.keys(sections).map((n) => new Promise((done) => require("child_process").execFile(process.execPath, [__filename, n], (err, so, se) => { console.log((so + se).trim()); done(!err); })))).then((r) => { console.log(r.every(Boolean) ? "all good" : "FAILED"); process.exitCode = r.every(Boolean) ? 0 : 1; });
