// Dollop logo: turns a logo into a mascot. Needs mascot.js; a page that only shows a mascot doesn't need this.
//   <script src="mascot.js"></script><script src="logo.js"></script>
//   const [best] = await DollopLogo.read(file); document.querySelector("dollop-mascot").spec = best.mascot;
// It works from the picture, not the file's code, so SVG, PNG, JPG and WebP all do, with gradients, strokes, text and cut-outs.
// Everything happens on the device: nothing is sent anywhere. `trace` also works in Node, on { data, width, height } in RGBA.
var DollopLogo =
  (typeof DollopLogo !== "undefined" && DollopLogo) ||
  ((Dollop) => {
    const { abs, max, min, hypot, exp, sqrt, round, floor, acos, PI } = Math,
      { clamp } = Dollop,
      pick = (a, f) => a.reduce((x, y) => (f(y) > f(x) ? y : x));

    // ---------- 1. which pixels belong together ----------
    // Neighbours that hardly differ are one area, so a gradient stays whole while a crisp edge cuts. Edge pixels then join the side they look most like.
    function areas({ data, width: w, height: h }, soft = 10) {
      const n = w * h,
        rgb = new Uint8Array(n * 3),
        alpha = new Uint8Array(n),
        area = new Int32Array(n).fill(-1),
        from = new Int32Array(n), // the pixel whose colour an edge pixel was compared with
        stack = new Int32Array(n);
      for (let k = 0; k < n; k++) {
        const a = (alpha[k] = data[k * 4 + 3]);
        for (let i = 0; i < 3; i++) rgb[k * 3 + i] = 255 + ((data[k * 4 + i] - 255) * a) / 255;
      }
      const gap = (a, b) =>
          max(
            abs(rgb[a * 3] - rgb[b * 3]),
            abs(rgb[a * 3 + 1] - rgb[b * 3 + 1]),
            abs(rgb[a * 3 + 2] - rgb[b * 3 + 2]),
            abs(alpha[a] - alpha[b]),
          ),
        beside = (k) => {
          const x = k % w;
          return [x ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w < n ? k + w : -1];
        };
      const calm = new Uint8Array(n);
      for (let k = 0; k < n; k++) {
        const x = k % w;
        calm[k] =
          (!x || gap(k, k - 1) <= soft) &&
          (x === w - 1 || gap(k, k + 1) <= soft) &&
          (k < w || gap(k, k - w) <= soft) &&
          (k + w >= n || gap(k, k + w) <= soft)
            ? 1
            : 0;
      }
      const list = [];
      for (let s = 0; s < n; s++) {
        if (!calm[s] || area[s] >= 0) continue;
        const id = list.length,
          sum = [0, 0, 0, 0];
        let top = 1,
          size = 0;
        stack[0] = s;
        area[s] = id;
        while (top) {
          const k = stack[--top];
          stack[n - ++size] = k; // the same array keeps what was visited, from the other end
          for (let i = 0; i < 3; i++) sum[i] += rgb[k * 3 + i];
          sum[3] += alpha[k];
          const x = k % w;
          for (let i = 0; i < 4; i++) {
            const q = i > 1 ? k + (i > 2 ? w : -w) : i ? (x < w - 1 ? k + 1 : -1) : x ? k - 1 : -1;
            if (q >= 0 && q < n && calm[q] && area[q] < 0 && gap(k, q) <= soft) {
              area[q] = id;
              stack[top++] = q;
            }
          }
        }
        const keep = size >= max(9, n * 0.00006);
        if (!keep) for (let i = 1; i <= size; i++) area[stack[n - i]] = -2;
        list.push({ size: keep ? size : 0, rgb: sum.slice(0, 3).map((v) => v / size), clear: sum[3] / size < 40 });
      }
      const due = new Uint8Array(n); // in line already
      let edge = [];
      for (let k = 0; k < n; k++) {
        from[k] = k;
        if (area[k] < 0 && beside(k).some((q) => q >= 0 && area[q] >= 0)) {
          due[k] = 1;
          edge.push(k);
        }
      }
      while (edge.length) {
        const found = [],
          next = [];
        for (const k of edge) {
          let best = -1,
            least = Infinity;
          for (const q of beside(k)) {
            if (q < 0 || area[q] < 0) continue;
            const d = gap(k, from[q]);
            if (d < least) [best, least] = [q, d];
          }
          found.push(k, area[best], from[best]);
        }
        for (let i = 0; i < found.length; i += 3) {
          area[found[i]] = found[i + 1];
          from[found[i]] = found[i + 2];
        }
        for (let i = 0; i < found.length; i += 3)
          for (const q of beside(found[i]))
            if (q >= 0 && area[q] < 0 && !due[q]) {
              due[q] = 1;
              next.push(q);
            }
        edge = next;
      }
      return { area, list };
    }

    const toHex = (c) =>
        "#" +
        c
          .map((v) =>
            round(clamp(v, 0, 255))
              .toString(16)
              .padStart(2, "0"),
          )
          .join(""),
      lab = (hex) => {
        const [L, c, h] = Dollop.lch(hex);
        return [L, c * Math.cos(h), c * Math.sin(h)];
      },
      apart = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
      whitish = (hex) => {
        const [L, c] = Dollop.lch(hex);
        return L > 0.93 && c < 0.03;
      };
    // The few colours it is really made of. ink: 0 is see-through, 1 and up are colours.
    function colours({ area, list }, most = 6) {
      const groups = [];
      list
        .map((a, i) => ({ ...a, i }))
        .filter((a) => a.size && !a.clear)
        .sort((a, b) => b.size - a.size)
        .forEach((a) => {
          const at = lab(toHex(a.rgb)),
            same = groups.find((g) => apart(g.at, at) < 0.06);
          if (same) {
            same.size += a.size;
            same.of.push(a.i);
          } else groups.push({ at, hex: toHex(a.rgb), size: a.size, of: [a.i] });
        });
      groups.sort((a, b) => b.size - a.size);
      const total = groups.reduce((t, g) => t + g.size, 0);
      while (groups.length > 1 && (groups.length > most || groups.at(-1).size < total * 0.002)) {
        const g = groups.pop(),
          to = groups.reduce((a, b) => (apart(b.at, g.at) < apart(a.at, g.at) ? b : a));
        to.of.push(...g.of);
        to.size += g.size;
        groups.sort((a, b) => b.size - a.size);
      }
      const of = new Uint8Array(list.length);
      groups.forEach((g, i) => g.of.forEach((a) => (of[a] = i + 1)));
      return { ink: Uint8Array.from(area, (a) => (a < 0 ? 0 : of[a])), inks: groups.map((g) => g.hex) };
    }

    // Everything of one ink that can be reached from the edge of the picture.
    function outside(ink, w, h, is) {
      const seen = new Uint8Array(w * h),
        stack = [],
        add = (k) => {
          if (!seen[k] && is(ink[k])) {
            seen[k] = 1;
            stack.push(k);
          }
        };
      for (let x = 0; x < w; x++) (add(x), add((h - 1) * w + x));
      for (let y = 0; y < h; y++) (add(y * w), add(y * w + w - 1));
      while (stack.length) {
        const k = stack.pop(),
          x = k % w;
        if (x) add(k - 1);
        if (x < w - 1) add(k + 1);
        if (k >= w) add(k - w);
        if (k + w < w * h) add(k + w);
      }
      return seen;
    }

    // Separate pieces: pixels side by side with the same label. 0 is left out.
    function pieces(label, w, h) {
      const of = new Int32Array(w * h).fill(-1),
        out = [];
      for (let s = 0; s < w * h; s++) {
        if (of[s] >= 0 || !label[s]) continue;
        const p = { size: 0, x: 0, y: 0, x0: w, x1: 0, y0: h, y1: 0, label: label[s] },
          stack = [s];
        of[s] = out.length;
        while (stack.length) {
          const k = stack.pop(),
            x = k % w,
            y = (k - x) / w;
          p.size++;
          p.x += x;
          p.y += y;
          p.x0 = min(p.x0, x);
          p.x1 = max(p.x1, x + 1);
          p.y0 = min(p.y0, y);
          p.y1 = max(p.y1, y + 1);
          for (const q of [x ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w])
            if (q >= 0 && q < w * h && of[q] < 0 && label[q] === label[s]) {
              of[q] = out.length;
              stack.push(q);
            }
        }
        p.x /= p.size;
        p.y /= p.size;
        out.push(p);
      }
      return { of, list: out };
    }
    // Some logos have eyes already: two small round spots, alike and level, inside one colour. Those become the mascot's own.
    function ownEyes(ink, w, h, air) {
      const HOLE = 255,
        { of, list } = pieces(
          ink.map((v, k) => v || (air[k] ? 0 : HOLE)),
          w,
          h,
        ),
        total = list.reduce((t, p) => t + p.size, 0),
        [left, right] = [min(...list.map((p) => p.x0)), max(...list.map((p) => p.x1))],
        [top, bottom] = [min(...list.map((p) => p.y0)), max(...list.map((p) => p.y1))],
        round = (p, a = p.x1 - p.x0, b = p.y1 - p.y0) => a / b > 0.5 && a / b < 1.7 && p.size / (a * b) > 0.68,
        // the one colour all round it
        around = (p) => {
          const x = floor(p.x),
            y = floor(p.y),
            l = [y * w + p.x0 - 3, y * w + p.x1 + 2, (p.y0 - 3) * w + x, (p.y1 + 2) * w + x].map((k) => ink[k] || 0);
          return l.every((v) => v === l[0]) ? l[0] : 0;
        },
        spots = list
          .map((p, i) => ({ ...p, i, on: around(p) }))
          .filter((p) => p.on && p.size > total * 0.0012 && p.size < total * 0.09 && round(p));
      for (const a of spots)
        for (const b of spots) {
          const far = b.x - a.x,
            r = sqrt((a.size + b.size) / 2 / PI),
            x = (a.x + b.x) / 2,
            y = (a.y + b.y) / 2;
          if (
            a.on !== b.on ||
            a.label !== b.label ||
            far < r * 2.4 ||
            far > (right - left) * 0.62 ||
            abs(a.y - b.y) > r * 0.5 ||
            min(a.size, b.size) / max(a.size, b.size) < 0.8 ||
            abs(x - (left + right) / 2) > (right - left) * 0.12 ||
            (y - top) / (bottom - top) > 0.68 ||
            // a third one like them means they are dots, not eyes
            spots.some((c) => c !== a && c !== b && min(c.size, a.size) / max(c.size, a.size) > 0.6)
          )
            continue;
          const smile = list.some(
            (p) =>
              p !== a &&
              around(p) === a.on &&
              abs(p.x - x) < r &&
              p.y > y + r &&
              p.y < y + r * 7 &&
              p.x1 - p.x0 > far * 0.5,
          );
          return { x, y, gap: far / 2, r, smile, ink: ink.map((v, k) => (of[k] === a.i || of[k] === b.i ? a.on : v)) };
        }
      return null;
    }
    // A symbol with a name beside or below it: only the symbol.
    function symbol(ink, w, h) {
      const { of, list } = pieces(
          ink.map((v) => (v ? 1 : 0)),
          w,
          h,
        ),
        big = list.filter((p) => p.size > 20);
      if (big.length < 4) return null;
      const side = max(
        max(...big.map((p) => p.x1)) - min(...big.map((p) => p.x0)),
        max(...big.map((p) => p.y1)) - min(...big.map((p) => p.y0)),
      );
      for (const [a, b, c, d] of [
        ["x0", "x1", "y0", "y1"],
        ["y0", "y1", "x0", "x1"],
      ]) {
        const row = [...big].sort((p, q) => p[a] - q[a]);
        let end = row[0][b];
        for (let i = 1; i < row.length; i++) {
          if (row[i][a] - end > side * 0.018 && row.length - i >= 3) {
            const [mark, name] = [row.slice(0, i), row.slice(i)],
              size = (l, u, v) => max(...l.map((p) => p[v])) - min(...l.map((p) => p[u])),
              long = size(mark, a, b),
              tall = size(mark, c, d),
              letters = name.reduce((t, p) => t + p.size, 0) / name.length,
              line = (min(...name.map((p) => p.y0)) + max(...name.map((p) => p.y1))) / 2;
            // a mark is one block, and much bigger than a letter; a name is a row of letters
            if (
              long / tall > 0.45 &&
              long / tall < 2.2 &&
              mark.reduce((t, p) => t + p.size, 0) > letters * 2.2 &&
              size(name, "x0", "x1") > size(name, "y0", "y1") * 1.8 &&
              name.filter((p) => p.y0 < line && p.y1 > line).length > name.length * 0.6 &&
              name.every((p) => p.x1 - p.x0 < size(name, "x0", "x1") * 0.45)
            ) {
              const mine = new Set(mark.map((p) => list.indexOf(p)));
              return ink.map((v, k) => (mine.has(of[k]) ? v : 0));
            }
          }
          end = max(end, row[i][b]);
        }
      }
      return null;
    }

    // ---------- 2. a clean outline ----------
    // Loops round a shape, with the shape always on the same side, so holes run the other way and stay open.
    function loops(on, w, h, least, blur = 1) {
      const W = w + 4,
        H = h + 4,
        v = new Float32Array(W * H);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) v[(y + 2) * W + x + 2] = on(y * w + x) ? 1 : 0;
      for (let n = 0; n < 4 * blur; n++) {
        const d = n % 2 ? W : 1,
          q = v.slice();
        for (let k = d; k < v.length - d; k++) v[k] = (q[k - d] + 2 * q[k] + q[k + d]) / 4;
      }
      const next = new Int32Array(2 * W * H).fill(-1),
        point = (e) => {
          const k = e >> 1,
            q = e & 1 ? k + W : k + 1,
            t = (0.5 - v[k]) / (v[q] - v[k]),
            x = (k % W) - 2 + 0.5,
            y = floor(k / W) - 2 + 0.5;
          return e & 1 ? [x, y + t] : [x + t, y];
        };
      const [T, R, B, L] = [0, 1, 2, 3],
        WAY = [
          [],
          [L, T],
          [T, R],
          [L, R],
          [R, B],
          [L, T, R, B],
          [T, B],
          [L, B],
          [B, L],
          [B, T],
          [T, R, B, L],
          [B, R],
          [R, L],
          [R, T],
          [T, L],
          [],
        ];
      for (let y = 0; y < H - 1; y++)
        for (let x = 0; x < W - 1; x++) {
          const k = y * W + x,
            way = WAY[(v[k] >= 0.5) + 2 * (v[k + 1] >= 0.5) + 4 * (v[k + W + 1] >= 0.5) + 8 * (v[k + W] >= 0.5)],
            side = [2 * k, 2 * (k + 1) + 1, 2 * (k + W), 2 * k + 1];
          for (let i = 0; i < way.length; i += 2) next[side[way[i]]] = side[way[i + 1]];
        }
      const out = [];
      for (let s = 0; s < next.length; s++) {
        if (next[s] < 0) continue;
        const p = [];
        let area = 0;
        for (let e = s; next[e] >= 0;) {
          const to = next[e];
          p.push(point(e));
          next[e] = -1;
          e = to;
        }
        p.forEach(([a, b], i) => {
          const [c, d] = p[(i + 1) % p.length];
          area += (a * d - c * b) / 2;
        });
        if (abs(area) >= least && p.length > 8) out.push(p);
      }
      return out;
    }

    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]],
      add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k],
      dot = (a, b) => a[0] * b[0] + a[1] * b[1],
      unit = (a) => {
        const l = hypot(...a) || 1;
        return [a[0] / l, a[1] / l];
      },
      off = (p, a, b) => {
        const d = unit(sub(b, a)),
          v = sub(p, a);
        return abs(v[0] * d[1] - v[1] * d[0]);
      };
    // One curve through many points, by least squares; where it strays too far, two (Schneider's method).
    function curve(p, t0, t1, slack, out) {
      const a = p[0],
        d = p.at(-1),
        n = p.length,
        far = hypot(...sub(d, a));
      if (n < 4 || far < 0.8) return out.push([add(a, t0, far / 3), add(d, t1, far / 3), d]);
      let u = [0];
      for (let i = 1; i < n; i++) u.push(u[i - 1] + hypot(...sub(p[i], p[i - 1])));
      u = u.map((v) => v / u[n - 1]);
      let b, c, worst, at;
      for (let turn = 0; turn < 5; turn++) {
        let c00 = 0,
          c01 = 0,
          c11 = 0,
          x0 = 0,
          x1 = 0;
        for (let i = 0; i < n; i++) {
          const t = u[i],
            s = 1 - t,
            b1 = 3 * t * s * s,
            b2 = 3 * t * t * s,
            A = [t0[0] * b1, t0[1] * b1],
            B = [t1[0] * b2, t1[1] * b2],
            rest = sub(p[i], add([a[0] * (s ** 3 + b1), a[1] * (s ** 3 + b1)], d, t ** 3 + b2));
          c00 += dot(A, A);
          c01 += dot(A, B);
          c11 += dot(B, B);
          x0 += dot(A, rest);
          x1 += dot(B, rest);
        }
        const det = c00 * c11 - c01 * c01;
        let l0 = det ? (x0 * c11 - x1 * c01) / det : 0,
          l1 = det ? (c00 * x1 - c01 * x0) / det : 0;
        if (l0 < far * 0.02 || l1 < far * 0.02 || l0 > far * 3 || l1 > far * 3) l0 = l1 = far / 3;
        b = add(a, t0, l0);
        c = add(d, t1, l1);
        worst = 0;
        at = n >> 1;
        const spot = (t) => {
          const s = 1 - t;
          return [0, 1].map((k) => s ** 3 * a[k] + 3 * t * s * s * b[k] + 3 * t * t * s * c[k] + t ** 3 * d[k]);
        };
        for (let i = 1; i < n - 1; i++) {
          const e = hypot(...sub(spot(u[i]), p[i]));
          if (e > worst) [worst, at] = [e, i];
        }
        if (worst < slack) return out.push([b, c, d]);
        if (worst > slack * 6) break;
        // slide each point's place along the curve closer to where the curve passes it
        u = u.map((t, i) => {
          const s = 1 - t,
            e = sub(spot(t), p[i]),
            d1 = [0, 1].map((k) => 3 * (s * s * (b[k] - a[k]) + 2 * s * t * (c[k] - b[k]) + t * t * (d[k] - c[k]))),
            d2 = [0, 1].map((k) => 6 * (s * (c[k] - 2 * b[k] + a[k]) + t * (d[k] - 2 * c[k] + b[k]))),
            low = dot(d1, d1) + dot(e, d2);
          return i && i < n - 1 && low ? clamp(t - dot(e, d1) / low, 0, 1) : t;
        });
      }
      at = clamp(at, 2, n - 3);
      const mid = unit(sub(p[max(0, at - 3)], p[min(n - 1, at + 3)]));
      curve(p.slice(0, at + 1), t0, mid, slack, out);
      curve(p.slice(at), [-mid[0], -mid[1]], t1, slack, out);
    }
    // A loop of pixels as corners, straight lines and curves.
    function trace1(p, slack) {
      const n = p.length,
        P = (i) => p[((i % n) + n) % n],
        reach = clamp(floor(n / 12), 2, 6),
        bend = p.map((q, i) => {
          const a = unit(sub(q, P(i - reach))),
            b = unit(sub(P(i + reach), q));
          return acos(clamp(dot(a, b), -1, 1));
        });
      let marks = [];
      for (let i = 0; i < n; i++) {
        if (bend[i] < 0.62) continue;
        let top = true;
        for (let j = 1; j <= reach && top; j++)
          top = bend[i] >= bend[(i + j) % n] && bend[i] > bend[(i - j + n) % n] - (j > 1 ? 0 : 1e-9);
        if (top) marks.push({ i, sharp: true });
      }
      // where a straight side meets a curve, so that rounded boxes keep both
      const long = max(14, n * 0.035);
      for (let i = 0; i < n;) {
        if (bend[i] >= 0.6) {
          i++;
          continue;
        }
        let j = i + 4;
        while (j - i < n && j < n + i) {
          let ok = true;
          const a = P(i),
            b = P(j + 3);
          for (let k = i + 1; k < j + 3 && ok; k += max(1, (j - i) >> 4)) ok = off(P(k), a, b) < 0.32;
          if (!ok) break;
          j += 3;
        }
        if (j - i >= long && j - i < n) {
          for (const k of [i, j])
            if (!marks.some((m) => min(abs(m.i - (k % n)), n - abs(m.i - (k % n))) < 6)) marks.push({ i: k % n });
          i = j;
        } else i += 2;
      }
      if (marks.length < 2) {
        // nothing to hold on to: start at the outermost points
        for (const f of [(q) => q[0], (q) => -q[0], (q) => q[1], (q) => -q[1]]) {
          let at = 0;
          p.forEach((q, i) => f(q) < f(p[at]) && (at = i));
          if (!marks.some((m) => min(abs(m.i - at), n - abs(m.i - at)) < 8)) marks.push({ i: at });
        }
      }
      marks.sort((a, b) => a.i - b.i);
      // smoothing wore the corners down; put each back where its two sides would meet
      for (const m of marks) {
        m.p = P(m.i);
        if (!m.sharp) {
          m.way = unit(sub(P(m.i + 4), P(m.i - 4)));
          continue;
        }
        const [a, b, c, d] = [P(m.i - 8), P(m.i - 3), P(m.i + 3), P(m.i + 8)],
          u = sub(b, a),
          v = sub(d, c),
          det = u[0] * v[1] - u[1] * v[0];
        if (abs(det) > 1e-3) {
          const w = sub(c, a),
            q = add(a, u, (w[0] * v[1] - w[1] * v[0]) / det);
          if (hypot(...sub(q, m.p)) < 3.2) m.p = q;
        }
      }
      const out = [marks[0].p];
      marks.forEach((m, k) => {
        const e = marks[(k + 1) % marks.length],
          last = e.i > m.i ? e.i : e.i + n,
          s = [];
        for (let i = m.i; i <= last; i++) s.push(P(i));
        if (m.sharp) s.splice(1, min(2, s.length - 2));
        if (e.sharp) s.splice(-3, min(2, s.length - 2));
        s[0] = m.p;
        s[s.length - 1] = e.p;
        if (s.every((q) => off(q, m.p, e.p) < slack * 0.75) || s.length < 4) return out.push([e.p]);
        const a = m.sharp ? unit(sub(s[min(4, s.length - 1)], s[0])) : m.way,
          b = e.sharp ? unit(sub(s[max(0, s.length - 5)], s.at(-1))) : [-e.way[0], -e.way[1]];
        curve(s, a, b, slack, out);
      });
      return out;
    }

    // ---------- 3. where a face fits ----------
    // How far every cell is from the nearest one that isn't `on` (Felzenszwalb and Huttenlocher).
    function distance(on, w, h) {
      const f = Float64Array.from({ length: w * h }, (_, k) => (on(k) ? 1e9 : 0)),
        line = (start, step, n) => {
          const v = [0],
            z = [-Infinity, Infinity],
            g = Array.from({ length: n }, (_, i) => f[start + i * step]);
          for (let q = 1, k = 0; q < n; q++) {
            let s;
            while ((s = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])) <= z[k]) k--;
            v[++k] = q;
            z[k] = s;
            z[k + 1] = Infinity;
          }
          for (let q = 0, k = 0; q < n; q++) {
            while (z[k + 1] < q) k++;
            f[start + q * step] = (q - v[k]) ** 2 + g[v[k]];
          }
        };
      for (let x = 0; x < w; x++) line(x, w, h);
      for (let y = 0; y < h; y++) line(y * w, 1, w);
      return f.map((v) => sqrt(v));
    }
    // What a logo closes in, or nearly does: its holes, and bays with a narrow way out.
    function hollows(ink, w, h) {
      const s = max(1, max(w, h) / 200),
        r = 26,
        W = floor(w / s) + 2 * r + 4,
        H = floor(h / s) + 2 * r + 4,
        on = new Uint8Array(W * H);
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          const x = floor((i - r - 2) * s),
            y = floor((j - r - 2) * s);
          on[j * W + i] = x >= 0 && y >= 0 && x < w && y < h && ink[y * w + x] ? 1 : 0;
        }
      const grown = distance((k) => !on[k], W, H),
        air = outside(
          Uint8Array.from(grown, (v) => (v <= r ? 1 : 0)),
          W,
          H,
          (v) => !v,
        ),
        back = distance((k) => !air[k], W, H);
      return ink.map((v, k) => {
        if (v) return 0;
        const x = (k % w) / s + r + 2,
          y = floor(k / w) / s + r + 2,
          i = floor(x),
          j = floor(y),
          a = x - i,
          b = y - j,
          q = j * W + i;
        return (back[q] * (1 - a) + back[q + 1] * a) * (1 - b) + (back[q + W] * (1 - a) + back[q + W + 1] * a) * b >
          r + 0.5
          ? 1
          : 0;
      });
    }
    // The best place: big eyes, a natural distance apart, a bit above the middle, room for a mouth, and as little as possible of the drawing covered.
    // only: the ink it has to be on. eyes: where they already are.
    function place(ink, w, h, box, inks, { only, eyes } = {}) {
      const [x0, y0, x1, y1] = box,
        bw = x1 - x0,
        bh = y1 - y0,
        u = Dollop.logoScale((240 * bw) / max(bw, bh), (240 * bh) / max(bw, bh)) * (240 / max(bw, bh)), // pixels to the size it is shown at
        cell = max(1, max(bw, bh) / 170),
        W = floor(bw / cell) + 3,
        H = floor(bh / cell) + 3,
        at = (i, j) => {
          const x = floor(x0 + (i - 0.5) * cell),
            y = floor(y0 + (j - 0.5) * cell);
          return x < 0 || y < 0 || x >= w || y >= h ? 0 : ink[y * w + x];
        },
        g = new Uint8Array(W * H);
      for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) g[j * W + i] = at(i, j);
      const px = u * cell, // one cell, in the units of the finished drawing
        room = distance((k) => g[k] > 0, W, H).map((v) => v * px),
        quiet = distance(
          (k) => {
            const x = k % W;
            return (
              g[k] &&
              (!x || g[k - 1] === g[k]) &&
              (x === W - 1 || g[k + 1] === g[k]) &&
              g[k - W] === g[k] &&
              g[k + W] === g[k]
            );
          },
          W,
          H,
        ).map((v) => v * px),
        cellAt = (x, y) => {
          const i = round(x / px),
            j = round(y / px);
          return i < 0 || j < 0 || i >= W || j >= H ? 0 : j * W + i;
        };
      const dark = [false, ...inks.map((c) => c === "c" || Dollop.contrast("#17181c", c) >= 4.2)]; // dark eyes show up on it
      let mass = 0,
        mx = 0,
        same = 0;
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++)
          if (g[j * W + i]) {
            mass++;
            mx += i;
            same += g[j * W + clamp(W - 1 - i, 0, W - 1)] > 0;
          }
      const even = same / mass > 0.95,
        middle = even ? ((W - 1) / 2) * px : (mx / mass) * px,
        tall = H * px,
        broad = W * px,
        bell = (v, wide) => exp(-((v / wide) ** 2));
      const rate = (x, y, r, gap) => {
        const l = cellAt(x - gap, y),
          q = cellAt(x + gap, y);
        if (room[l] < r * 1.25 + 1.5 || room[q] < r * 1.25 + 1.5) return 0;
        if (only && (g[l] !== only || g[q] !== only)) return 0;
        // two colours are fine as long as the same eyes show up on both
        const still = min(1, 0.3 + (0.7 * min(quiet[l], quiet[q])) / (r * 1.3)),
          clean = !only || still > 0.75,
          calm = clean * still * (g[l] === g[q] ? 1 : dark[g[l]] === dark[g[q]] ? 0.85 : 0.35),
          between = cellAt(x, y),
          bridge = (g[between] ? 1 : 0.86) * (quiet[between] > r * 0.4 || !g[between] ? 1 : 0.85),
          size = (r / 11) ** 1.1,
          far = gap / r - 2.7,
          drop = (y / tall - 0.42) / (y / tall < 0.42 ? 0.3 : 0.36);
        // how evenly the logo reaches to both sides of the face
        const sides = [-1, 1].map((s) => {
            let t = gap;
            while (t < broad && g[cellAt(x + s * t, y)]) t += px * 2;
            return t;
          }),
          level = bell((sides[0] - sides[1]) / (sides[0] + sides[1]), 0.75);
        let mouth = 0,
          fit = 0,
          my = 0;
        for (const k of [1, 0.75, 0.5]) {
          const m = (r / 10) * k,
            yy = y + r * (1.5 + k),
            spots = [
              [-14, 0],
              [0, 7],
              [14, 0],
              [0, -2],
            ].map(([a, b]) => cellAt(x + a * m, yy + b * m));
          if (spots.some((s) => room[s] < 3.2 * m + 1)) continue;
          const clear = spots.every((s) => quiet[s] > 2.5 * m);
          const good = (0.72 + 0.28 * k) * (clear ? 1 : 0.7);
          if (good > mouth) [mouth, fit, my] = [good, m, yy - y];
        }
        return {
          x,
          y,
          r,
          gap,
          my,
          fit,
          busy: still < 0.6 || dark[g[l]] !== dark[g[q]],
          score:
            size *
            calm *
            bridge *
            bell(far, far > 0 ? 2.6 : 1.1) *
            bell(drop, 1) *
            level *
            bell((x - middle) / broad, even ? 0.12 : 0.42) *
            (mouth || 0.55),
        };
      };
      let best = { score: 0 };
      const go = (xs, ys, rs, gs) => {
        for (const y of ys)
          for (const x of xs)
            for (const r of rs) {
              if (room[cellAt(x - r * 1.2, y)] < 0) continue;
              for (const k of gs) {
                const f = rate(x, y, r, r * k);
                if (f && f.score > best.score) best = f;
              }
            }
      };
      const range = (a, b, s) => Array.from({ length: max(1, floor((b - a) / s) + 1) }, (_, i) => a + i * s);
      go(
        even ? [middle] : range(0, broad, 3.5),
        range(4, tall, 3.5),
        [3, 4.2, 5.6, 7.2, 9, 11, 12.5],
        [1.7, 2.2, 2.7, 3.3, 4.2, 5.4, 7],
      );
      if (best.score) {
        const { x, y, r, gap } = best,
          k = gap / r;
        go(
          even ? [middle] : range(x - 3, x + 3, 1),
          range(y - 3, y + 3, 1),
          [0.9, 1, 1.1].map((v) => v * r),
          [0.88, 1, 1.12].map((v) => v * k),
        );
      }
      if (eyes) {
        const f = rate((eyes.x - x0) * u + px, (eyes.y - y0) * u + px, clamp(eyes.r * u, 4, 13), eyes.gap * u);
        if (f) best = { ...f, busy: false, score: max(f.score, 0.3) * 2 };
      }
      const back = 240 / max(bw, bh) / u; // to the logo's own 240 units
      return {
        score: best.score,
        busy: best.busy,
        face: best.score
          ? [
              (best.x - px) * back,
              (best.y - px) * back,
              best.gap * back,
              best.r * back,
              (best.my || best.r * 2.5) * back,
              (best.fit || best.r / 14) * 100 * back,
            ]
          : [120, 90, 28, 10, 25, 100],
        mouth: best.fit > 0 && !eyes?.smile,
      };
    }

    // ---------- 4. all of it as text ----------
    // ink: a colour for each pixel. inks: what those colours are, as #rrggbb, or "c" for the pale one that follows the mascot.
    function write(ink, inks, w, h, where, blur = 1) {
      const size = Array(inks.length + 1).fill(0);
      let x0 = w,
        y0 = h,
        x1 = 0,
        y1 = 0;
      for (let k = 0; k < w * h; k++)
        if (ink[k]) {
          size[ink[k]]++;
          x0 = min(x0, k % w);
          x1 = max(x1, (k % w) + 1);
          y0 = min(y0, floor(k / w));
          y1 = max(y1, floor(k / w) + 1);
        }
      if (x1 - x0 < 12 || y1 - y0 < 12) return null;
      const total = size.reduce((a, b) => a + b),
        used = size.map((_, i) => i).filter((i) => i && size[i]),
        // the body takes the biggest real colour; white and pale parts go on top of it
        weight = (i) => size[i] * (inks[i - 1] === "c" ? 0.001 : whitish(inks[i - 1]) ? 0.3 : 1),
        body = pick(used, weight),
        order = [body, ...used.filter((i) => i !== body).sort((a, b) => size[b] - size[a])],
        rank = new Int8Array(inks.length + 1).fill(-1);
      order.forEach((i, r) => (rank[i] = r));
      const s = 240 / max(x1 - x0, y1 - y0),
        num = (p) => Dollop.number((p[0] - x0) * s) + Dollop.number((p[1] - y0) * s),
        spot = place(ink, w, h, [x0, y0, x1, y1], inks, where),
        // where another colour makes the outer edge, the body stops just short of it, or it would show as a hairline
        deep = (k, by) => {
          const x = k % w;
          return x >= by && x < w - by && ink[k - by] && ink[k + by] && ink[k - by * w] && ink[k + by * w];
        };
      let text = "";
      for (const slack of [0.5, 0.8, 1.3, 2.1, 3.4, 5.5].slice(blur > 1 ? 1 : 0)) {
        const parts = [];
        order.forEach((i, r) => {
          // each layer also lies under the ones after it, so no gap can open between two colours
          const l = loops(
            (k) => rank[ink[k]] >= r && (r || !rank[ink[k]] || deep(k, floor(2 + slack))),
            w,
            h,
            max(6, total * 0.0004 * slack),
            blur,
          );
          if (!l.length) return;
          const d = l.map((p) => {
            const [first, ...rest] = trace1(p, slack);
            let was = "";
            return (
              num(first) +
              rest
                .map((c) => {
                  const kind = c.length === 1 ? "L" : "C",
                    t = (kind === was ? "" : kind) + c.map(num).join("");
                  was = kind;
                  return t;
                })
                .join("")
            );
          });
          parts.push(inks[i - 1].replace("#", "") + "." + d.join("-"));
        });
        text = [spot.face.map(Dollop.number).join(""), ...parts].join(".");
        if (text.length < 6000) break;
      }
      return {
        text,
        color: inks[body - 1],
        second: order
          .slice(1)
          .map((i) => inks[i - 1])
          .find((c) => c !== "c" && !whitish(c)),
        ...spot,
      };
    }

    // ---------- 5. what it could become ----------
    // Best first. Each: a name for the choice and the finished mascot. color: for a logo that is only white.
    function trace(picture, { color = "#2f5bff" } = {}) {
      const { width: w, height: h } = picture,
        blur = clamp(round(6 / (picture.soft || 10)), 1, 4), // an enlarged picture has coarse edges
        found = colours(areas(picture, picture.soft));
      let { ink } = found;
      const { inks } = found;
      if (!inks.length) throw Error("That picture is empty.");
      // A picture without see-through parts stands on something: take that away.
      const rim = [];
      for (let x = 0; x < w; x++) rim.push(ink[x], ink[(h - 1) * w + x]);
      for (let y = 0; y < h; y++) rim.push(ink[y * w], ink[y * w + w - 1]);
      const ground = pick([...new Set(rim)], (i) => rim.filter((v) => v === i).length),
        without = (i, from = ink) => {
          const gone = outside(from, w, h, (v) => v === i || !v);
          return from.map((v, k) => (gone[k] ? 0 : v));
        },
        count = (l) => l.reduce((t, v) => t + (v > 0), 0),
        made = [];
      let tile = 0;
      const corners = [ink[0], ink[w - 1], ink[(h - 1) * w], ink[w * h - 1]].filter((v) => v === ground).length;
      if (ground && (corners > 2 || rim.filter((v) => v === ground).length > rim.length * 0.85)) {
        const rest = without(ground);
        if (count(rest) > w * h * 0.004) {
          if (whitish(inks[ground - 1]) || Dollop.light(inks[ground - 1]) < 0.02) ink = rest;
          else {
            // a full square of colour, like an app icon: round its corners
            tile = ground;
            const r = min(w, h) * 0.22;
            ink = ink.map((v, k) => {
              const x = (k % w) + 0.5,
                y = floor(k / w) + 0.5,
                dx = max(r - x, x - (w - r), 0),
                dy = max(r - y, y - (h - r), 0);
              return dx && dy && hypot(dx, dy) > r ? 0 : v;
            });
          }
        }
      }
      // a logo that is only white is for dark pages: give it a colour
      const tinted = (i, list, tint) => {
        const seen = new Set(i);
        return [...seen].every((v) => !v || whitish(list[v - 1])) ? list.map((c) => (whitish(c) ? tint : c)) : list;
      };
      const offer = (name, i, list, { where, part = 1 } = {}) => {
        const t = write(i, list, w, h, where, blur);
        if (t && Dollop.pack({ logo: t.text })) made.push({ name, ...t, score: t.score * part });
      };
      const alone = tile ? null : symbol(ink, w, h),
        every = ink;
      if (alone) ink = alone;
      const total = count(ink),
        air = outside(ink, w, h, (v) => !v),
        eyes = ownEyes(ink, w, h, air),
        list = tinted(ink, inks, color);
      offer(alone ? "Without the name" : "Whole logo", eyes ? eyes.ink : ink, list, { where: { eyes } });
      const plain = alone || eyes ? write(every, tinted(every, inks, color), w, h, undefined, blur) : made[0];
      if (alone) offer("Whole logo", every, tinted(every, inks, color), { part: 0.5 });

      if (!eyes) {
        // the sign on a plain background shape, by itself
        const sizes = inks.map((_, i) => ink.reduce((t, v) => t + (v === i + 1), 0)),
          big = tile || sizes.indexOf(max(...sizes)) + 1;
        let round = 0,
          other = 0;
        for (let k = 0; k < w * h; k++)
          if (ink[k] && (k < w || k + w >= w * h || air[k - w] || air[k + w] || air[k - 1] || air[k + 1]))
            ink[k] === big ? round++ : other++;
        const sign = ink.map((v) => (v === big ? 0 : v)),
          left = count(sign);
        if (round > other * 12 && left > total * 0.06) offer("Just the sign", sign, tinted(sign, inks, inks[big - 1]));
        // hollow parts filled in, so that a ring has somewhere to put a face
        const inner = hollows(ink, w, h),
          pale = inks.length + 1;
        if (count(inner) > total * 0.08)
          offer(
            "Filled in",
            ink.map((v, k) => v || (inner[k] ? pale : 0)),
            [...list, "c"],
            { where: { only: pale } },
          );
      }

      const good = made.sort((a, b) => b.score - a.score),
        whole = good.find((m) => m.name === (alone ? "Without the name" : "Whole logo"));
      // the logo as it is comes first unless another is clearly better at having a face
      if (whole && whole !== good[0] && whole.score > good[0].score * 0.72)
        good.sort((a, b) => (b === whole) - (a === whole));
      const out = good
        .filter((m, i) => m.score > good[0].score * 0.3 && m.score > 0.06)
        .map((m) => ({
          name: m.name,
          score: m.score,
          mascot: Dollop.clean({
            character: "own",
            color: m.color,
            parts: {
              logo: m.text,
              mouth: m.mouth ? "smile" : "none",
              mask: m.busy ? "discs" : "none",
              feet: "shoes",
              colors: [m.second || ""],
            },
          }),
        }));
      // too thin, or a word: a mascot wears it instead
      const flat = whole || good[0];
      if (flat)
        out[out.length && out[0].score > 0.22 ? "push" : "unshift"]({
          name: "On its chest",
          score: 0.22,
          mascot: Dollop.clean({
            character: "own",
            color: flat.color,
            parts: {
              shape: "gumdrop",
              eyes: { pos: -44 },
              mouth: { type: "smile", pos: 22, size: 85 },
              ears: "bear",
              mark: "logo",
              logo: (plain || flat).text,
            },
          }),
        });
      if (!out.length) throw Error("There isn't enough in that picture to work with.");
      return out;
    }

    // ---------- 6. from a file (browser only) ----------
    const SIZE = 640,
      canvas = (w, h) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        return c.getContext("2d", { willReadFrequently: true });
      };
    // An SVG in an <img> can't run scripts or fetch anything. Browsers disagree about one without a size, so it is given one.
    async function open(file) {
      let blob = file;
      const drawn = /svg/.test(file.type) || /\.svg$/i.test(file.name || "");
      if (drawn) {
        const doc = new DOMParser().parseFromString(await file.text(), "image/svg+xml"),
          svg = doc.documentElement;
        if (svg.nodeName !== "svg" || doc.querySelector("parsererror")) throw Error("That SVG can't be read.");
        const box = (svg.getAttribute("viewBox") || "").split(/[\s,]+/).map(Number),
          own = ["width", "height"].map((k) =>
            /%/.test(svg.getAttribute(k) || "%") ? 0 : parseFloat(svg.getAttribute(k)),
          ),
          [w, h] =
            box.length === 4 && box[2] > 0 && box[3] > 0 ? box.slice(2) : own[0] > 0 && own[1] > 0 ? own : [300, 300],
          k = SIZE / max(w, h);
        if (box.length !== 4) svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
        svg.setAttribute("width", w * k);
        svg.setAttribute("height", h * k);
        blob = new Blob([new XMLSerializer().serializeToString(doc)], { type: "image/svg+xml" });
      }
      const url = URL.createObjectURL(blob),
        img = new Image();
      try {
        img.src = url;
        await img.decode();
      } catch {
        throw Error("That file isn't a picture this browser can open.");
      } finally {
        URL.revokeObjectURL(url);
      }
      return { img, drawn };
    }
    async function read(file, options) {
      if (file.size > 20e6) throw Error("That file is over 20 MB. A smaller one will do.");
      const { img, drawn } = await open(file),
        w = img.naturalWidth,
        h = img.naturalHeight,
        shot = (x, y, bw, bh, k) => {
          const c = canvas(max(1, round(bw * k)), max(1, round(bh * k)));
          c.imageSmoothingQuality = "high";
          c.drawImage(img, -x * k, -y * k, w * k, h * k);
          return c.getImageData(0, 0, c.canvas.width, c.canvas.height);
        };
      // a small look first, to leave out empty space around it
      const k0 = min(1, 300 / max(w, h)),
        a = shot(0, 0, w, h, k0);
      let [x0, y0, x1, y1] = [a.width, a.height, 0, 0];
      for (let i = 3; i < a.data.length; i += 4)
        if (a.data[i] > 12) {
          const p = i >> 2,
            x = p % a.width,
            y = floor(p / a.width);
          x0 = min(x0, x);
          x1 = max(x1, x + 1);
          y0 = min(y0, y);
          y1 = max(y1, y + 1);
        }
      if (x1 <= x0) throw Error("That picture is empty.");
      const [bx, by, cx, cy] = [
          max(0, x0 - 1) / k0,
          max(0, y0 - 1) / k0,
          min(a.width, x1 + 1) / k0,
          min(a.height, y1 + 1) / k0,
        ],
        // small pictures are enlarged, which softens their edges, so less of a step counts as one
        k = SIZE / max(cx - bx, cy - by),
        big = drawn ? k : min(k, 6),
        data = shot(bx, by, cx - bx, cy - by, big);
      return trace(
        { data: data.data, width: data.width, height: data.height, soft: drawn || big <= 1 ? 10 : max(2, 10 / big) },
        options,
      );
    }

    return { read, trace };
  })(typeof Dollop !== "undefined" ? Dollop : require("./mascot.js"));
if (typeof module !== "undefined") module.exports = DollopLogo;
