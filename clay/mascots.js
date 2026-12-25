// Mascots. Each kind is a recipe written in Dollop's own commands, so a mascot is an ordinary model you can keep editing.
// What makes one work: a clear outline, a big low face, stubby limbs, one odd thing to remember it by, and few colours.
function DollopMascots(C) {
  const NAMES = "Pip Bo Tuck Olli Fig Nub Zuzu Bean Dot Momo Taro Wick Biscuit Pogo Lumi Kip Otto Mabel Bix Juno Noodle Tilly Gus Fern Waffle Ziggy Pim Hobb Clem Yuki Tofu Moss Rolo Bubba Inky Peach Sprig Dax Nell Quill Bramble Toots Miso Echo Fitz Lolly Rumi Boop Chip Marlo Pepper Ozzy Suki Tump Viv Wren".split(" ");
  const COLOURS = "#ff6b4a #f2544a #ff9130 #ffc52e #ffd766 #8cc84b #3fa66a #5fd0b0 #2fb5c7 #58a8f0 #4a7df0 #8472f0 #b48cf2 #ff86b3 #f4607f #f3e2c9".split(" ");
  const EYES = [["bead", 3], ["bead", 4], ["bead", 4], ["bead", 4], ["wide", 4], ["wide", 5], ["wide", 5], ["sleepy", 5]];
  const face = (r, { on = "body", eyes, gap = r.of(["front front side", "front front front side side"]), mouth = "front front front bottom", smile = r.int(4, 5) } = {}) => {
    const [look, size] = eyes || r.of(EYES);
    return [`add eye on ${on} at ${gap} size ${size} look ${look}`, `add mouth on ${on} at ${mouth} size ${smile} curl ${r.int(2, 4)} stretch ${r.int(3, 4)}`];
  };
  const legs = (r, tone = "main", on = "body") => [`add limb name leg on ${on} at bottom bottom side size ${on === "body" ? 6 : 5} stretch ${r.int(1, 2)} tone ${tone} lean down down down`];
  // Arms: little flippers, hanging, or thrown up. Never straight out like a scarecrow.
  const arms = (r, up = 0.35) => [r.odds(up) ? "add limb name arm at side size 5 stretch 3 curl 1 lean up" : r.odds(0.5) ? "add limb name arm at side size 5 stretch 2 lean down" : "add limb name arm at side size 4 stretch 4 curl 2 turn 4"];

  const KINDS = {
    blob: { label: "Blob", words: "chat message social community team support help friend app talk", make: (r) => [`start ${r.of(["ball stretch 5", "ball stretch 4", "ball stretch 3"])} size 7`, ...face(r), ...arms(r), ...legs(r),
      ...r.of([["add horn name tuft at top size 5 stretch 3 curl 3 tone main melt gooey"], ["add limb name antenna at top size 3 stretch 5", "add ball name bulb on antenna at tip size 3 tone accent"], ["add dome name hat at top size 6 stretch 3 tone accent melt soft", "add ball name bobble on hat at top size 3 tone light"], ["add ball name ear at top side size 4 stretch 4 tone main melt soft"]])] },
    sprout: { label: "Sprout", words: "plant garden green eco farm food vegan nature grow climate energy health organic money finance invest save", make: (r) => [`start ball size 7 stretch ${r.int(3, 5)}`, ...face(r), ...arms(r), ...legs(r), "add limb name stem at top size 4 stretch 3 curl 1 tone second", `add fin name leaf on stem at tip side size 5 stretch 4 curl 1 tone second lean out`] },
    pet: { label: "Pet", words: "pet dog cat animal vet bear bunny kids child toy sleep baby", make: (r) => { const ear = r.of(["cat", "bear", "bunny", "dog"]); return [`start ball size 7 stretch ${r.int(3, 4)}`, "add ball name muzzle at front front front bottom size 5 stretch 2 tone light melt soft", `add eye at front front side top size ${r.int(3, 4)}`, "add ball name nose on muzzle at front top size 1 stretch 3 tone dark melt crisp", "add mouth on muzzle at front front bottom size 4 curl 3 stretch 3",
      { cat: "add horn name ear at top side size 6 stretch 1 tone main melt soft", bear: "add ball name ear at top side size 4 stretch 3 tone main melt soft", bunny: "add fin name ear at top top side size 5 stretch 6 turn 2 tone main", dog: "add limb name ear at top side size 5 stretch 4 curl 3 turn 4 tone second" }[ear], ...arms(r, 0.2), ...legs(r)]; } },
    bird: { label: "Bird", words: "bird learn school language education course study teach news travel flight fly mail music owl", make: (r) => [`start ball size 7 stretch ${r.int(4, 5)}`, `add eye at front front side top size ${r.int(4, 5)} look ${r.of(["wide", "wide", "bead"])}`, "add horn name beak at front front front top size 4 stretch 1 tone accent melt soft", "add fin name wing at side size 6 stretch 3 turn 2 tone second lean down down", ...legs(r, "accent").map((l) => l.replace("size 6 stretch 2", "size 6 stretch 1")),
      r.of(["add horn name tuft at top size 4 stretch 3 curl 2 row 3 tone main melt soft", "add horn name ear at top side size 5 stretch 1 tone main melt soft", "add horn name tuft at top size 5 stretch 3 curl 3 tone main melt gooey"])] },
    bot: { label: "Bot", words: "ai robot bot tech code developer software data automation agent api saas computer security cloud", make: (r) => [`start block size 7 stretch ${r.int(3, 4)}`, "add block name screen at front size 5 stretch 2 tone light melt crisp", ...face(r, { on: "screen", eyes: ["bead", 3], gap: "front front side side side", mouth: "front front bottom", smile: 4 }), "add ball name trunk at bottom size 6 stretch 3 tone second", "add limb name arm on trunk at side size 4 stretch 3 lean down", ...legs(r, "main", "trunk"),
      ...(r.odds(0.6) ? ["add dome name bolt at side size 4 stretch 2 tone accent melt crisp"] : []), ...r.of([["add limb name antenna at top size 3 stretch 4", "add ball name bulb on antenna at tip size 4 tone accent"], ["add limb name antenna at top side size 3 stretch 4 curl 1 lean out", "add ball name bulb on antenna at tip size 3 tone accent"], ["add ring name handle at top size 5 stretch 3 tone second"]])] },
    cloud: { label: "Cloud", words: "cloud hosting storage weather backup sleep meditation calm wellness dream vpn air", make: (r) => ["start ball size 7 stretch 3", "add ball name puff at side size 5 stretch 4 tone main melt soft", "add ball name bump at top side size 6 stretch 3 tone main melt soft", `add ball name top at top ${r.of(["", "top side one"])} size 6 stretch 4 tone main melt soft`, ...face(r), ...r.of([["add limb name leg at bottom bottom side size 5 stretch 1 tone second lean down down"], []])] },
    flower: { label: "Flower", words: "flower beauty skin wedding florist gift perfume spa yoga garden art fashion craft love dating", make: (r) => { const n = r.int(5, 8); return [`start ball size 7 stretch 2 tone ${r.of(["accent", "light"])} lean front front front front front front front front`, `add ball name petal at top size ${n > 6 ? 5 : 6} stretch 4 ring ${n} tone main melt soft`, ...face(r, { gap: "front side", mouth: "front front bottom", eyes: r.of([["bead", 3], ["bead", 4], ["wide", 4]]), smile: 4 }), ...legs(r, "second")]; } },
    star: { label: "Star", words: "star game reward review rating award night space kids fun event party magic movie film sport fitness gym", make: (r) => ["start ball size 7 stretch 3 lean front front front front front front front front", `add horn name point at top size 7 stretch ${r.int(2, 3)} ring 5 tone main melt gooey`, ...face(r, { gap: "front side", mouth: "front front bottom", eyes: r.of([["bead", 4], ["wide", 5], ["bead", 5]]), smile: 5 })] },
    mushroom: { label: "Mushroom", words: "mushroom food recipe cook game forest supplement nature camping outdoor restaurant", make: (r) => [`start ball size 7 stretch 4 tone light`, `add dome name cap at top size 8 stretch ${r.int(3, 5)} tone main melt soft`, `add ball name spot on cap at top side side side size 3 stretch 1 ring ${r.int(4, 5)} tone light melt crisp`, "add ball name dot on cap at top size 3 stretch 1 tone light melt crisp", ...face(r), ...arms(r, 0.15).map((l) => l + " tone light"), ...legs(r, "light")] },
    flame: { label: "Flame", words: "fire hot spicy streak energy fitness gym sport delivery fast bbq pizza heating marketing launch startup", make: (r) => ["start ball size 7 stretch 4", `add horn name tip at top size 8 stretch ${r.int(1, 3)} curl ${r.int(1, 2)} turn ${r.of([2, 6])} tone main melt gooey`, ...face(r), ...arms(r), ...legs(r)] },
    drop: { label: "Drop", words: "water drink juice clean laundry oil ink paint print design plumbing pool sea ocean swim", make: (r) => [`start ball size 7 stretch ${r.int(3, 4)}`, `add horn name tip at top size 8 stretch ${r.int(1, 2)} curl ${r.int(0, 1)} tone main melt gooey`, ...face(r), ...arms(r), ...legs(r)] },
    ghost: { label: "Ghost", words: "ghost privacy secret anonymous browser password security halloween game night chat", make: (r) => [`start dome size 8 stretch ${r.int(5, 6)}`, `add ball name hem at bottom side size 5 stretch 3 ring ${r.int(6, 8)} tone main melt soft`, ...face(r, { gap: "front front side top", mouth: "front front front front" }), `add limb name arm at side size 5 stretch 3 curl ${r.int(1, 2)} ${r.of(["lean up", "lean front up"])}`] },
    octopus: { label: "Octopus", words: "octopus multitask manage project integration workflow sea ocean seafood tool productivity all", make: (r) => [`start ball size 8 stretch ${r.int(3, 4)}`, `add limb name tentacle at bottom side size 5 stretch 4 curl 2 ring 8 tone main melt soft`, ...face(r, { eyes: r.of([["bead", 4], ["bead", 5], ["wide", 5]]), gap: "front front front side side top", mouth: "front front front front" }), ...r.of([["add dome name hat at top size 5 stretch 4 tone accent melt soft"], ["add ball name spot at top side back size 4 stretch 1 tone second melt soft"], []])] },
    dino: { label: "Dino", words: "dino dinosaur kids history museum toy adventure big game code learn", make: (r) => [`start ball size 7 stretch ${r.int(3, 5)}`, "add horn name tail at back back side bottom bottom one size 7 stretch 5 curl 2 lean side side up tone main melt gooey",
      ...r.of([[`add horn name plate at top size 5 stretch ${r.int(1, 2)} tone accent melt soft`, `add horn name spike at top side size 5 stretch ${r.int(1, 2)} tone accent melt soft`], ["add horn name spike at top top side size 5 stretch 1 ring 5 tone accent melt soft"], ["add horn name spike at top side size 5 stretch 2 curl 1 tone light melt soft"]]),
      ...face(r, { eyes: r.of([["bead", 4], ["wide", 4], ["wide", 5]]), gap: "front front side top" }), "add limb name arm at side size 4 stretch 2 lean down", ...legs(r)] },
    cup: { label: "Cup", words: "coffee cafe tea drink bakery breakfast morning mug kitchen soup boba bar", make: (r) => [`start block size 7 stretch ${r.int(3, 4)}`, `add dome name foam at top size 7 stretch ${r.int(2, 4)} tone light melt soft`, "add ring name handle at side one size 6 stretch 4 tone main", ...face(r, { gap: "front front side", eyes: r.of([["bead", 3], ["bead", 4], ["wide", 4]]), smile: 4, mouth: "front front front front bottom" }), ...r.of([["add ball name cherry on foam at top size 4 tone accent"], ["add limb name straw on foam at top side one size 4 stretch 6 tone accent lean out"], ["add horn name swirl on foam at top size 5 stretch 3 curl 3 tone light melt gooey"]]), ...legs(r)] },
    monster: { label: "Monster", words: "monster fun game sock job kids weird energy snack candy party prank", make: (r) => { const one = r.odds(0.5); return [`start ${r.of(["ball stretch 5", "block stretch 4", "ball stretch 4"])} size 7`, one ? `add eye at front front front top size 6 look wide one` : "add eye at front front side top size 4 look wide", `add mouth at front front front bottom ${one ? "bottom" : ""} size ${one ? 5 : 6} curl ${r.int(2, 4)} stretch 4`, `add horn at top side size 5 stretch 2 curl ${r.int(0, 1)} tone light melt soft`, ...arms(r, 0), ...legs(r)]; } },
  };

  // ---------- the judge: looks at a mascot from the front and lists what is wrong with it ----------
  function faults(model) {
    const list = C.flatten(model), eyes = list.filter((i) => i.eye), mouth = list.find((i) => i.part.shape === "mouth"), bad = [], sight = [0, 0, -1], see = (p) => C.pick(list, [p[0], p[1], 8], sight), flat = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (!eyes.length) bad.push("no eyes");
    for (const e of eyes) { let seen = 0; for (const [x, y] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) { const h = see([e.o[0] + x * e.m.r, e.o[1] + y * e.m.r]); if (h && h.it === e) seen++; } if (seen < 4) bad.push("an eye is covered"); }
    if (eyes.length === 2 && flat(eyes[0].o, eyes[1].o) < eyes[0].m.r * 2.35) bad.push("eyes touch");
    if (mouth) {
      const m = mouth.m, spine = [-1, -0.5, 0, 0.5, 1].map((k) => { const q = m.th * k, o = m.L / m.th; return C.add(C.out(mouth.M, [o * Math.sin(q), 0, o * (1 - Math.cos(q))]), mouth.o); });
      if (spine.filter((p) => { const h = see(p); return h && h.it === mouth; }).length < 4) bad.push("the mouth is covered");
      if (eyes.some((e) => spine.some((p) => flat(p, e.o) < e.m.r + m.r * 1.5))) bad.push("the mouth runs into an eye");
    }
    // Limbs that melt into something they aren't attached to.
    const kin = (a, b) => a.index === b.index || a.parent === b.index || b.parent === a.index, moving = list.filter((i) => /^(arm|wing|ear|antenna|leaf)/.test(i.part.name));
    for (const a of moving) for (const b of list) if (!b.carve && !b.eye && !kin(a, b) && !(a.part.name[0] === "l" && b.part.name === "body")) {
      const tips = a.m.t === 1 ? [0.55, 0.8, 1].map((k) => [C.add(C.out(a.M, C.arcAt(a.m, k).p), a.o), a.m.r0 + (a.m.r1 - a.m.r0) * k]) : [0, 0.5, 0.9].map((k) => [C.add(a.o, a.M[1], a.m.h[1] * k), a.m.h[0]]);
      if (tips.some(([p, r]) => C.dist(b.m, ...C.into(b.M, C.add(p, b.o, -1))) < r + 0.03)) { bad.push(`${a.part.name} runs into ${b.part.name}`); break; }
    }
    for (const a of moving) if (a.part.name.startsWith("arm") && a.parent >= 0) { const host = list.find((i) => i.index === a.parent), tip = C.add(C.out(a.M, C.arcAt(a.m, 1).p), a.o); if (C.dist(host.m, ...C.into(host.M, C.add(tip, host.o, -1))) < a.m.r1 + 0.1) { bad.push("an arm is stuck to the body"); break; } }
    return [...new Set(bad)];
  }

  // The same seed always gives the same mascot. If the first try has a fault, roll again, up to 60 times.
  function make({ seed = 1, kind, colour, name } = {}) {
    const all = Object.keys(KINDS), first = C.dice(seed), K = KINDS[kind] ? kind : first.of(all); let best = null, least = 99;
    for (let go = 0; go < 60 && least; go++) {
      const r = C.dice((seed + go * 104729) | 0), look = [r.of(COLOURS), r.of(["clay", "clay", "felt", "glaze"]), r.of(["noon", "studio"])], title = r.of(NAMES);
      const got = C.run(C.fresh(), [`palette ${colour || look[0]}`, `finish ${look[1]}`, `mood ${look[2]}`, ...KINDS[K].make(r)].join("\n")); if (!got.ok) throw Error(`${K} ${seed}: ${got.error}`);
      const m = C.readable(got.model), n = faults(m).length; m.parts[0].name = name || title; if (n < least) [best, least] = [m, n];
    }
    return C.clean(best);
  }
  // Read what it's for, lead with the kinds that suit, then mix in others: the best idea is often not the obvious one.
  function ideas({ about = "", kind, colour, name, from = 0, n = 24 } = {}) {
    const all = Object.keys(KINDS), said = about.toLowerCase().match(/[a-z]{2,}/g) || [], same = (a, b) => a === b || a === b + "s" || b === a + "s" || (a.length > 3 && b.length > 3 && (a.startsWith(b) || b.startsWith(a)));
    const fits = all.filter((k) => said.some((s) => KINDS[k].words.split(" ").some((w) => same(s, w)) || same(s, k)));
    let salt = 7; for (const c of said.join(" ")) salt = (salt * 31 + c.charCodeAt(0)) >>> 0;
    return Array.from({ length: n }, (_, j) => { const i = from + j, k = KINDS[kind] ? kind : fits.length && i % 3 < 2 ? fits[(i - Math.floor(i / 3)) % fits.length] : all[(i * 5 + (salt % 16)) % all.length]; return { kind: k, model: make({ seed: (salt + i * 7919) | 0, kind: k, colour: colour || COLOURS[(salt + i * 5) % COLOURS.length], name: name || NAMES[(salt + i * 17) % NAMES.length] }) }; });
  }
  // Our own: a blue blob with a dollop of cream for hair.
  const dollop = () => C.run(C.fresh(), `palette #3f6df2
start ball name dollop size 8 stretch 3
add horn name tuft at top size 8 stretch 3 curl 2 turn 6 tone light melt soft
add eye at front front side size 5 look wide
add mouth at front front front bottom size 4 curl 4 stretch 4
add limb name arm at side size 5 stretch 2 lean down
add limb name leg at bottom bottom side size 6 stretch 1 lean down down down`).model;
  return { dollop, KINDS, NAMES, COLOURS, make, ideas, faults };
}
if (typeof module !== "undefined") module.exports = DollopMascots(require("./core.js"));
