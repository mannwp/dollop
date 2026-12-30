// node pages.js: makes public/, the folder that goes on the web: the site as it is, plus a page for every character.
const fs = require("fs"),
  path = require("path"),
  Dollop = require("./mascot.js"),
  X = require("./export.js");
const SITE = "https://dollop.undimmed.dev",
  OUT = path.join(__dirname, "public"),
  KINDS = { animal: "Animals", thing: "Things", nature: "Nature", food: "Food", shape: "Shapes" };
const all = Object.keys(Dollop.CAST).filter((k) => !Dollop.CAST[k].hidden),
  a = (word) => (/^[aeiou]/i.test(word) ? "an" : "a") + " " + word,
  list = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`),
  escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// What a shared link shows, and the one true address of a page.
const social = (title, about, at) => `<link rel="canonical" href="${SITE}/${at}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Dollop" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${escape(about)}" />
    <meta property="og:url" content="${SITE}/${at}" />
    <meta property="og:image" content="${SITE}/share.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="apple-touch-icon" href="/touch.png" />`;
const frame = ({ title, about, at, up, body, script = "" }) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${title}</title>
    <meta name="description" content="${escape(about)}" />
    ${at === null ? '<meta name="robots" content="noindex" />' : social(title, about, at)}
    <link rel="icon" href="${up}icon.svg" />
    <link rel="stylesheet" href="${up}site.css" />
  </head>
  <body>
    <header class="top"><a class="brand" href="${up}index.html" aria-label="Dollop, home"><img src="${up}icon.svg" alt="" />ollop</a><a href="${up}explore.html">Explore</a><a href="${up}build.html">Build</a><a href="${up}explore.html#kept=1">Kept</a></header>
    <main class="about">
${body}
    </main>
    <footer><span>Made with Dollop</span><a href="https://github.com/mannwp/dollop">Docs and source</a><span>Free to use, MIT licence</span><a href="${up}mascots">All characters</a></footer>${script}
  </body>
</html>
`;
const tile = (k, up) =>
  `<li><a href="${up}mascots/${k}">${Dollop.svg({ character: k, color: Dollop.CAST[k].color })}<b>${Dollop.CAST[k].label}</b></a></li>`;

// The ones for the same lines of work, then the same kind.
function similar(k) {
  const mine = new Set(Dollop.CAST[k].suits.split(" ")),
    score = (x) =>
      Dollop.CAST[x].suits.split(" ").filter((w) => mine.has(w)).length +
      (Dollop.CAST[x].kind === Dollop.CAST[k].kind) * 1.5;
  return all
    .filter((x) => x !== k)
    .map((x) => [score(x), x])
    .sort((p, q) => q[0] - p[0])
    .slice(0, 6)
    .map((x) => x[1]);
}
function page(k) {
  const c = Dollop.CAST[k],
    name = c.label.toLowerCase(),
    suits = c.suits.split(" "),
    make = `../view.html#c=${k}&amp;color=${c.color.slice(1)}`,
    code = `<script src="mascot.js"></script>\n<dollop-mascot character="${k}" color="${c.color}" mode="3d"></dollop-mascot>`;
  return frame({
    title: `${c.label} mascot, free in SVG, GIF and 3D: Dollop`,
    about: `${a(name)[0].toUpperCase() + a(name).slice(1)} mascot in your brand colour, flat or in 3D. Good for ${list(suits.slice(0, 4))}. Free to use, with SVG, GIF, MP4, Lottie and 3D model files.`,
    at: `mascots/${k}`,
    up: "../",
    body: `      <section class="kit plainkit">
        <div class="stage"><dollop-mascot character="${k}" color="${c.color}" mode="3d"></dollop-mascot></div>
        <div class="side">
          <h1>${c.label} mascot</h1>
          <p>${a(name)[0].toUpperCase() + a(name).slice(1)} in your brand colour. It blinks, waves, thinks and follows the pointer, flat or in 3D.</p>
          <div><span class="label">Good for</span><p>${suits.join(", ")}</p></div>
          <div><span class="label">Colourings</span><div class="looks3">${Dollop.LOOKS.map((look) => Dollop.svg({ character: k, color: c.color, look, name: `${c.label}, ${look}` })).join("")}</div></div>
          <div class="row" style="display: flex"><a class="btn" href="${make}">Choose your colour and download</a></div>
        </div>
      </section>
      <section class="use"><h2>Waving</h2><p>A moving SVG. There are GIF, MP4, Lottie and 3D model files too.</p><img class="wave" src="${k}-wave.svg" width="240" height="240" alt="${c.label} waving" loading="lazy" /></section>
      <section class="use"><h2>Put it on your site</h2><p>One file, nothing else to install.</p><pre>${escape(code)}</pre></section>
      <section class="use" style="padding-bottom: 5rem"><h2>Similar</h2><ul class="tiles">${similar(k)
        .map((x) => tile(x, "../"))
        .join("")}</ul></section>`,
    script: `\n    <script src="../mascot.js" defer></script>`,
  });
}
const index = () =>
  frame({
    title: `All ${all.length} mascots: Dollop`,
    about: `${all.length} free mascots in your brand colour, flat or in 3D: animals, things, nature, food and shapes.`,
    at: "mascots",
    up: "./",
    body:
      `      <h1 class="head">All ${all.length} mascots</h1>\n` +
      Object.entries(KINDS)
        .map(
          ([kind, title]) =>
            `      <section class="use"><h2>${title}</h2><ul class="tiles">${all
              .filter((k) => Dollop.CAST[k].kind === kind)
              .map((k) => tile(k, "./"))
              .join("")}</ul></section>`,
        )
        .join("\n"),
  });

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "mascots"), { recursive: true });
for (const f of [
  "index.html",
  "explore.html",
  "view.html",
  "build.html",
  "mascot.js",
  "export.js",
  "logo.js",
  "site.js",
  "site.css",
  "icon.svg",
  "share.png",
  "touch.png",
  "fonts",
  "clay",
  "LICENSE",
])
  fs.cpSync(path.join(__dirname, f), path.join(OUT, f), { recursive: true });
