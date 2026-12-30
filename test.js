// node test.js: every character, in every colouring, stays inside its rules.
const assert = require("assert"),
  D = require("./mascot.js"),
  COLORS = [
    "#2f5bff",
    "#f26b1d",
    "#facc15",
    "#ffffff",
    "#000000",
    "#777777",
    "#00ff00",
    "#0f766e",
    "#7f1d1d",
    "#ffc0cb",
  ];
const nums = (s) => (s.match(/-?\d+(\.\d+)?/g) || []).map(Number);
for (const character in D.CAST)
  for (const look of D.LOOKS)
    for (const color of COLORS) {
      const who = `${character} ${look} ${color}`;
      for (const eyes of D.EYES)
        for (const extra of D.EXTRAS) {
          const b = D.build({ character, look, color, eyes, extra }),
            on = b.T[b.d.eyes[2]],
            open = b.layers.filter((l) => /^eye[LR]p?$/.test(l.g) && l.eye === "open");
          assert(open.length >= 2, `${who}: two eyes`);
          assert(b.layers.length <= 45, `${who}: ${b.layers.length} shapes is too many`);
          const best = Math.max(...open.map((l) => D.contrast(b.T[l.t], on)));
          assert(best >= 3, `${who} ${eyes}: eyes are hard to see, ${best.toFixed(1)}`);
          for (const l of b.layers) {
            assert(b.T[l.t], `${who}: no tone ${l.t}`);
            assert(nums(l.d).every(Number.isFinite) && !/NaN|undefined/.test(l.d), `${who}: broken path`);
          }
        }
      for (const eye of ["open", "happy", "shut"])
        assert(!/NaN|undefined/.test(D.svg({ character, look, color }, { eye })));
      assert(new Set(Object.values(D.tones(color, look))).size <= 6);
      assert.deepEqual(
        [...new Set(D.svg({ character, look, color }, { one: "#101010" }).match(/#[0-9a-f]{6}/g))].sort(),
        ["#101010", "#ffffff"],
        `${who}: one colour means one colour`,
      );
    }
for (const character in D.CAST)
  for (const mood in D.MOODS) {
    const a = D.actor(),
      b = D.build({ character });
    a.play(mood);
    for (let i = 0; i < 90; i++) {
      const p = a.step(i === 5 ? -0.02 : 0.03, [1, -1]);
      for (const l of b.layers)
        assert(
          D.place(l, p, b.d).every((v) => Number.isFinite(v) && Math.abs(v) < 900),
          `${character} ${mood}: pose`,
        );
    }
  }
const top = (q, n = 1) =>
  D.search(q)
    .hits.slice(0, n)
    .map((h) => h.character);
for (const [q, want] of Object.entries({
  "a coffee shop": "mug",
  owl: "owl",
  owls: "owl",
  kitten: "cat",
  bunny: "rabbit",
  "ice cream": "icecream",
  octpus: "octopus",
  girafe: "giraffe",
  rokcet: "rocket",
  robots: "bot",
  "piggy bank": "pig",
  dino: "dino",
  pen: "pencil",
  "a pink cat": "cat",
  lens: "magnifier",
}))
  assert.equal(top(q)[0], want, `search ${q}: ${top(q, 4)}`);
for (const [q, some] of Object.entries({
  "Online banking": ["shield", "bear", "pig", "lock"],
  accounting: ["pig", "shield", "lion"],
  dentist: ["heart", "bear", "axolotl", "sprout"],
  cybersecurity: ["lock"],
  "podcast studio": ["mic"],
  "law firm": ["lion", "shield"],
  burgers: ["pizza"],
  hiking: ["mountain", "tree"],
  "real estate": ["house"],
  recruitment: ["magnifier"],
  florist: ["flower"],
  logistics: ["parcel", "whale"],
  qwrtp: [],
})) {
  const got = top(q, 5);
  assert(some.length ? some.some((x) => got.includes(x)) && got.length : got.length === 0, `search ${q}: ${got}`);
}
assert.equal(D.search("a pink cat").color, D.HUES.pink);
assert.equal(D.search("zzqx").hits.length, 0);
assert.equal(D.search("zzqx <b>").hits.length, 0);
assert(D.search("animals").hits.every((h) => D.CAST[h.character].kind === "animal"));
assert.deepEqual(top("car", 9), ["car"]);
assert(D.search("c").hits.length > 5);
assert(D.search("owl").hits.length < 4, "a name finds that one, not everything");
D.search("<b>" + "x ".repeat(9999));
const seen = Object.keys(D.CAST).filter((k) => !D.CAST[k].hidden),
  drawn = seen.map((k) =>
    D.build({ character: k })
      .layers.map((l) => l.d)
      .join(),
  );
assert.equal(new Set(drawn).size, seen.length, "no two alike");
assert.deepEqual(
  D.suggest({ n: 999 })
    .map((s) => s.character)
    .sort(),
  [...seen].sort(),
  "each character comes once",
);
for (const k of seen) {
  const c = D.CAST[k];
  assert(
    ["animal", "thing", "nature", "food", "shape"].includes(c.kind) &&
      /^#[0-9a-f]{6}$/.test(c.color) &&
      c.also &&
      c.suits,
    `${k}: kind, color, also, suits`,
  );
  for (const look of D.LOOKS)
    assert(
      D.contrast(D.tones(c.color, look, c.color).b, c.color) > 1.25 || look === "solid",
      `${k} ${look}: accent lost on its own colour`,
    );
}
assert.deepEqual(D.clean({ character: "constructor", color: "red", look: "x", name: '<img src="x">' }), {
  character: "dot",
  color: "#2f5bff",
  look: "solid",
  eyes: "oval",
  extra: "none",
  name: "img src=x",
});
assert.throws(() => D.actor().play("toString"));
assert.deepEqual(["#0a7", " 0F766E", "#ffff", "teal", "", undefined, "#0f766e;x"].map(D.color), [
  "#00aa77",
  "#0f766e",
  "",
  "",
  "",
  "",
  "",
]);
assert(!/NaN/.test(D.svg({ character: "cat" }, { back: "white" }) + D.svg({ character: "cat" }, { back: "#fff" })));
assert(
  !D.suggest({ n: 60 }).some((s) => ["dollop", "fox"].includes(s.character)),
  "our own mascot is never handed out",
);
// The builder: any recipe, sensible or not, stays inside the frame, on the ground, with eyes on the body.
{
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    one = (l) => l[Math.floor(rnd() * l.length)],
    wild = () => {
      const q = {
        shape: rnd() < 0.5 ? one(Object.keys(D.SHAPES)) : Array.from({ length: 19 }, () => rnd() * 160),
        colors: rnd() < 0.4 ? [one(COLORS), one(COLORS)] : [],
      };
      for (const k in D.PARTS) {
        q[k] = { type: one(D.PARTS[k].types) };
        for (const f in D.PARTS[k])
          if (f !== "types") {
            const [a, b] = D.PARTS[k][f];
            q[k][f] = a + (b - a) * (rnd() * 1.4 - 0.2);
          }
      }
      return {
        character: "own",
        parts: q,
        eyes: one(D.EYES),
        extra: one(D.EXTRAS),
        look: one(D.LOOKS),
        color: one(COLORS),
      };
    };
  for (let n = 0; n < 900; n++) {
    const s = D.clean(n % 3 ? wild() : D.invent(rnd)),
      b = D.build(s),
      who = `${s.parts} ${s.eyes} ${s.extra} ${s.look} ${s.color}`;
    assert.equal(D.pack(s.parts), s.parts, who);
    assert(s.parts.length < 400 && /^[\w.-]*$/.test(s.parts), who);
    assert(b.layers.length <= 60, `${who}: ${b.layers.length} shapes`);
    let low = 0;
    for (const l of b.layers) {
      assert(!/NaN|undefined|Infinity/.test(l.d) && b.T[l.t], `${who}: ${l.part}`);
      if (l.part === "wear") continue;
      const e = (l.w || l.pad || 0) / 2;
      for (const m of l.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g))
        if (l.part !== "eyes") {
          const x = +m[1],
            y = +m[2];
          low = Math.max(low, y + e);
          assert(
            x - e > 3 && x + e < 237 && y - e > 5 && y + e < 236,
            `${who}: ${l.part} leaves the frame at ${x} ${y}`,
          );
        }
    }
    assert(low > 218, `${who}: floats, ${low}`);
    const [gap, y, , r] = b.d.eyes;
    assert(r > 1.5 && gap + r < b.d.head[2] + 1, `${who}: eyes off the body, ${b.d.eyes} in ${b.d.head}`);
    const best = Math.max(
      ...b.layers
        .filter((l) => l.part === "eyes" && l.eye === "open")
        .map((l) => D.contrast(b.T[l.t], b.T[b.d.eyes[2]])),
    );
    assert(best >= 3, `${who}: eyes hard to see`);
  }
  assert.equal(D.pack("shape.nope_ears.cat.9999.x.-5_junk.<b>_mouth.constructor"), "ears.cat.160..-5");
  assert.equal(D.pack("__proto__.x_shape.constructor"), "");
  assert.deepEqual(D.recipe(D.pack({ shape: "egg", ears: { type: "cat", tilt: 9 }, colors: ["#112233"] })).ears, {
    type: "cat",
    size: 100,
    pos: 36,
    tilt: 9,
  });
  const a = D.actor(),
    b = D.build({ character: "own", parts: "arms.long_hold.flag_ears.cat_tail.cat" });
  for (const m in D.MOODS) {
    a.play(m);
    for (let i = 0; i < 60; i++) {
      const p = a.step(0.03, [1, 1]);
      for (const l of b.layers) assert(D.place(l, p, b.d).every(Number.isFinite));
    }
  }
}
// Logos: a picture becomes a mascot that keeps its shape, and any text in its place is either read whole or left out.
{
  const L = require("./logo.js"),
    N = 200,
    // a picture from a rule: which colour, if any, is at x, y (0 to 1). Four samples a pixel make soft edges, as a browser would.
    paint = (at, back) => {
      const data = new Uint8ClampedArray(N * N * 4);
      for (let k = 0; k < N * N; k++) {
        const sum = [0, 0, 0, 0];
        for (const [a, b] of [
          [0.25, 0.25],
          [0.75, 0.25],
          [0.25, 0.75],
          [0.75, 0.75],
        ]) {
          const c = at(((k % N) + a) / N, (Math.floor(k / N) + b) / N) || back;
          if (c) [1, 3, 5].forEach((i, j) => (sum[j] += parseInt(c.slice(i, i + 2), 16)));
          if (c) sum[3]++;
        }
        for (let j = 0; j < 3; j++) data[k * 4 + j] = sum[3] ? sum[j] / sum[3] : 0;
        data[k * 4 + 3] = (sum[3] / 4) * 255;
      }
      return { data, width: N, height: N };
    },
    disc = (x, y, r) => (u, v) => Math.hypot(u - x, v - y) < r,
    box = (a, b, c, d) => (u, v) => u > a && u < c && v > b && v < d,
    [whole, inner, eyeL, eyeR, dot, tall, foot, half] = [
      disc(0.5, 0.5, 0.45),
      disc(0.5, 0.5, 0.25),
      disc(0.36, 0.45, 0.06),
      disc(0.64, 0.45, 0.06),
      disc(0.5, 0.25, 0.06),
      box(0.1, 0.05, 0.45, 0.95),
      box(0.1, 0.6, 0.95, 0.95),
      box(0.5, 0, 1, 1),
    ],
    pictures = {
      disc: (u, v) => whole(u, v) && "#0f766e",
      ring: (u, v) => whole(u, v) && !inner(u, v) && "#e5276f",
      "two colours": (u, v) => whole(u, v) && (half(u, v) ? "#f5b81c" : "#2f5bff"),
      eyes: (u, v) => whole(u, v) && !eyeL(u, v) && !eyeR(u, v) && "#5865f2",
      dots: (u, v) => whole(u, v) && !eyeL(u, v) && !eyeR(u, v) && !dot(u, v) && "#5865f2",
      lopsided: (u, v) => (tall(u, v) || foot(u, v)) && "#111111",
      gradient: (u, v) =>
        whole(u, v) &&
        "#ff" +
          Math.round(40 + v * 160)
            .toString(16)
            .padStart(2, "0") +
          "40",
      white: (u, v) => whole(u, v) && "#ffffff",
    },
    made = Object.fromEntries(Object.entries(pictures).map(([k, at]) => [k, L.trace(paint(at), { color: "#c8387a" })])),
    parts = (k, i = 0) => D.recipe(made[k][i].mascot.parts),
    inks = (k) =>
      parts(k)
        .logo.split(".")
        .filter((_, i) => i % 2);
  for (const k in made)
    for (const { mascot } of made[k]) {
      assert.equal(D.pack(mascot.parts), mascot.parts, k);
      assert(mascot.parts.length < 6400 && parts(k).logo, k);
    }
  assert.deepEqual(inks("disc"), ["0f766e"]);
  assert.equal(made.disc[0].name, "Whole logo");
  assert.equal(made.ring[0].name, "Filled in", "a ring gets a face in its middle");
  assert(inks("ring").includes("c"));
  assert.deepEqual(inks("two colours").sort(), ["2f5bff", "f5b81c"]);
  assert.equal(inks("gradient").length, 1, "a gradient is one colour");
  assert.equal(made.white[0].mascot.color, "#c8387a", "a white logo gets the colour asked for");
  assert.equal(parts("eyes").logo.split("-").length, 1, "its own eyes are filled in, and drawn as eyes");
  assert(parts("dots").logo.split("-").length > 2 || made.dots[0].name === "Filled in", "three dots aren't eyes");
  {
    const { eyes, k } = D.build(made.eyes[0].mascot).d,
      wide = 0.9 / 0.14; // the picture's width over the distance from the middle to an eye
    assert(Math.abs((eyes[0] * wide) / (150 * k) - 1) < 0.06, `the eyes stay where they were: ${eyes}`);
  }
  assert.deepEqual(D.build(made["two colours"][0].mascot).d.bold, ["1"], "in one ink, no part of the outline is lost");
  assert.deepEqual(D.build(made.ring[0].mascot).d.bold, [], "and a pale middle stays paper");
  // the same logo on white paper
  assert.deepEqual(
    L.trace(paint(pictures["two colours"], "#ffffff"))[0].mascot.color,
    made["two colours"][0].mascot.color,
    "white paper is taken away",
  );
  assert.throws(() => L.trace(paint(() => "")), /empty/);
  // the outline is the disc it came from, to a fraction of a unit
  for (const [, x, y] of D.build({
    ...made.disc[0].mascot,
    parts: { logo: parts("disc").logo, arms: "none", feet: "none" },
  })
    .layers[0].d.replace(/C\S+ \S+ \S+ \S+ /g, "L")
    .matchAll(/([\d.]+) ([\d.]+)/g))
    assert(Math.abs(Math.hypot(x - 120, y - 149) - 75) < 0.7, `off the circle at ${x} ${y}`);
  const logo = parts("lopsided").logo;
  for (const bad of [
    logo.slice(0, -3),
    logo + "<b>",
    logo.replace(/\./, ".."),
    "x".repeat(20000),
    logo + "." + logo,
    '"><script>',
    {},
    null,
    7,
  ])
    assert.equal(D.recipe({ logo: bad }).logo, "", String(bad).slice(0, 40));
  assert(!D.pack("logo.constructor_ears.cat").includes("logo"));

  // with any parts on it, a logo stays in the frame, on the ground, with its eyes on it
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    one = (l) => l[Math.floor(rnd() * l.length)],
    X = require("./export.js");
  for (let n = 0; n < 500; n++) {
    const q = { logo: parts(one(Object.keys(made))).logo };
    for (const k in D.PARTS) {
      q[k] = { type: one(D.PARTS[k].types) };
      for (const f of Object.keys(D.PARTS[k]).slice(1)) {
        const [a, b] = D.PARTS[k][f];
        q[k][f] = a + (b - a) * rnd();
      }
    }
    const s = D.clean({
        character: "own",
        parts: q,
        eyes: one(D.EYES),
        extra: one(D.EXTRAS),
        look: one(D.LOOKS),
        color: one(COLORS),
      }),
      b = D.build(s),
      who = s.parts.replace(/logo.*/, "") + ` ${s.eyes} ${s.extra} ${s.look} ${s.color}`;
    let low = 0;
    for (const l of b.layers) {
      assert(!/NaN|undefined|Infinity/.test(l.d) && b.T[l.t], `${who}: ${l.part} ${l.t}`);
      if (l.part === "wear" || l.part === "eyes") continue;
      const e = (l.w || l.pad || 0) / 2;
      for (const [, x, y] of l.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) {
        low = Math.max(low, +y + e);
        assert(
          +x - e > 3 && +x + e < 237 && +y - e > 5 && +y + e < 236,
          `${who}: ${l.part} leaves the frame at ${x} ${y}`,
        );
      }
    }
    assert(low > 218, `${who}: floats, ${low}`);
    const best = Math.max(
      ...b.layers
        .filter((l) => l.part === "eyes" && l.eye === "open")
        .map((l) => D.contrast(b.T[l.t], b.T[b.d.eyes[2]])),
    );
    assert(best >= 3, `${who}: eyes hard to see, ${best}`);
    assert.deepEqual(
      [...new Set(D.svg(s, { one: "#101010" }).match(/#[0-9a-f]{6}/g))].sort(),
      ["#101010", "#ffffff"],
      who,
    );
    if (n % 25 === 0)
      assert(
        !/NaN|undefined|Infinity|null/.test(
          X.animatedSvg(s, { mood: "wave" }) + JSON.stringify(X.lottie(s, { mood: "cheer" })),
        ),
        who,
      );
  }
}
// The types name exactly what the library has.
{
  const types = require("fs").readFileSync(require("path").join(__dirname, "mascot.d.ts"), "utf8"),
    listed = (name) =>
      [...types.match(new RegExp(`type ${name} =([^;]*);`))[1].matchAll(/"(\w+)"/g)].map((m) => m[1]).sort();
  const same = (names, want) =>
    assert.deepEqual(names.flatMap(listed).sort(), [...want].sort(), `mascot.d.ts: ${names}`);
  same(["Character"], [...seen, "own"]);
  same(["Look"], D.LOOKS);
  same(["Eyes"], D.EYES);
  same(["Extra"], D.EXTRAS);
  same(
    ["LastingMood"],
    Object.keys(D.MOODS).filter((m) => !D.MOODS[m].last),
  );
  same(
    ["OnceMood"],
    Object.keys(D.MOODS).filter((m) => D.MOODS[m].last),
  );
  same(["Shape"], Object.keys(D.SHAPES));
  same(["PartName"], Object.keys(D.PARTS));
}
// Exports that need no browser: every clip ends where it began, and nothing in a file is broken.
{
  const X = require("./export.js"),
    parts = "arms.long_hold.flag_ears.cat_tail.cat_body.two";
  for (const mood in D.MOODS) {
    const { poses, seconds, fps } = X.clip(mood),
      far = (a, b) =>
        Math.max(...Object.keys(D.REST).map((k) => Math.abs(a[k] - b[k]) % (k === "spin" ? 1 : Infinity)));
    assert(Math.abs(poses.length / fps - seconds) < 1e-9, mood);
    const steps = poses.map((p, i) => (i ? far(p, poses[i - 1]) : 0));
    assert(far(poses[0], poses.at(-1)) <= Math.max(...steps) + 1e-6, `${mood}: jumps when it starts again`);
  }
  assert.throws(() => X.clip("toString"));
  for (const character in D.CAST)
    for (const mood of ["idle", "wave", "cheer"]) {
      const s = { character, parts, extra: "glasses" },
        who = `${character} ${mood}`,
        svg = X.animatedSvg(s, { mood }),
        l = X.lottie(s, { mood, back: "#ffffff" });
      assert(!/NaN|undefined|Infinity|null/.test(svg) && svg.includes("@keyframes"), `${who}: SVG`);
      assert(svg.length < 120000, `${who}: ${svg.length} is a big SVG`);
      JSON.stringify(
        l,
        (k, v) => (assert(v !== undefined && (typeof v !== "number" || Number.isFinite(v)), `${who}: Lottie ${k}`), v),
      );
      const ids = new Set(l.layers.map((x) => x.ind));
      assert(
        ids.size === l.layers.length && l.layers.every((x) => !x.parent || ids.has(x.parent)),
        `${who}: Lottie joints`,
      );
    }
}
console.log("all good");
