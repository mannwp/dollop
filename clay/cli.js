#!/usr/bin/env node
// Dollop without a browser, for scripts and coding agents.
//   node cli.js model.txt                    check a script, print a report and a link
//   node cli.js model.txt cat.glb cat.stl    also write files
//   node cli.js mascot "coffee shop" "#5b4bff" 6   suggest six mascots, with links
//   echo "start ball; add horn at top" | node cli.js -
const C = require("./core.js"), fs = require("fs"), [src, ...outs] = process.argv.slice(2);
if (!src || src === "help") { console.log(`${C.HELP}\n\nUsage: node cli.js <script.txt | -> [out.glb] [out.stl]\n       node cli.js mascot "what it is for" [#colour] [how many]`); process.exit(src ? 0 : 1); }
if (src === "mascot") {
  const M = require("./mascots.js"), colour = outs.find((o) => /^#[0-9a-f]{6}$/i.test(o)), n = +outs.find((o) => /^\d{1,2}$/.test(o)) || 6, about = outs.filter((o) => o !== colour && !/^\d{1,2}$/.test(o)).join(" ");
  for (const { kind, model } of M.ideas({ about, colour: colour?.toLowerCase(), n })) console.log(`${model.parts[0].name} (${kind})\n  file://${require("path").join(__dirname, "view.html")}#${C.pack(model)}`);
  process.exit(0);
}
const r = C.run(C.fresh(), fs.readFileSync(src === "-" ? 0 : src, "utf8"));
if (!r.ok) { console.error(r.error); process.exit(1); }
for (const o of outs) { if (!/\.(glb|stl)$/.test(o)) { console.error(`${o}: only .glb and .stl can be written from here.`); process.exit(1); } fs.writeFileSync(o, o.endsWith(".glb") ? C.glb(r.model) : C.stl(r.model)); }
console.log(JSON.stringify({ ...C.report(r.model), wrote: outs, open: `file://${require("path").join(__dirname, "build.html")}#${C.pack(r.model)}` }, null, 2));