// the way in for people and for search engines; opened from a folder these pages don't exist, so the link is only added here
for (const f of ["index.html", "explore.html"]) {
  const was = fs.readFileSync(path.join(OUT, f), "utf8"),
    now = was.replace("<span>Made with Dollop</span>", '$&<a href="mascots">All characters</a>');
  if (was === now) throw Error(`${f}: no footer to add the link to`);
  fs.writeFileSync(path.join(OUT, f), now);
}
for (const [f, at] of [
  ["index.html", ""],
  ["explore.html", "explore.html"],
  ["view.html", "view.html"],
  ["build.html", "build.html"],
]) {
  const file = path.join(OUT, f),
    was = fs.readFileSync(file, "utf8"),
    title = was.match(/<title>([^<]+)<\/title>/)[1],
    about = was.match(/<meta\s+name="description"\s+content="([^"]+)"/)[1];
  fs.writeFileSync(
    file,
    was.replace("</title>", () => `</title>\n    ${social(title, about, at)}`),
  );
}
fs.writeFileSync(
  path.join(OUT, "404.html"),
  frame({
    title: "Page not found: Dollop",
    about: "That page isn't here.",
    at: null,
    up: "/",
    body: `      <div class="lost404"><dollop-mascot character="dollop" color="#d92d62" mode="3d" mood="sad" name="Dollop"></dollop-mascot><h1>We can't find that page</h1><p>It may have moved, or the link is wrong.</p><div class="row"><a class="btn" href="/index.html">Go home</a><a class="btn plain" href="/explore.html">Explore mascots</a></div></div>`,
    script: `\n    <script src="/mascot.js" defer></script>`,
  }),
);
for (const k of all) {
  fs.writeFileSync(path.join(OUT, "mascots", k + ".html"), page(k));
  fs.writeFileSync(
    path.join(OUT, "mascots", k + "-wave.svg"),
    X.animatedSvg({ character: k, color: Dollop.CAST[k].color }),
  );
}
fs.writeFileSync(path.join(OUT, "mascots.html"), index());
const urls = ["", "explore.html", "build.html", "mascots", ...all.map((k) => "mascots/" + k)];
fs.writeFileSync(
  path.join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}/${u}</loc></url>`).join("\n")}\n</urlset>\n`,
);
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`public/: ${all.length} character pages`);
