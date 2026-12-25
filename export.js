// Dollop exports: a mascot as a 3D model, a moving picture or an app animation. Needs mascot.js; a page that only shows a mascot doesn't need this.
//   <script src="mascot.js"></script><script src="export.js"></script>
//   const blob = await DollopExport.gif({ character: "cat" }, { mood: "wave" });
// animatedSvg and lottie also work in Node: require("dollop-mascot/export").lottie({ character: "cat" }, { mood: "wave" }).
var DollopExport =
  (typeof DollopExport !== "undefined" && DollopExport) ||
  ((Dollop) => {
    const { sin, cos, PI, max, min, abs, round, hypot, ceil, tan } = Math,
      BOX = [-32, -52, 304]; // the figure is 240 wide and stands on 224; this leaves room to hop and wave
    const smooth = (k) => ((k = Dollop.clamp(k, 0, 1)), k * k * (3 - 2 * k));

    // ---------- a mood as a clip that ends exactly where it began ----------
    const LOOP = {
      idle: PI,
      think: (2 * PI) / 1.4,
      talk: 4,
      happy: 4,
      sad: (2 * PI) / 1.4,
      sleep: (2 * PI) / 1.2,
      shy: (2 * PI) / 2.4,
    };
    const blend = (a, b, k) => {
      const o = {};
      for (const i in Dollop.REST) o[i] = i === "arc" ? (k > 0.5 ? b : a).arc : a[i] + (b[i] - a[i]) * k;
      return o;
    };
    function clip(mood = "idle", fps = 30) {
      if (!Object.hasOwn(Dollop.MOODS, mood)) throw Error(`Moods: ${Object.keys(Dollop.MOODS).join(", ")}.`);
      const { act, last } = Dollop.MOODS[mood],
        at = (t) => ({ ...Dollop.REST, ...act(t) }),
        long = last ? last + 0.8 : LOOP[mood],
        n = round(long * fps);
      const poses = Array.from({ length: n }, (_, i) => {
        const t = (i * long) / n;
        let p;
        if (last) {
          // out of standing still, and back to it
          const a = at(min(t, last - 0.001));
          p = { ...blend(Dollop.REST, a, min(smooth(t / 0.22), 1 - smooth((t - last) / 0.3))), spin: a.spin };
          p.arc = p.shut > 0.5 ? a.arc : 1;
        } else {
          // the movements don't all repeat together, so the last second leans into the first
          p = blend(at(long + t), at(t), smooth((t - long + 1) / 1));
          const k = (t - long * 0.45) / 0.15;
          if (p.shut < 0.1 && k > 0 && k < 1) p.shut = 0.84 * sin(k * PI);
        }
        return { ...p, eye: Dollop.lid(p.shut, p.arc) };
      });
      return { mood, fps: n / long, seconds: long, poses };
    }
    const STILL = { ...Dollop.REST, eye: "open" };

    // Leaves out every key that a straight line between its neighbours already gives. Returns the ones to keep.
    function thin(rows, slack) {
      const keep = [0];
      for (let a = 0, b = 2; b < rows.length; b++) {
        for (let k = a + 1; k < b; k++)
          if (
            rows[k].some((v, i) => abs(rows[a][i] + ((rows[b][i] - rows[a][i]) * (k - a)) / (b - a) - v) > slack[i])
          ) {
            keep.push((a = b - 1));
            break;
          }
      }
      if (rows.length > 1) keep.push(rows.length - 1);
      return keep.length === 2 && rows[0].every((v, i) => abs(v - rows.at(-1)[i]) <= slack[i]) ? [0] : keep;
    }
    const looped = (l) => [...l, l[0]];

    // Every joint once, whatever number of layers hang from it. tracks[clip][frame] = [turn, wide, tall, right, down]
    function rig(b, clips, solid) {
      const nodes = [],
        known = new Map(),
        leaves = b.layers.map((l) => {
          const still = Dollop.joints(l, STILL, b.d, solid),
            moving = clips.map((c) => c.poses.map((p) => Dollop.joints(l, p, b.d, solid)));
          return still.reduce((parent, [at, ...rest], i) => {
            const tracks = moving.map((c) => c.map((j) => j[i].slice(1))),
              key = [parent, at, tracks.flat(2).map((v) => v.toFixed(4))].join();
            if (!known.has(key)) {
              known.set(key, nodes.length);
              nodes.push({ parent, at, rest, tracks, name: i ? l.g || "part" : "body" });
            }
            return known.get(key);
          }, -1);
        });
      return { nodes, leaves };
    }

    const browser = (what) => {
      if (typeof document === "undefined")
        throw Error(`${what} needs a browser. In Node, use animatedSvg, lottie or Dollop.svg.`);
    };

    // ---------- 3D model: glTF, one file, with every mood as a clip ----------
    const linear = (hex) =>
      [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
    function glb(spec, { moods = Object.keys(Dollop.MOODS), detail = 130, fps = 30 } = {}) {
      browser("glb");
      const b = Dollop.build(spec),
        meshes = Dollop.solid(b, detail),
        clips = moods.map((m) => clip(m, fps)),
        { nodes, leaves } = rig(b, clips, true),
        title = b.spec.name || Dollop.CAST[b.spec.character].label;
      const out = {
          asset: { version: "2.0", generator: "Dollop" },
          scene: 0,
          scenes: [{ name: title, nodes: [0] }],
          nodes: [],
          meshes: [],
          materials: [],
          accessors: [],
          bufferViews: [],
          buffers: [],
          ...(clips.length && { animations: clips.map((c) => ({ name: c.mood, samplers: [], channels: [] })) }),
        },
        chunks = [],
        times = new Map(),
        inks = new Map();
      let bytes = 0;
      const put = (data, type, target, range) => {
        const width = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type],
          raw = new Uint8Array(data.buffer);
        out.bufferViews.push({ buffer: 0, byteOffset: bytes, byteLength: raw.length, ...(target && { target }) });
        chunks.push([bytes, raw]);
        bytes += ceil(raw.length / 4) * 4;
        const a = {
          bufferView: out.bufferViews.length - 1,
          componentType: data instanceof Float32Array ? 5126 : data instanceof Uint16Array ? 5123 : 5125,
          count: data.length / width,
          type,
        };
        if (range) {
          a.min = Array(width).fill(Infinity);
          a.max = Array(width).fill(-Infinity);
          data.forEach((v, i) => {
            a.min[i % width] = min(a.min[i % width], v);
            a.max[i % width] = max(a.max[i % width], v);
          });
        }
        return out.accessors.push(a) - 1;
      };
      // Metres, feet on the floor, facing forward.
      const node = (o, parent) => {
        const i = out.nodes.push(o) - 1;
        if (parent >= 0) (out.nodes[parent].children ||= []).push(i);
        return i;
      };
      const facing = (p) => {
        const y = (p.gx * 0.3 + p.turn * 0.5) / 2 + p.spin * PI,
          x = (-p.gy * 0.12 + (b.d.neck ? 0 : p.nod * 0.12)) / 2;
        return [sin(x) * cos(y), cos(x) * sin(y), sin(x) * sin(y), cos(x) * cos(y)];
      };
      const track = (n, path, c, rows, slack, step) => {
        const { samplers, channels } = out.animations[c],
          keep = step
            ? rows.flatMap((r, i) => (!i || i === rows.length - 1 || r[0] !== rows[i - 1][0] ? [i] : []))
            : thin(rows, slack);
        const rest = out.nodes[n][path] || { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] }[path];
        if (keep.every((i) => rows[i].every((v, k) => abs(v - rest[k]) < 1e-5))) return; // it stays as it stands
        const at = keep.map((i) => (i * clips[c].seconds) / (rows.length - 1)),
          key = at.join();
        if (!times.has(key)) times.set(key, put(new Float32Array(at), "SCALAR", 0, true));
        samplers.push({
          input: times.get(key),
          interpolation: step ? "STEP" : "LINEAR",
          output: put(new Float32Array(keep.flatMap((i) => rows[i])), path === "rotation" ? "VEC4" : "VEC3"),
        });
        channels.push({ sampler: samplers.length - 1, target: { node: n, path } });
      };
      const top = node({ name: title, translation: [0, 0.96, 0] });
      clips.forEach((c, i) => {
        const rows = looped(c.poses).map(facing);
        for (let k = 1; k < rows.length; k++)
          if (rows[k].reduce((t, v, j) => t + v * rows[k - 1][j], 0) < 0) rows[k] = rows[k].map((v) => -v); // the short way round
        track(top, "rotation", i, rows, [0.001, 0.001, 0.001, 0.001]);
      });
      const ids = [],
        origin = (i) => (i < 0 ? [120, 128] : nodes[i].at);
      nodes.forEach((j, i) => {
        const from = origin(j.parent),
          move = ([, , , x, y]) => [(j.at[0] + x - from[0]) / 100, (from[1] - j.at[1] - y) / 100, 0],
          turn = ([r]) => [0, 0, sin(-r / 2), cos(r / 2)],
          size = ([, x, y]) => [x, y, 1];
        ids[i] = node(
          { name: j.name, translation: move(j.rest), rotation: turn(j.rest), scale: size(j.rest) },
          j.parent < 0 ? top : ids[j.parent],
        );
        j.tracks.forEach((t, c) => {
          const rows = looped(t);
          track(ids[i], "translation", c, rows.map(move), [0.0005, 0.0005, 1]);
          track(ids[i], "rotation", c, rows.map(turn), [1, 1, 0.001, 0.001]);
          track(ids[i], "scale", c, rows.map(size), [0.001, 0.001, 1]);
        });
      });
      const rough = { matte: 0.95, glossy: 0.18, metal: 0.28 }[b.d.finish] ?? 0.55;
      for (const m of meshes) {
        const l = m.l,
          ink = b.T[l.t] + !!l.gloss,
          [x, y] = origin(leaves[m.which]);
        if (!inks.has(ink))
          inks.set(
            ink,
            out.materials.push({
              name: b.T[l.t],
              pbrMetallicRoughness: {
                baseColorFactor: [...linear(b.T[l.t]), 1],
                metallicFactor: b.d.finish === "metal" && !l.gloss ? 1 : 0,
                roughnessFactor: l.gloss ? 0.12 : rough,
              },
            }) - 1,
          );
        const pos = new Float32Array(m.pos.length);
        for (let i = 0; i < pos.length; i += 3) {
          pos[i] = (m.pos[i] - x) / 100;
          pos[i + 1] = (y - m.pos[i + 1]) / 100;
          pos[i + 2] = m.pos[i + 2] / 100;
        }
        const few = pos.length / 3 < 65535,
          attributes = { POSITION: put(pos, "VEC3", 34962, true), NORMAL: put(new Float32Array(m.nor), "VEC3", 34962) },
          indices = put(new (few ? Uint16Array : Uint32Array)(m.tri), "SCALAR", 34963);
        out.meshes.push({ primitives: [{ attributes, indices, material: inks.get(ink) }] });
        const shown = (eye) => (eye === l.eye ? [1, 1, 1] : [0, 0, 0]),
          n = node(
            { name: l.g || "body", mesh: out.meshes.length - 1, ...(l.eye && { scale: shown("open") }) },
            ids[leaves[m.which]],
          );
        if (l.eye)
          clips.forEach((c, i) =>
            track(
              n,
              "scale",
              i,
              looped(c.poses).map((p) => shown(p.eye)),
              0,
              true,
            ),
          );
      }
      if (out.animations) out.animations = out.animations.filter((a) => a.channels.length);
      out.buffers.push({ byteLength: bytes });
      const json = new TextEncoder().encode(JSON.stringify(out)),
        head = ceil(json.length / 4) * 4,
        file = new Uint8Array(28 + head + bytes),
        v = new DataView(file.buffer);
      [0x46546c67, 2, file.length, head, 0x4e4f534a].forEach((n, i) => v.setUint32(i * 4, n, true));
      file.fill(32, 20, 20 + head).set(json, 20);
      v.setUint32(20 + head, bytes, true);
      v.setUint32(24 + head, 0x004e4942, true);
      for (const [at, raw] of chunks) file.set(raw, 28 + head + at);
      return new Blob([file], { type: "model/gltf-binary" });
    }

    // ---------- for 3D printing: every part a closed shell, standing on the plate, in millimetres ----------
    function stl(spec, { height = 80, detail = 200 } = {}) {
      browser("stl");
      const b = Dollop.build(spec),
        faces = [];
      let low = Infinity,
        high = -Infinity;
      for (const m of Dollop.solid(b, detail)) {
        const l = m.l;
        if (l.eye && l.eye !== "open") continue;
        const [p, q, r, s, tx, ty] = Dollop.place(l, STILL, b.d, true),
          count = m.pos.length / 3,
          at = (i, sink = 0) => {
            const x = m.pos[i * 3],
              y = m.pos[i * 3 + 1];
            return [p * x + r * y + tx - 120, -(m.pos[i * 3 + 2] - sink), 224 - (q * x + s * y + ty)];
          },
          points = Array.from({ length: count }, (_, i) => at(i)),
          tri = m.tri;
        for (let i = 0; i < tri.length; i += 3) faces.push([points[tri[i]], points[tri[i + 1]], points[tri[i + 2]]]);
        if (l.on && !l.free) {
          // a marking is only a skin, so it gets a back that sinks into the body and walls round its edge
          const back = Array.from({ length: count }, (_, i) => at(i, 4)),
            edges = new Map();
          for (let i = 0; i < tri.length; i += 3) {
            faces.push([back[tri[i]], back[tri[i + 2]], back[tri[i + 1]]]);
            for (let k = 0; k < 3; k++) {
              const u = tri[i + k],
                w = tri[i + ((k + 1) % 3)];
              if (!edges.delete(w + "," + u)) edges.set(u + "," + w, [u, w]);
            }
          }
          for (const [u, w] of edges.values())
            faces.push([points[w], points[u], back[u]], [points[w], back[u], back[w]]);
        }
      }
      for (const f of faces) for (const v of f) ((low = min(low, v[2])), (high = max(high, v[2])));
      const k = height / (high - low),
        v = new DataView(new ArrayBuffer(84 + faces.length * 50));
      v.setUint32(80, faces.length, true);
      faces.forEach(([a, c, d], i) => {
        const u = c.map((x, j) => x - a[j]),
          w = d.map((x, j) => x - a[j]),
          n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
          long = hypot(...n) || 1;
        [...n.map((x) => x / long), ...[a, c, d].flatMap((q) => [q[0] * k, q[1] * k, (q[2] - low) * k])].forEach(
          (x, j) => v.setFloat32(84 + i * 50 + j * 4, x, true),
        );
      });
      return new Blob([v], { type: "model/stl" });
    }

    // ---------- drawing frames ----------
    // back: a colour behind it. Without one the picture is see-through.
    function painter(spec, { mode = "flat", size = 512, back } = {}) {
      browser("A moving picture");
      const b = Dollop.build(spec, false, back),
        canvas = document.createElement("canvas"),
        x = canvas.getContext("2d", { willReadFrequently: true }),
        solid = mode === "3d";
      canvas.width = canvas.height = size;
      if (solid && !Dollop.stage.start()) throw Error("This browser has no WebGL 2, so 3D can't be made here.");
      const paths = solid ? 0 : b.layers.map((l) => new Path2D(l.d)),
        over = solid && document.createElement("canvas").getContext("2d");
      if (solid) over.canvas.width = over.canvas.height = size;
      const wipe = () => {
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, size, size);
        if (back) ((x.fillStyle = back), x.fillRect(0, 0, size, size));
      };
      return {
        canvas,
        x,
        b,
        draw(p) {
          wipe();
          if (solid) {
            if (!Dollop.stage.start()) throw Error("The browser stopped 3D. Try again.");
            Dollop.stage.draw(over, Dollop.stage.mesh(b, size > 420 ? 210 : 150), b, p, BOX, back ? 1 : 0);
            x.drawImage(over.canvas, 0, 0);
            return canvas;
          }
          const k = size / BOX[2];
          x.lineCap = x.lineJoin = "round";
          b.layers.forEach((l, i) => {
            if (l.eye && l.eye !== p.eye) return;
            x.setTransform(k, 0, 0, k, -BOX[0] * k, -BOX[1] * k);
            x.transform(...Dollop.place(l, p, b.d));
            x.fillStyle = x.strokeStyle = b.T[l.t];
            x.lineWidth = l.w || l.pad || l.bleed || 1;
            if (!l.w) x.fill(paths[i]);
            if (l.w || l.pad || l.bleed) x.stroke(paths[i]);
          });
          return canvas;
        },
      };
    }
    const breathe = () => new Promise((ok) => setTimeout(ok)); // lets the page draw between frames

    // ---------- GIF ----------
    // Up to `most` colours for everything in `count` (24-bit colour to how often): split the widest group in two until there are enough.
    function palette(count, fixed, most) {
      const bins = new Map();
      for (const [c, n] of count) {
        const key = ((c >> 19) << 10) | (((c >> 11) & 31) << 5) | ((c >> 3) & 31),
          o = bins.get(key) || [0, 0, 0, 0];
        ((o[0] += (c >> 16) * n), (o[1] += ((c >> 8) & 255) * n), (o[2] += (c & 255) * n), (o[3] += n));
        bins.set(key, o);
      }
      const group = (l) => {
        let wide = 0,
          side = 0;
        for (let i = 0; i < 3; i++) {
          const v = l.map((o) => o[i]),
            w = v.reduce((a, x) => max(a, x), 0) - v.reduce((a, x) => min(a, x), 255);
          if (w > wide) ((wide = w), (side = i));
        }
        return { l, side, score: wide * l.reduce((t, o) => t + o[3], 0) ** 0.35 };
      };
      const groups = [group([...bins.values()].map(([r, g, b, n]) => [r / n, g / n, b / n, n]))];
      while (groups.length < most - fixed.length) {
        const i = groups.reduce((a, g, k) => (g.score > groups[a].score ? k : a), 0),
          { l, side, score } = groups[i];
        if (!score || l.length < 2) break;
        l.sort((a, b) => a[side] - b[side]);
        let half = l.reduce((t, o) => t + o[3], 0) / 2,
          cut = 0;
        while (cut < l.length - 1 && (half -= l[cut][3]) > 0) cut++;
        cut = Dollop.clamp(cut, 1, l.length - 1);
        groups.splice(i, 1, group(l.slice(0, cut)), group(l.slice(cut)));
      }
      return [
        ...fixed,
        ...groups
          .filter((g) => g.l.length)
          .map(({ l }) => {
            const n = l.reduce((t, o) => t + o[3], 0);
            return [0, 1, 2].map((i) => round(l.reduce((t, o) => t + o[i] * o[3], 0) / n));
          }),
      ];
    }
    // GIF's own packing: repeated runs of pixels become codes, which grow from 9 to 12 bits.
    function lzw(px) {
      const out = [8];
      let block = [],
        hold = 0,
        bits = 0,
        size = 9,
        next = 258,
        table = new Map();
      const send = (code) => {
        hold |= code << bits;
        bits += size;
        while (bits >= 8) {
          block.push(hold & 255);
          hold >>>= 8;
          bits -= 8;
          if (block.length === 255) (out.push(255, ...block), (block = []));
        }
      };
      send(256);
      let run = px[0];
      for (let i = 1; i < px.length; i++) {
        const key = (run << 8) | px[i],
          code = table.get(key);
        if (code !== undefined) {
          run = code;
          continue;
        }
        send(run);
        if (next < 4096) {
          if (next === 1 << size) size++;
          table.set(key, next++);
        } else {
          send(256);
          table = new Map();
          next = 258;
          size = 9;
        }
        run = px[i];
      }
      send(run);
      send(257);
      if (bits) block.push(hold & 255);
      if (block.length) out.push(block.length, ...block);
      out.push(0);
      return out;
    }
    async function gif(spec, { mood = "wave", mode, size = 480, back, progress = () => {} } = {}) {
      const fps = 25, // GIF counts in hundredths of a second, and 4 of them is the smoothest that plays right everywhere
        { poses } = clip(mood, fps),
        { x, draw, b } = painter(spec, { mode, size, back }),
        CLEAR = 255,
        count = new Map(),
        rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      const pixels = (p) => (draw(p), new Uint32Array(x.getImageData(0, 0, size, size).data.buffer)),
        key = (v) => ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255); // read as little-endian ABGR
      for (let i = 0; i < poses.length; i += 3) {
        for (const v of pixels(poses[i])) if (v >>> 31) count.set(key(v), (count.get(key(v)) || 0) + 1);
        progress((i / poses.length) * 0.3);
        await breathe();
      }
      // the mascot's own colours come out exact
      const own = mode === "3d" ? [] : [...new Set(b.layers.map((l) => b.T[l.t]))],
        colours = palette(count, [...new Set([...own, ...(back ? [back] : [])])].map(rgb), CLEAR),
        near = new Map();
      const pick = (c) => {
        let i = near.get(c);
        if (i === undefined) {
          let best = Infinity;
          colours.forEach(([r, g, a], k) => {
            const d = ((c >> 16) - r) ** 2 * 2 + (((c >> 8) & 255) - g) ** 2 * 4 + ((c & 255) - a) ** 2 * 3;
            if (d < best) ((best = d), (i = k));
          });
          near.set(c, i);
        }
        return i;
      };
      const two = (n) => [n & 255, n >> 8],
        table = new Uint8Array(768);
      colours.forEach((c, i) => table.set(c, i * 3));
      const parts = [
        new Uint8Array([...new TextEncoder().encode("GIF89a"), ...two(size), ...two(size), 0xf7, 0, 0]),
        table,
        new Uint8Array([0x21, 0xff, 11, ...new TextEncoder().encode("NETSCAPE2.0"), 3, 1, 0, 0, 0]),
      ];
      let was = null;
      for (let f = 0; f < poses.length; f++) {
        const now = Uint8Array.from(pixels(poses[f]), (v) => (v >>> 31 ? pick(key(v)) : CLEAR));
        // only the part that matters: what isn't empty, or with a background what changed
        let x0 = size,
          x1 = 0,
          y0 = size,
          y1 = 0;
        for (let i = 0; i < now.length; i++)
          if (back ? !was || now[i] !== was[i] : now[i] !== CLEAR) {
            const u = i % size,
              v = (i / size) | 0;
            ((x0 = min(x0, u)), (x1 = max(x1, u)), (y0 = min(y0, v)), (y1 = max(y1, v)));
          }
        if (x1 < x0) x0 = x1 = y0 = y1 = 0;
        const w = x1 - x0 + 1,
          h = y1 - y0 + 1,
          cut = new Uint8Array(w * h);
        for (let j = 0; j < h; j++)
          for (let i = 0; i < w; i++) {
            const k = (y0 + j) * size + x0 + i;
            cut[j * w + i] = back && was && now[k] === was[k] ? CLEAR : now[k];
          }
        parts.push(
          new Uint8Array([
            ...[0x21, 0xf9, 4, ((back ? 1 : 2) << 2) | 1, ...two(100 / fps), CLEAR, 0],
            ...[0x2c, ...two(x0), ...two(y0), ...two(w), ...two(h), 0],
          ]),
          new Uint8Array(lzw(cut)),
        );
        was = now;
        progress(0.3 + (f / poses.length) * 0.7);
        await breathe();
      }
      parts.push(new Uint8Array([0x3b]));
      return new Blob(parts, { type: "image/gif" });
    }

    // ---------- animated PNG: the browser makes each frame a PNG, and they are put in one file ----------
    const CRC = Int32Array.from({ length: 256 }, (_, n) => {
      for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
      return n;
    });
    function chunk(name, data) {
      const o = new Uint8Array(12 + data.length),
        v = new DataView(o.buffer);
      v.setUint32(0, data.length);
      o.set(new TextEncoder().encode(name), 4);
      o.set(data, 8);
      let c = -1;
      for (let i = 4; i < o.length - 4; i++) c = CRC[(c ^ o[i]) & 255] ^ (c >>> 8);
      v.setInt32(o.length - 4, ~c);
      return o;
    }
    async function apng(
      spec,
      { mood = "wave", mode, size = 480, back, fps = mode === "3d" ? 20 : 30, progress = () => {} } = {},
    ) {
      const { poses } = clip(mood, fps),
        { canvas, draw } = painter(spec, { mode, size, back }),
        ints = (...l) => {
          const v = new DataView(new ArrayBuffer(l.length * 4));
          l.forEach((n, i) => v.setUint32(i * 4, n));
          return new Uint8Array(v.buffer);
        },
        parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])];
      let order = 0,
        kind = "";
      for (let f = 0; f < poses.length; f++) {
        draw(poses[f]);
        const png = new Uint8Array(await (await new Promise((ok) => canvas.toBlob(ok, "image/png"))).arrayBuffer()),
          v = new DataView(png.buffer),
          found = { IHDR: [], IDAT: [] };
        for (let at = 8; at < png.length; at += 12 + v.getUint32(at))
          found[String.fromCharCode(...png.subarray(at + 4, at + 8))]?.push(
            png.subarray(at + 8, at + 8 + v.getUint32(at)),
          );
        if (!f) parts.push(chunk("IHDR", found.IHDR[0]), chunk("acTL", ints(poses.length, 0)));
        kind ||= found.IHDR[0].join();
        if (found.IHDR[0].join() !== kind) throw Error("This browser saves the frames in different ways.");
        parts.push(
          chunk("fcTL", new Uint8Array([...ints(order++, size, size, 0, 0), 0, 1, ...ints(fps).slice(2), 0, 0])),
        );
        for (const d of found.IDAT)
          parts.push(f ? chunk("fdAT", new Uint8Array([...ints(order++), ...d])) : chunk("IDAT", d));
        progress(f / poses.length);
      }
      parts.push(chunk("IEND", new Uint8Array(0)));
      return new Blob(parts, { type: "image/png" });
    }

    // ---------- video: recorded as it plays, so it takes as long as it lasts. MP4 where the browser can, otherwise WebM ----------
    async function video(
      spec,
      { mood = "wave", mode, size = 720, back = "#ffffff", seconds = 4, progress = () => {} } = {},
    ) {
      const type = ["video/mp4;codecs=avc1.640028", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find(
        (t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t),
      );
      if (!type) throw Error("This browser can't record video.");
      const { poses, fps } = clip(mood, 30),
        { canvas, draw } = painter(spec, { mode, size: size + (size % 2), back }),
        total = poses.length * ceil(seconds / (poses.length / fps)),
        pieces = [];
      draw(poses[0]);
      const stream = canvas.captureStream(0),
        reel = stream.getVideoTracks()[0],
        rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8e6 }),
        done = new Promise((ok, no) => {
          rec.onstop = ok;
          rec.onerror = (e) => no(e.error);
        });
      rec.ondataavailable = (e) => pieces.push(e.data);
      rec.start();
      const from = performance.now();
      for (let f = 0; f <= total; f++) {
        draw(poses[f % poses.length]);
        (reel.requestFrame ? reel : stream).requestFrame();
        progress(f / total);
        await new Promise((ok) => setTimeout(ok, max(0, from + ((f + 1) * 1000) / fps - performance.now())));
      }
      rec.stop();
      await done;
      reel.stop();
      return new Blob(pieces, { type: type.split(";")[0] });
    }

    // ---------- moving SVG: plays by itself as an ordinary picture ----------
    function animatedSvg(spec, { mood = "wave", back, size, fps = 30 } = {}) {
      const b = Dollop.build(spec, false, back),
        { poses, seconds } = clip(mood, fps),
        n = poses.length,
        rules = new Map(),
        at = (i) => `${+((i / n) * 100).toFixed(2)}%`,
        show = (m) =>
          m
            .map((v, i) => +v.toFixed(i < 4 ? 4 : 2))
            .join(" ")
            .replaceAll(" ", ","),
        rule = (body, how) => {
          const key = how + body;
          if (!rules.has(key)) rules.set(key, { name: "", body, how });
          return rules.get(key);
        };
      const drawn = b.layers.flatMap((l) => {
        const seen = looped(poses).map((p) => !l.eye || p.eye === l.eye);
        if (!seen.includes(true)) return [];
        const rows = looped(poses).map((p) => Dollop.place(l, p, b.d)),
          keep = thin(rows, [0.002, 0.002, 0.002, 0.002, 0.12, 0.12]),
          move =
            keep.length > 1 && rule(keep.map((i) => `${at(i)}{transform:matrix(${show(rows[i])})}`).join(""), "linear"),
          blink =
            seen.includes(false) &&
            rule(
              seen.flatMap((s, i) => (!i || i === n || s !== seen[i - 1] ? [`${at(i)}{opacity:${+s}}`] : [])).join(""),
              "step-end",
            );
        return [{ l, move, blink, still: Dollop.place(l, STILL, b.d), first: rows[0] }];
      });
      let sum = 5381;
      for (const { body } of rules.values()) for (const c of body) sum = (sum * 33 + c.charCodeAt(0)) >>> 0;
      [...rules.values()].forEach((r, i) => (r.name = `d${sum.toString(36)}-${i}`)); // two on one page don't mix
      const css = [...rules.values()]
          .map(
            ({ name, body, how }) =>
              `.${name}{animation:${name} ${+seconds.toFixed(3)}s ${how} infinite}@keyframes ${name}{${body}}`,
          )
          .join(""),
        calm = [...rules.values()].map((r) => "." + r.name).join();
      const shapes = drawn.map(({ l, move, blink, still, first }) => {
        const t = `<g${move ? ` class="${move.name}"` : ""} transform="matrix(${show(move ? still : first)})">${Dollop.tag(l, b.T[l.t])}</g>`;
        return blink || l.eye
          ? `<g${blink ? ` class="${blink.name}"` : ""}${l.eye !== "open" && blink ? ' opacity="0"' : ""}>${t}</g>`
          : t;
      });
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOX.join(" ")} ${BOX[2]}"${size ? ` width="${size}" height="${size}"` : ""} role="img" aria-label="${b.spec.name || Dollop.CAST[b.spec.character].label}"><style>${css}${calm ? `@media (prefers-reduced-motion:reduce){${calm}{animation:none}}` : ""}</style>${back ? `<rect x="${BOX[0]}" y="${BOX[1]}" width="${BOX[2]}" height="${BOX[2]}" fill="${back}"/>` : ""}${shapes.join("")}</svg>`;
    }

    // ---------- Lottie, for iOS and Android apps ----------
    // An SVG path as curves only. Each: points, and where the curve leaves and enters them, both measured from the point.
    function curves(d) {
      const out = [],
        parts = d.match(/[a-z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi);
      let i = 0,
        cmd = "",
        x = 0,
        y = 0,
        sx = 0,
        sy = 0,
        cx = 0,
        cy = 0,
        was = "",
        now = null;
      const num = () => +parts[i++],
        start = () => {
          now = { v: [[x, y]], i: [[0, 0]], o: [[0, 0]], c: false };
          out.push(now);
        },
        to = (a, b, c, e, u, v) => {
          if (!now) start();
          now.o[now.o.length - 1] = [a - x, b - y];
          now.v.push([u, v]);
          now.i.push([c - u, e - v]);
          now.o.push([0, 0]);
          ((x = u), (y = v), (cx = c), (cy = e));
        },
        line = (u, v) => to(x, y, u, v, u, v);
      while (i < parts.length) {
        if (/[a-z]/i.test(parts[i])) cmd = parts[i++];
        const C = cmd.toUpperCase(),
          rel = cmd !== C,
          px = () => num() + (rel ? x : 0),
          py = () => num() + (rel ? y : 0);
        if (C === "M") {
          ((x = px()), (y = py()), (sx = x), (sy = y));
          start();
          cmd = rel ? "l" : "L";
        } else if (C === "L") line(px(), py());
        else if (C === "H") line(px(), y);
        else if (C === "V") line(x, py());
        else if (C === "C") to(px(), py(), px(), py(), px(), py());
        else if (C === "S") {
          const smoothly = /[CS]/.test(was);
          to(smoothly ? 2 * x - cx : x, smoothly ? 2 * y - cy : y, px(), py(), px(), py());
        } else if (C === "Q" || C === "T") {
          const again = /[QT]/.test(was),
            a = C === "Q" ? px() : again ? 2 * x - cx : x,
            b = C === "Q" ? py() : again ? 2 * y - cy : y,
            u = px(),
            v = py();
          to(x + ((a - x) * 2) / 3, y + ((b - y) * 2) / 3, u + ((a - u) * 2) / 3, v + ((b - v) * 2) / 3, u, v);
          ((cx = a), (cy = b));
        } else if (C === "A") {
          let rx = abs(num()),
            ry = abs(num());
          const r = (num() * PI) / 180,
            large = num(),
            sweep = num(),
            u = px(),
            v = py(),
            c = cos(r),
            s = sin(r),
            a = (c * (x - u) + s * (y - v)) / 2,
            b = (-s * (x - u) + c * (y - v)) / 2,
            grow = hypot(a / rx, b / ry);
          if (!rx || !ry) line(u, v);
          else if (a || b) {
            if (grow > 1) ((rx *= grow), (ry *= grow));
            const f = (large === sweep ? -1 : 1) * Math.sqrt(max(0, 1 / ((a / rx) ** 2 + (b / ry) ** 2) - 1)),
              p = (f * rx * b) / ry,
              q = (-f * ry * a) / rx,
              mx = c * p - s * q + (x + u) / 2,
              my = s * p + c * q + (y + v) / 2,
              from = Math.atan2((b - q) / ry, (a - p) / rx);
            let turn = Math.atan2((-b - q) / ry, (-a - p) / rx) - from;
            if (sweep && turn < 0) turn += 2 * PI;
            if (!sweep && turn > 0) turn -= 2 * PI;
            const n = ceil(abs(turn) / (PI / 2) - 1e-6),
              step = turn / n,
              h = (4 / 3) * tan(step / 4),
              on = (t) => [mx + rx * cos(t) * c - ry * sin(t) * s, my + rx * cos(t) * s + ry * sin(t) * c],
              way = (t) => [-rx * sin(t) * c - ry * cos(t) * s, -rx * sin(t) * s + ry * cos(t) * c];
            for (let k = 0; k < n; k++) {
              const t = from + k * step,
                e = k === n - 1 ? [u, v] : on(t + step),
                w0 = way(t),
                w1 = way(t + step);
              to(x + w0[0] * h, y + w0[1] * h, e[0] - w1[0] * h, e[1] - w1[1] * h, ...e);
            }
          }
        } else if (C === "Z") {
          if (now) now.c = true;
          ((x = sx), (y = sy), (now = null));
        } else throw Error("Unknown path: " + cmd);
        was = C;
      }
      return out;
    }
    function lottie(spec, { mood = "wave", back, fps = 30 } = {}) {
      const b = Dollop.build(spec, false, back),
        c = clip(mood, fps),
        n = c.poses.length,
        { nodes, leaves } = rig(b, [c], false),
        tidy = (v) => +v.toFixed(3),
        ink = (h) => [...[1, 3, 5].map((i) => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4)), 1],
        fixed = (k) => ({ a: 0, k });
      const moving = (rows, slack) => {
        const keep = thin(rows, slack),
          s = (i) => rows[i].map(tidy);
        if (keep.length === 1) return fixed(rows[0].length > 1 ? s(0) : s(0)[0]);
        const ease = (v) => ({ x: Array(rows[0].length).fill(v), y: Array(rows[0].length).fill(v) });
        return {
          a: 1,
          k: keep.map((i, k) => ({ t: i, s: s(i), ...(k < keep.length - 1 && { o: ease(0), i: ease(1) }) })),
        };
      };
      const base = { ddd: 0, sr: 1, ip: 0, op: n, st: 0, bm: 0 },
        none = { o: fixed(100), r: fixed(0), p: fixed([0, 0, 0]), a: fixed([0, 0, 0]), s: fixed([100, 100, 100]) };
      const joints = nodes.map((j, i) => {
        const rows = looped(j.tracks[0]),
          off = j.parent < 0 ? [-BOX[0], -BOX[1]] : [0, 0];
        return {
          ...base,
          ty: 3,
          nm: `${j.name} joint`,
          ind: i + 1,
          ...(j.parent >= 0 && { parent: j.parent + 1 }),
          ks: {
            o: fixed(0),
            a: fixed([...j.at.map(tidy), 0]),
            r: moving(
              rows.map(([r]) => [(r * 180) / PI]),
              [0.05],
            ),
            p: moving(
              rows.map(([, , , x, y]) => [j.at[0] + off[0] + x, j.at[1] + off[1] + y, 0]),
              [0.05, 0.05, 1],
            ),
            s: moving(
              rows.map(([, x, y]) => [x * 100, y * 100, 100]),
              [0.1, 0.1, 1],
            ),
          },
        };
      });
      const shapes = b.layers.flatMap((l, i) => {
        const seen = looped(c.poses).map((p) => (!l.eye || p.eye === l.eye ? 100 : 0));
        if (!seen.includes(100)) return [];
        const flips = seen.flatMap((s, k) => (!k || s !== seen[k - 1] ? [{ t: k, s: [s], h: 1 }] : [])),
          colour = fixed(ink(b.T[l.t])),
          wide = l.w || l.pad || l.bleed;
        return [
          {
            ...base,
            ty: 4,
            nm: l.g || "body",
            ind: nodes.length + i + 1,
            parent: leaves[i] + 1,
            ks: { ...none, o: flips.length > 1 ? { a: 1, k: flips } : fixed(seen[0]) },
            shapes: [
              {
                ty: "gr",
                nm: "shape",
                it: [
                  ...curves(l.d).map(({ c, ...o }) => ({
                    ty: "sh",
                    ks: fixed({
                      c,
                      ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.map((p) => p.map(tidy))])),
                    }),
                  })),
                  ...(wide ? [{ ty: "st", c: colour, o: fixed(100), w: fixed(wide), lc: 2, lj: 2 }] : []),
                  ...(l.w ? [] : [{ ty: "fl", c: colour, o: fixed(100), r: 1 }]),
                  { ty: "tr", ...none, p: fixed([0, 0]), a: fixed([0, 0]), s: fixed([100, 100]) },
                ],
              },
            ],
          },
        ];
      });
      return {
        v: "5.7.0",
        nm: `${b.spec.name || Dollop.CAST[b.spec.character].label}, ${mood}`,
        fr: +c.fps.toFixed(4),
        ip: 0,
        op: n,
        w: BOX[2],
        h: BOX[2],
        ddd: 0,
        assets: [],
        layers: [
          ...joints,
          ...shapes.reverse(),
          ...(back
            ? [{ ...base, ty: 1, nm: "background", ind: 9999, ks: none, sw: BOX[2], sh: BOX[2], sc: back }]
            : []),
        ],
      };
    }

    return { clip, glb, stl, gif, apng, video, animatedSvg, lottie };
  })(typeof Dollop !== "undefined" ? Dollop : require("./mascot.js"));
if (typeof module !== "undefined") module.exports = DollopExport;
