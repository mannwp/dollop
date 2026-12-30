// node test-browser.js [part of a check's name]: the pages open without errors, and 3D comes back after the browser drops it. Needs Chrome; set CHROME if it isn't google-chrome.
const assert = require("assert"),
  fs = require("fs"),
  os = require("os"),
  path = require("path"),
  { spawn } = require("child_process"),
  { pathToFileURL } = require("url");
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function until(what, check, ms = 15000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    if ((last = await check())) return last;
    await sleep(100);
  }
  throw Error("Timed out: " + what);
}
function connect(url) {
  const ws = new WebSocket(url),
    waiting = new Map(),
    errors = [];
  let id = 0;
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const [ok, no] = waiting.get(m.id);
      m.error ? no(Error(m.error.message)) : ok(m.result);
    } else if (m.method === "Runtime.exceptionThrown")
      errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  };
  const send = (method, params = {}) =>
    new Promise((ok, no) => {
      waiting.set(++id, [ok, no]);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const run = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description);
    return r.result.value;
  };
  return new Promise((ok, no) => {
    ws.onopen = () => ok({ send, run, errors });
    ws.onerror = () => no(Error("No connection to Chrome"));
  });
}
// Runs before the page does: remembers each WebGL context, and can say whether every mascot on screen has a picture.
const SPY = `{ const get = HTMLCanvasElement.prototype.getContext; window.contexts = []; HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = get.call(this, t, ...a); if (t === "webgl2" && c && !contexts.includes(c)) contexts.push(c); return c; };
  window.shown = () => [...document.querySelectorAll("dollop-mascot[mode='3d']")].filter((m) => { const r = m.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; });
  window.blank = () => shown().filter((m) => { const c = m.shadowRoot.querySelector("canvas"); if (!c) return true; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) return false; return true; }).length; }`;

// Each check has a browser of its own, so they can run side by side: Chrome pauses tabs in the background, and counts lost contexts against the whole browser.
async function check(name, steps) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dollop-")),
    chrome = spawn(
      process.env.CHROME || "google-chrome",
      [
        "--headless=new",
        "--remote-debugging-port=0",
        "--user-data-dir=" + dir,
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--no-first-run",
        "about:blank",
      ],
      { stdio: "ignore", detached: true },
    );
  const ended = new Promise((ok) => {
    chrome.once("exit", ok);
    chrome.once("error", (e) => {
      console.error("Can't start Chrome:", e.message);
      ok();
    });
  });
  try {
    const port = await until("Chrome starting", () => {
        try {
          const l = fs.readFileSync(path.join(dir, "DevToolsActivePort"), "utf8").split("\n");
          return l[1] && l;
        } catch {}
      }),
      browser = await connect(`ws://127.0.0.1:${port[0]}${port[1]}`);
    const open = async (page) => {
      const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" }),
        tab = await connect(`ws://127.0.0.1:${port[0]}/devtools/page/${targetId}`),
        [file, hash] = page.split("#");
      await tab.send("Runtime.enable");
      await tab.send("Page.enable");
      await tab.send("Page.addScriptToEvaluateOnNewDocument", { source: SPY });
      await tab.send("Page.navigate", {
        url: pathToFileURL(path.join(__dirname, file)).href + (hash ? "#" + hash : ""),
      });
      await until(page + " loading", () =>
        tab.run(`document.readyState === "complete" && location.protocol === "file:"`),
      );
      return tab;
    };
    await steps(open, browser);
    console.log("ok:", name);
  } catch (e) {
    process.exitCode = 1;
    console.error("FAILED:", name, "\n", e);
  } finally {
    try {
      process.kill(-chrome.pid, "SIGKILL");
    } catch {}
    await ended;
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  } // the whole group: its helpers go on writing to the folder
}
const drawn = (tab, what) => until(what, () => tab.run("shown().length > 0 && blank() === 0")),
  lose = `contexts.at(-1).getExtension("WEBGL_lose_context").loseContext()`;
const MOVING = "view.html#c=cat&mode=3d",
  STILL = "explore.html#mode=3d";

