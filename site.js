// Shared by the pages: the address holds the whole mascot, so any page can be linked, kept or reloaded.
const $ = (s) => document.querySelector(s),
  KEYS = { character: "c", color: "color", look: "look", eyes: "eyes", extra: "extra", name: "name", parts: "parts" };
const toHash = (s, mode, more = {}) => {
  const q = new URLSearchParams(),
    base = Dollop.clean({});
  for (const k in KEYS) if (s[k] && (s[k] !== base[k] || k === "character")) q.set(KEYS[k], s[k].replace("#", ""));
  if (mode === "3d") q.set("mode", "3d");
  for (const k in more) if (more[k]) q.set(k, more[k]);
  return "#" + q;
};
const fromHash = (h) => {
  const q = new URLSearchParams(h.replace(/^#/, "")),
    s = {};
  for (const k in KEYS) s[k] = q.get(KEYS[k]) || "";
  if (s.color) s.color = "#" + s.color;
  return { spec: Dollop.clean(s), mode: q.get("mode") === "3d" ? "3d" : "flat", q, given: q.has("c") };
};
const MOST = 200; // how many mascots a device keeps
const kept = () => {
  try {
    const l = JSON.parse(localStorage.getItem("dollop-mascots"));
    return Array.isArray(l) ? l.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
};
const store = (l) => {
  try {
    localStorage.setItem("dollop-mascots", JSON.stringify(l.slice(0, MOST)));
  } catch {}
};
const keep = (h) => {
  const l = kept();
  store(l.includes(h) ? l.filter((x) => x !== h) : [h, ...l]);
  return kept().includes(h);
};
const label = (s) => s.name || Dollop.CAST[s.character].label;
function paint(color) {
  const T = Dollop.tones(color, "light"),
    r = document.documentElement.style;
  r.setProperty("--brand", color);
  r.setProperty(
    "--on",
    Dollop.contrast(color, "#ffffff") >= 4.5 || Dollop.contrast(color, "#ffffff") > Dollop.contrast(color, "#15171c")
      ? "#fff"
      : "#15171c",
  );
  const [, c, h] = Dollop.lch(color);
  r.setProperty("--tint", Dollop.hex(0.955, Math.min(c, 0.028), h));
  return T;
}
const press = (box, key, now) =>
  box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset[key] === now));
// A brand colour can be picked or typed. Gives back what to call when it changes from elsewhere.
function colourField(set) {
  const pick = $("#color"),
    text = $("#hex");
  let timer = 0;
  pick.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => set(pick.value), 40);
  };
  text.oninput = () => Dollop.color(text.value) && set(Dollop.color(text.value));
  text.onblur = () => (text.value = pick.value);
  return (c) => {
    pick.value = c;
    if (text !== document.activeElement) text.value = c;
  };
}
// A logo can be chosen, dropped anywhere on the page, or pasted: as a picture or as SVG code.
function logoField(input, take) {
  const over = (on) => document.body.classList.toggle("dropping", on);
  input.onchange = () => {
    if (input.files[0]) take(input.files[0]);
    input.value = "";
  };
  addEventListener("dragover", (e) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    over(true);
  });
  addEventListener("dragleave", (e) => e.relatedTarget || over(false));
  addEventListener("drop", (e) => {
    over(false);
    if (!e.dataTransfer.files[0]) return;
    e.preventDefault();
    take(e.dataTransfer.files[0]);
  });
  addEventListener("paste", (e) => {
    if (e.target.closest("input, textarea")) return;
    const text = e.clipboardData.getData("text/plain").trim(),
      file =
        e.clipboardData.files[0] ||
        (/^(<\?xml|<svg)/.test(text) && new File([text], "logo.svg", { type: "image/svg+xml" }));
    if (file) take(file);
  });
}
// The look that shows up best on a coloured background.
const onBrand = (s) => ({ ...s, look: s.look === "solid" ? "light" : s.look });
// Mascots nobody has seen before, to show what the builder can make. They change for a few seconds, then only under the pointer.
function changing(box, n, solid) {
  const all = Array.from({ length: n }, () => {
    const m = document.createElement("dollop-mascot");
    for (const x of ["still", "follow"]) m.setAttribute(x, "off");
    if (solid) m.setAttribute("mode", "3d");
    m.spec = Dollop.invent();
    m.setAttribute("label", "A mascot made in the builder");
    return m;
  });
  box.append(...all);
  const next = (m) => {
      m.spec = Dollop.invent();
      m.play("wow");
    },
    every = n > 1 ? 1500 : 2400;
  let i = 0,
    seen = false;
  new IntersectionObserver(([e]) => (seen = e.isIntersecting)).observe(box);
  for (const m of all) m.addEventListener("pointerenter", () => next(m));
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const timer = setInterval(() => {
      if (!seen || document.hidden) return;
      next(all[i++ % n]);
      if ((i + 1) * every > 5000) clearInterval(timer);
    }, every);
  }
  return all;
}