const checks = [
  [
    "pages open",
    async (open) => {
      for (const page of ["index.html", "explore.html", "view.html#c=cat&color=0f766e", "build.html"]) {
        const tab = await open(page);
        await until(page + " showing a mascot", () =>
          tab.run(
            `[...document.querySelectorAll("dollop-mascot")].some((m) => m.shadowRoot.querySelector("svg, canvas"))`,
          ),
        );
        assert.deepEqual(tab.errors, [], page);
      }
    },
  ],
  [
    "flat when 3D is refused",
    async (open) => {
      const tab = await open(MOVING);
      await drawn(tab, "3D at first");
      await tab.run(
        `{ const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === "webgl2" ? null : get.call(this, t, ...a); }; ${lose}; }`,
      );
      await until("the flat drawing", () => tab.run(`!!document.querySelector("#it").shadowRoot.querySelector("svg")`));
      assert.deepEqual(tab.errors, []);
    },
  ],
];
checks.push(
  [
    "files",
    async (open) => {
      const tab = await open("view.html#c=own&color=0f766e&parts=body.two_ears.cat_hold.flag_mark.spots");
      const made = JSON.parse(
        await tab.run(`(async () => {
          const s = Dollop.clean({ character: "own", parts: "body.two_ears.cat_hold.flag_mark.spots" }), out = {}, o = { mood: "nod", size: 120 };
          const frames = async (b) => { const d = new ImageDecoder({ data: await b.arrayBuffer(), type: b.type }); await d.tracks.ready; const n = d.tracks.selectedTrack.frameCount; await d.decode({ frameIndex: n - 1 }); return n; };
          const clip = (fps) => DollopExport.clip("nod", fps).poses.length;
          for (const mode of ["flat", "3d"]) {
            out["gif " + mode] = (await frames(await DollopExport.gif(s, { ...o, mode }))) === clip(25);
            out["apng " + mode] = (await frames(await DollopExport.apng(s, { ...o, mode, fps: 20 }))) === clip(20);
          }
          out["gif on a colour"] = (await frames(await DollopExport.gif(s, { ...o, back: "#f5b81c" }))) === clip(25);
          const film = await DollopExport.video(s, { ...o, seconds: 1 }), v = document.createElement("video");
          v.src = URL.createObjectURL(film); await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(v.error); }); out.video = v.videoWidth === 120 && /^video/.test(film.type);
          const pic = new Image(); pic.src = "data:image/svg+xml," + encodeURIComponent(DollopExport.animatedSvg(s, { mood: "wave" })); await pic.decode(); out.svg = pic.naturalWidth > 0;
          const glb = await DollopExport.glb(s, { detail: 90 }).arrayBuffer(), d = new DataView(glb), g = JSON.parse(new TextDecoder().decode(new Uint8Array(glb, 20, d.getUint32(12, true))));
          out.glb = d.getUint32(8, true) === glb.byteLength && g.animations.length === 12 && g.accessors.every((a) => a.count > 0) && g.bufferViews.every((b) => b.byteOffset + b.byteLength <= g.buffers[0].byteLength);
          const stl = new DataView(await DollopExport.stl(s, { detail: 90, height: 50 }).arrayBuffer()), n = stl.getUint32(80, true), edges = new Map(); let high = 0;
          for (let i = 0; i < n; i++) { const p = [0, 1, 2].map((k) => [0, 1, 2].map((j) => stl.getFloat32(96 + i * 50 + k * 12 + j * 4, true))); const t = p.map((q) => ((high = Math.max(high, q[2])), q.map((x) => x.toFixed(3)).join())); for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if (a !== b) edges.set(a < b ? a + b : b + a, (edges.get(a < b ? a + b : b + a) || 0) + (a < b ? 1 : -1)); } }
          out.stl = Math.abs(high - 50) < 0.01 && [...edges.values()].every((x) => !x);
          return JSON.stringify(out);
        })()`),
      );
      for (const k in made) assert(made[k], "broken file: " + k);
      assert.equal(Object.keys(made).length, 9);
      assert.deepEqual(tab.errors, []);
    },
  ],
  [
    "a logo",
    async (open) => {
      const tab = await open("build.html"),
        svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="44" fill="none" stroke="#e5276f" stroke-width="22"/><path d="M60 5a55 55 0 0 1 55 55H93A33 33 0 0 0 60 27Z" fill="#ffc2d8"/></svg>`;
      const got = JSON.parse(
        await tab.run(`(async () => {
          const out = {}, file = new File([${JSON.stringify(svg)}], "ring.svg", { type: "image/svg+xml" });
          const drop = new DataTransfer(); drop.items.add(file);
          document.body.dispatchEvent(new DragEvent("drop", { dataTransfer: drop, bubbles: true, cancelable: true }));
          while (!found.length) await new Promise((ok) => setTimeout(ok, 50));
          await new Promise((ok) => setTimeout(ok, 100));
          out.dropped = !!q.logo && spec.color === "#e5276f" && location.hash.includes("logo.") && !document.querySelector(".busy");
          out.link = fromHash(location.hash).spec.parts === spec.parts;
          const img = new Image(); img.src = URL.createObjectURL(file); await img.decode();
          const c = document.createElement("canvas"); c.width = c.height = 200; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 200, 200); x.drawImage(img, 0, 0, 200, 200);
          for (const type of ["image/png", "image/jpeg"]) { const [a] = await DollopLogo.read(await new Promise((ok) => c.toBlob(ok, type))); out[type] = a.name === "Whole logo" && a.mascot.parts.includes("logo.") && Dollop.contrast(a.mascot.color, "#e5276f") < 1.1; }
          for (const bad of [new File(["<svg"], "x.svg"), new File(["hello"], "x.png", { type: "image/png" }), new File([""], "x.txt")]) { const said = await DollopLogo.read(bad).then(() => "", (e) => e.message); out["refuses " + bad.name] = /can't be read|isn't a picture/.test(said); }
          const wild = new File(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9" onload="window.ran=1"><script>window.ran=1</' + 'script><rect width="9" height="9" fill="#0a7"/></svg>'], "w.svg"); await DollopLogo.read(wild); out["runs nothing"] = !window.ran;
          put({ shape: "pear", logo: "" }); out.back = !q.logo && !!document.querySelector("[data-grip^=rim]"); go(now - 1); out.undo = !!q.logo;
          const s = document.createElement("script"); s.src = "export.js"; await new Promise((ok) => { s.onload = ok; document.body.append(s); });
          const glb = await DollopExport.glb(spec, { detail: 90 }).arrayBuffer(); out.glb = new DataView(glb).getUint32(8, true) === glb.byteLength;
          const stl = new DataView(await DollopExport.stl(spec, { detail: 90, height: 50 }).arrayBuffer()), n = stl.getUint32(80, true), edges = new Map();
          for (let i = 0; i < n; i++) { const t = [0, 1, 2].map((k) => [0, 1, 2].map((j) => stl.getFloat32(96 + i * 50 + k * 12 + j * 4, true).toFixed(3)).join()); for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if (a !== b) edges.set(a < b ? a + b : b + a, (edges.get(a < b ? a + b : b + a) || 0) + (a < b ? 1 : -1)); } }
          out.stl = n > 100 && [...edges.values()].every((x) => !x);
          return JSON.stringify(out);
        })()`),
      );
      for (const k in got) assert(got[k], "logo: " + k);
      assert.equal(Object.keys(got).length, 12, Object.keys(got).join());
      await drawn(tab, "the logo in 3D");
      assert.deepEqual(tab.errors, []);

      const home = await open("index.html");
      await home.run(
        `$("#fromlogo").scrollIntoView(); const d = new DataTransfer(); d.items.add(new File([${JSON.stringify(svg)}], "r.svg", { type: "image/svg+xml" })); $("#logo").files = d.files; $("#logo").onchange();`,
      );
      await until("the home page showing it", () =>
        home.run(`$("#was").children.length === 4 && alive.spec.color === "#e5276f"`),
      );
      assert(await home.run(`$("#edit").href.includes("logo.")`));
      assert.deepEqual(home.errors, []);
    },
  ],
  [
    "mistakes and slips",
    async (open) => {
      const tab = await open("view.html#c=cat&color=0f766e");
      const told = JSON.parse(
        await tab.run(`(async () => {
          const said = []; console.warn = (t) => said.push(t);
          const first = Dollop, s = document.createElement("script"); s.src = "mascot.js"; await new Promise((ok) => { s.onload = ok; document.body.append(s); });
          const box = document.createElement("div"); box.innerHTML = '<dollop-mascot character="Cat" color="teal" mood="dance"></dollop-mascot><dollop-mascot character="Cat" color="#0a7" aria-label="Our cat"></dollop-mascot><dollop-mascot character="owl"></dollop-mascot>'; document.body.prepend(box);
          await new Promise((ok) => setTimeout(ok, 500)); const [a, b, c] = box.children;
          return JSON.stringify({ same: first === Dollop && window.Dollop === Dollop, said, color: b.spec.color, names: [a, b, c].map((m) => m.getAttribute("aria-label")) });
        })()`),
      );
      assert(told.same, "a second copy of the script changes nothing");
      assert.equal(told.said.length, 3, told.said.join("\n"));
      assert(told.said.some((t) => t.includes('Did you mean "cat"?')));
      assert.equal(told.color, "#00aa77");
      assert.deepEqual(told.names, ["Dot, the mascot", "Our cat", "Owl, the mascot"]);
      await tab.run(`$("#hex").focus(); $("#hex").value = "E11"; $("#hex").oninput()`);
      assert.equal(await tab.run("spec.color + it.spec.color"), "#ee1111#ee1111");
      await tab.run(`$("#hex").value = "teal"; $("#hex").oninput(); $("#hex").blur()`);
      assert.equal(await tab.run(`$("#hex").value`), "#ee1111");
      assert.deepEqual(tab.errors, []);

      const list = await open("explore.html#kept=1");
      await list.run(
        `localStorage.setItem("dollop-mascots", JSON.stringify(["#c=cat", "#c=owl", "#c=dog"])); show(); $("#grid").children[1].querySelector(".keep").click()`,
      );
      assert.equal(
        await list.run(`kept().length + $("#undo").textContent + (document.activeElement.textContent === "Undo")`),
        "2Owl removed. Undotrue",
      );
      await list.run(`document.activeElement.click()`);
      assert.equal(await list.run(`kept().join() + $("#undo").textContent`), "#c=cat,#c=owl,#c=dog");
      assert.deepEqual(list.errors, []);
    },
  ],
  [
    "sending kept mascots",
    async (open) => {
      const tab = await open(
        "explore.html#m=" +
          encodeURIComponent("c=cat&color=0f766e") +
          "&m=" +
          encodeURIComponent("c=owl&name=<b>&mode=3d") +
          "&m=junk",
      );
      const look = () =>
        tab.run(
          `[$("#title").textContent, $("#grid").children.length, kept().length, $("#shared").textContent].join("|")`,
        );
      assert.equal(await look(), "Shared with you|3|0|");
      await tab.run(`$("#sharego").click()`);
      assert.equal(await look(), "Shared with you|3|3|Kept 3 on this device.");
      await tab.run(`$("#sharego").click()`);
      assert.equal(await look(), "Shared with you|3|3|You already have all of these.");
      await tab.run(
        `localStorage.setItem("dollop-mascots", JSON.stringify(Array.from({ length: 199 }, (_, i) => "#c=dog&name=" + i))); $("#sharego").click()`,
      );
      assert.equal(await look(), "Shared with you|3|200|Kept 1. There is only room for 200.");
      assert(
        await tab.run(`kept().includes("#c=dog&name=0") && kept().includes("#c=dog&name=198")`),
        "nothing already kept is lost",
      );
      assert.deepEqual(tab.errors, []);
    },
  ],
);
for (const page of [MOVING, STILL])
  checks.push(
    [
      page + " after losing its context twice",
      async (open) => {
        const tab = await open(page);
        await drawn(tab, "3D at first");
        for (let n = 1; n < 3; n++) {
          await tab.run(lose);
          await until("a new context, " + n, () =>
            tab.run(`contexts.length === ${n + 1} && !contexts.at(-1).isContextLost()`),
          );
          await drawn(tab, "drawn again, " + n);
        }
        await tab.run(`shown()[0].setAttribute("character", "dog")`);
        await sleep(300);
        await drawn(tab, "a change");
        assert.deepEqual(tab.errors, []);
      },
    ],
    [
      page + " after the graphics process crashes",
      async (open, browser) => {
        const tab = await open(page);
        await drawn(tab, "3D at first");
        browser.send("Browser.crashGpuProcess").catch(() => {});
        await until("a new context", () => tab.run(`contexts.length === 2 && !contexts.at(-1).isContextLost()`));
        await drawn(tab, "drawn again");
        assert.deepEqual(tab.errors, []);
      },
    ],
  );
// ponytail: all of them at once is ten Chromes, fine on a laptop; take them in turn if a small CI machine struggles
Promise.all(
  checks.filter(([name]) => name.includes(process.argv[2] || "")).map(([name, steps]) => check(name, steps)),
).then(() => {
  console.log(process.exitCode ? "something failed" : "all good");
  process.exit();
});
