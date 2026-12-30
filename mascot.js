// Dollop mascots: one vector drawing per character, shown flat or in 3D, in your colour, on any page.
//   <script src="mascot.js"></script>
//   <dollop-mascot character="cat" color="#2f5bff"></dollop-mascot>
// One file, nothing else is fetched and nothing is sent anywhere. In Node: require("./mascot.js").svg({ character: "cat" }).
// The first copy on a page stays, so the same lines can be pasted twice.
var Dollop =
  (typeof Dollop !== "undefined" && Dollop) ||
  (() => {
    const { sin, cos, abs, max, min, PI, exp, sqrt, round, hypot } = Math,
      clamp = (v, a, b) => max(a, min(b, v)),
      n1 = (v) => +v.toFixed(1),
      n2 = (v) => +v.toFixed(2);

    // ---------- colour: everything comes from the one brand colour ----------
    const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4),
      gam = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255),
      light = (h) => {
        const [r, g, b] = rgb(h).map(lin);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      },
      contrast = (a, b) => {
        const x = light(a) + 0.05,
          y = light(b) + 0.05;
        return max(x, y) / min(x, y);
      };
    function lch(h) {
      const [r, g, b] = rgb(h).map(lin),
        l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b),
        m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b),
        s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b),
        A = 1.978 * l - 2.4286 * m + 0.4506 * s,
        B = 0.0259 * l + 0.7828 * m - 0.8087 * s;
      return [0.2105 * l + 0.7936 * m - 0.0041 * s, hypot(A, B), Math.atan2(B, A)];
    }
    function hex(L, c, h) {
      for (; ; c *= 0.94) {
        const A = c * cos(h),
          B = c * sin(h),
          l = (L + 0.3963 * A + 0.2158 * B) ** 3,
          m = (L - 0.1056 * A - 0.0639 * B) ** 3,
          s = (L - 0.0895 * A - 1.2915 * B) ** 3,
          v = [
            4.0767 * l - 3.3077 * m + 0.231 * s,
            -1.2684 * l + 2.6098 * m - 0.3413 * s,
            -0.0042 * l - 0.7034 * m + 1.7076 * s,
          ];
        if (c < 0.002 || v.every((x) => x > -0.002 && x < 1.002))
          return (
            "#" +
            v
              .map((x) =>
                round(clamp(gam(clamp(x, 0, 1)), 0, 1) * 255)
                  .toString(16)
                  .padStart(2, "0"),
              )
              .join("")
          );
      }
    }
    // a: body. b: the parts that need to stand apart from it. c: face and belly. k: ink. p: the one warm accent.
    const LOOKS = ["solid", "light", "dark"];
    function tones(color, look, on) {
      const [L, c, h] = lch(color),
        k = hex(0.2, min(c, 0.035), h),
        warm = h > 0.3 && h < 1.9 && c > 0.06,
        p = warm && h > 1.25 ? hex(0.7, 0.18, 0.85) : hex(0.83, 0.16, 1.42);
      const apart = (x) => {
        if (!on || contrast(x, on) > 1.35) return x;
        const [l, c2, h2] = lch(x);
        return hex(l > 0.6 ? l - 0.2 : l + 0.22, c2, h2);
      }; // on: the background, so an accent in that colour is not lost on it
      if (look === "light")
        return { a: hex(0.905, min(c * 0.3, 0.05), h), b: apart(color), c: "#ffffff", k, p, d: "#ffffff", e: k };
      if (look === "dark") {
        const [d, e] = h > -0.4 && h < 2.4 ? [0.012, 4.6] : [min(c, 0.045), h],
          a = hex(0.28, d, e),
          b = apart(L < 0.45 ? hex(0.62, max(c, 0.02), h) : color);
        return { a, b, c: b, k: hex(0.18, d, e), p, d: a, e: b };
      }
      const pale = hex(0.965, min(c, 0.022), h);
      return { a: color, b: L < 0.42 ? hex(L + 0.14, c, h) : hex(L - 0.1, c * 0.88, h), c: pale, k, p, d: pale, e: k };
    }

    // ---------- drawing: a 240 by 240 grid, standing on y = 224, centred on x = 120 ----------
    const E = (x, y, rx, ry = rx) =>
      `M${n1(x - rx)} ${n1(y)}a${n1(rx)} ${n1(ry)} 0 1 1 ${n1(2 * rx)} 0a${n1(rx)} ${n1(ry)} 0 1 1 ${n1(-2 * rx)} 0Z`;
    const R = (x, y, w, h, r) =>
      `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
    // A soft four-point form: widest at y, reaching up and down by different amounts. k: 0.55 is an ellipse, 0.8 nearly a square.
    const F = (x, y, rx, up, dn, ku = 0.6, kd = ku) =>
      `M${n1(x - rx)} ${n1(y)}C${n1(x - rx)} ${n1(y - up * ku)} ${n1(x - rx * ku)} ${n1(y - up)} ${n1(x)} ${n1(y - up)}S${n1(x + rx)} ${n1(y - up * ku)} ${n1(x + rx)} ${n1(y)}S${n1(x + rx * kd)} ${n1(y + dn)} ${n1(x)} ${n1(y + dn)}S${n1(x - rx)} ${n1(y + dn * kd)} ${n1(x - rx)} ${n1(y)}Z`;
    const hole = (x, y, r) => `M${n1(x + r)} ${y}a${r} ${r} 0 1 0 ${-2 * r} 0a${r} ${r} 0 1 0 ${2 * r} 0Z`;
    // Circles round a centre (wool, petals, a mane); a star or a ball of spikes.
    const ring = (x, y, R, r, n, a = 0) =>
      Array.from({ length: n }, (_, i) =>
        E(x + R * cos(a + (i * 2 * PI) / n), y + R * sin(a + (i * 2 * PI) / n), r),
      ).join("");
    const burst = (x, y, r, R, n, a = -PI / 2) =>
        `M${Array.from({ length: 2 * n }, (_, i) => {
          const q = i % 2 ? r : R,
            t = a + (i * PI) / n;
          return `${n1(x + q * cos(t))} ${n1(y + q * sin(t))}`;
        }).join("L")}Z`,
      star = (x, y, R, r) => burst(x, y, r, R, 5);
    const both = (f) => [-1, 1].flatMap((s) => f(s, (dx) => n1(120 + s * dx), s < 0 ? "L" : "R"));
    // A layer: group it moves with, tone, path, and options. w: a line this thick. pad: rounds the corners by this much. on: lies on the surface below. z, fat: 3D only.
    const layer = (g, t, d, o = {}) => ({ g, t, d, ...o });
    const feet = (t = "a", gap = 24, w = 28, top = 192) =>
      both((s, x) => [layer("", t, R(n1(120 + s * gap - w / 2), top, w, 224 - top, 13), { z: 4 })]);
    const arms = (x0, y0, t = "a", w = 21, out = 17, len = 40) =>
      both((s, x, k) => [
        layer("arm" + k, t, `M${x(x0)} ${y0}Q${x(x0 + out)} ${n1(y0 + len * 0.3)} ${x(x0 + out)} ${y0 + len}`, {
          w,
          at: [x(x0), y0],
        }),
      ]);
    const torso = (o = {}) => [
      ...arms(33, 170, o.arm || "b", 19, 17, 32),
      layer("", "a", F(120, 186, 43, 44, 33, 0.6, 0.72), { fat: 0.65 }),
      ...(o.belly === false ? [] : [layer("", "c", F(120, 191, 26, 25, 20, 0.6, 0.7), { on: 1 })]),
      ...both((s, x) => [layer("", o.feet || "a", E(x(21), 214, 19, 10), { z: 20 })]),
    ];
    const ear = (d, at, k, t = "a", o = {}) => layer("ear" + k, t, d, { at, z: -6, ...o });

    // Each character: the drawing, where the eyes go and on which tone, and what it suits.
    const CAST = {
      dot: {
        label: "Dot",
        kind: "shape",
        color: "#ff6a3d",
        also: "blob circle",
        suits: "app startup saas software ai general anything platform tool",
        draw: () => ({
          eyes: [27, 116, "a", 10],
          head: [120, 48, 74, 116],
          top: [...feet("a", 28, 30), ...arms(68, 116, "a", 21, 27, 30), layer("", "a", F(120, 126, 74, 78, 78, 0.8))],
        }),
      },
      bubble: {
        label: "Bubble",
        kind: "shape",
        color: "#1f9bd8",
        also: "speech talk",
        suits: "chat support message help community social talk customer service call contact news marketing",
        draw: () => ({
          eyes: [28, 112, "a", 10],
          head: [120, 42, 86, 112],
          top: [
            ...arms(80, 112, "a", 21, 24, 30),
            layer("", "a", F(120, 112, 84, 66, 66, 0.8) + "M62 150L122 172Q98 208 58 216Q66 190 62 150Z", { pad: 8 }),
          ],
        }),
      },
      spark: {
        label: "Spark",
        kind: "shape",
        color: "#8b5cf6",
        also: "sparkle star twinkle",
        suits: "ai assistant magic automation creative generate idea agent new",
        draw: () => ({
          eyes: [19, 122, "a", 9],
          head: [120, 40, 44, 122],
          top: [
            layer(
              "",
              "a",
              "M120 38C128 92 150 114 204 122C150 130 128 152 120 206C112 152 90 130 36 122C90 114 112 92 120 38Z",
              { pad: 26, fat: 1.2 },
            ),
            layer(
              "tail",
              "p",
              "M196 34C198 48 204 54 218 56C204 58 198 64 196 78C194 64 188 58 174 56C188 54 194 48 196 34Z",
              { pad: 7, at: [196, 56], z: 6 },
            ),
          ],
        }),
      },
      shield: {
        label: "Shield",
        kind: "thing",
        color: "#2563c9",
        also: "guard badge",
        suits: "security insurance bank finance law privacy protect legal compliance password vpn trust",
        draw: () => ({
          eyes: [27, 108, "a", 10],
          head: [120, 42, 72, 104],
          top: [
            ...feet("b", 21, 26, 188),
            ...arms(64, 116, "b"),
            layer(
              "",
              "a",
              "M120 42C140 54 164 60 192 60C196 130 176 176 120 206C64 176 44 130 48 60C76 60 100 54 120 42Z",
              { pad: 12, fat: 0.8 },
            ),
            layer("", "b", "M120 36C140 48 164 54 197 54C201 130 180 180 120 212Z", { on: 1, puff: 1.5 }),
          ],
        }),
      },
      cloud: {
        label: "Cloud",
        kind: "nature",
        color: "#4aa3e8",
        also: "sky",
        suits: "cloud hosting storage backup weather server data devops sync travel sleep",
        draw: () => ({
          eyes: [26, 138, "a", 10],
          head: [120, 52, 60, 118],
          top: [
            ...feet("b", 26, 26, 170),
            layer(
              "",
              "a",
              E(66, 146, 40) +
                E(178, 150, 36) +
                E(154, 108, 42) +
                E(102, 104, 52) +
                R(58, 120, 124, 68, 20) +
                R(40, 150, 164, 38, 18),
              {},
            ),
          ],
        }),
      },
      bag: {
        label: "Bag",
        kind: "thing",
        color: "#d6407e",
        also: "shopping purse handbag",
        suits: "shop store ecommerce retail fashion buy market delivery order gift",
        draw: () => ({
          eyes: [27, 134, "a", 10],
          head: [120, 80, 66, 130],
          top: [
            ...feet("b", 28, 26),
            ...arms(66, 132, "a", 20, 25, 28),
            layer("", "b", "M88 96V74C88 32 152 32 152 74V96", { w: 14, z: -10 }),
            layer("", "a", "M62 84H178L190 190Q190 200 180 200H60Q50 200 50 190Z", { pad: 14, fat: 0.7 }),
          ],
        }),
      },
      mug: {
        label: "Mug",
        kind: "thing",
        color: "#0f8f83",
        also: "cup coffee tea",
        suits: "coffee cafe tea restaurant food kitchen bakery breakfast drink bar work",
        draw: () => ({
          eyes: [26, 136, "a", 10],
          head: [112, 78, 62, 130],
          cx: 112,
          top: [
            ...both((s) => [layer("", "b", R(n1(112 + s * 28 - 13), 194, 26, 30, 13), { z: 4 })]),
            layer("", "a", "M166 112H180C214 112 214 168 180 168H166", { w: 18, z: -4 }),
            layer("armL", "a", "M54 136Q36 148 38 176", { w: 20, at: [54, 136] }),
            layer("", "a", "M56 90H168V178Q168 204 142 204H82Q56 204 56 178Z", { pad: 12, fat: 0.8 }),
            layer("", "c", R(62, 82, 100, 16, 8), { on: 1 }),
            layer("tail", "b", "M100 62C88 50 110 42 98 28M126 62C114 50 136 42 124 28", { w: 9, at: [112, 66] }),
          ],
        }),
      },
      sprout: {
        label: "Sprout",
        kind: "nature",
        color: "#57a639",
        also: "plant leaf seedling seed",
        suits: "plant garden green eco farm food health climate energy grow invest money organic wellness",
        draw: () => ({
          eyes: [26, 136, "a", 10],
          head: [120, 80, 66, 134],
          top: [
            ...feet("a", 26, 28),
            ...arms(66, 134, "a", 20, 24, 30),
            layer("earL", "b", "M119 84C116 60 100 44 66 44C68 74 88 86 119 84Z", { pad: 6, at: [120, 84], z: 6 }),
            layer("earR", "b", "M121 84C122 52 142 28 180 26C182 62 158 86 121 84Z", { pad: 6, at: [120, 84], z: 2 }),
            layer("", "a", F(120, 142, 70, 62, 66, 0.72, 0.76)),
          ],
        }),
      },
      bot: {
        label: "Bot",
        kind: "thing",
        color: "#4f5fe0",
        also: "robot android machine",
        suits: "ai robot bot automation developer code software api data agent engineering tech",
        draw: () => ({
          eyes: [25, 104, "k", 10],
          head: [120, 52, 78, 104],
          neck: 164,
          top: [
            ...both((s, x) => [layer("", "b", R(n1(120 + s * 20 - 12), 196, 24, 28, 11), { z: 4 })]),
            ...arms(34, 172, "b", 18, 17, 30),
            layer("", "a", R(80, 150, 80, 60, 24), { fat: 0.8 }),
            layer("earL", "b", "M120 56V32", { w: 9, at: [120, 56], z: 0 }),
            layer("earL", "p", E(120, 28, 11), { at: [120, 56] }),
            ...both((s, x) => [layer("head", "b", R(s < 0 ? 32 : 192, 88, 16, 34, 8), { z: 0 })]),
            layer("head", "a", R(42, 50, 156, 108, 38), { fat: 0.75 }),
            layer("head", "k", R(58, 68, 124, 72, 26), { on: 1, gloss: 1 }),
          ],
        }),
      },
      fox: {
        label: "Fox",
        hidden: true,
        suits: "",
        draw: () => ({
          eyes: [33, 99, "a", 9],
          head: [120, 52, 74, 104],
          neck: 160,
          top: [
            layer("tail", "a", "M150 206C196 214 226 180 210 126C196 150 176 158 160 172Z", {
              pad: 16,
              at: [150, 200],
              z: -26,
            }),
            layer(
              "tail",
              "c",
              "M219 158C223 144 220 132 212 119Q207 116 203 122C195 137 187 145 176 151C190 164 206 166 219 158Z",
              { at: [150, 200], on: 1 },
            ),
            ...torso({ arm: "b", feet: "b" }),
            ...both((s, x, k) => [
              ear(`M${x(66)} 88L${x(62)} 38L${x(24)} 62Z`, [x(44), 72], k, "a", { pad: 16 }),
              ear(`M${x(58)} 72L${x(56)} 50L${x(39)} 61Z`, [x(44), 72], k, "b", { pad: 7, on: 1 }),
            ]),
            layer(
              "head",
              "a",
              "M120 54C164 54 192 78 196 110C190 142 156 166 120 166C84 166 50 142 44 110C48 78 76 54 120 54Z",
              { fat: 0.75 },
            ),
            layer(
              "head",
              "c",
              "M120 166C84 166 50 142 44 110C74 104 106 116 120 142C134 116 166 104 196 110C190 142 156 166 120 166Z",
              { on: 1, bleed: 1.6 },
            ),
            layer("face", "k", F(120, 146, 10, 6, 9, 0.7, 0.5), { on: 1, gloss: 1 }),
          ],
        }),
      },
      cat: {
        label: "Cat",
        kind: "animal",
        color: "#ee7a2e",
        also: "kitten kitty feline",
        suits: "pet home developer code design music calm independent night studio",
        draw: () => ({
          eyes: [32, 110, "a", 10],
          head: [120, 54, 74, 110],
          neck: 160,
          top: [
            layer("tail", "b", "M152 204C204 214 212 176 196 146", { w: 19, at: [152, 204], z: -22 }),
            ...torso({ belly: false }),
            ...both((s, x, k) => [
              ear(`M${x(66)} 96L${x(62)} 44L${x(22)} 62Z`, [x(44), 76], k, "a", { pad: 14 }),
              ear(`M${x(57)} 74L${x(56)} 56L${x(40)} 63Z`, [x(44), 76], k, "b", { pad: 7, on: 1 }),
            ]),
            layer("head", "a", F(120, 112, 77, 56, 52, 0.72, 0.68), { fat: 0.75 }),
            layer("head", "b", "M120 60V78M100 62V72M140 62V72", { w: 9, on: 1, thin: 1 }),
            layer("face", "p", "M114 128H126L120 134Z", { pad: 6, on: 1 }),
          ],
        }),
      },
      bear: {
        label: "Bear",
        kind: "animal",
        color: "#a5673f",
        also: "teddy grizzly",
        suits: "bank finance outdoor sleep kids health honey food friendly care family",
        draw: () => ({
          eyes: [33, 104, "a", 9],
          head: [120, 52, 74, 104],
          neck: 160,
          top: [
            ...torso(),
            ...both((s, x, k) => [
              ear(E(x(54), 66, 24), [x(48), 74], k),
              ear(E(x(54), 66, 12), [x(48), 74], k, "b", { on: 1 }),
            ]),
            layer("head", "a", F(120, 110, 76, 58, 54, 0.68), { fat: 0.8 }),
            layer("face", "c", E(120, 130, 30, 23), { on: 1, puff: 9 }),
            layer("face", "k", F(120, 121, 11, 7, 8, 0.7, 0.55), { on: 1, gloss: 1 }),
          ],
        }),
      },
      rabbit: {
        label: "Rabbit",
        kind: "animal",
        color: "#c07ad8",
        also: "bunny hare",
        suits: "fast delivery kids toy email send quick beauty farm easter speed",
        draw: () => ({
          eyes: [29, 122, "a", 9],
          head: [120, 74, 66, 122],
          neck: 166,
          crop: [28, -2, 184],
          top: [
            ...torso(),
            ear("M92 92C84 66 82 48 84 26", [92, 92], "L", "a", { w: 31 }),
            ear("M90 80C86 62 85 48 86 34", [92, 92], "L", "b", { w: 11, on: 1, thin: 1 }),
            ear("M148 92C154 62 160 44 176 42C190 42 194 56 196 70", [148, 92], "R", "a", { w: 29 }),
            ear("M153 80C158 60 164 51 175 51", [148, 92], "R", "b", { w: 10, on: 1, thin: 1 }),
            layer("head", "a", F(120, 124, 68, 50, 48, 0.66, 0.7), { fat: 0.8 }),
            layer("face", "p", E(120, 136, 7, 5), { on: 1 }),
          ],
        }),
      },
      dog: {
        label: "Dog",
        kind: "animal",
        color: "#d09245",
        also: "puppy hound",
        suits: "pet loyal friend support search find dog help walk vet security",
        draw: () => ({
          eyes: [30, 106, "a", 9],
          head: [120, 50, 68, 106],
          neck: 160,
          top: [
            layer("tail", "a", "M152 200C178 200 190 188 192 170", { w: 17, at: [152, 200], z: -22 }),
            ...torso(),
            layer("head", "a", F(120, 108, 70, 58, 56, 0.7, 0.66), { fat: 0.8 }),
            ...both((s, x, k) => [
              ear(
                `M${x(48)} 62C${x(72)} 58 ${x(88)} 84 ${x(84)} 122C${x(80)} 138 ${x(64)} 136 ${x(60)} 120C${x(57)} 100 ${x(56)} 84 ${x(48)} 62Z`,
                [x(52), 64],
                k,
                "b",
                { pad: 10, z: 16 },
              ),
            ]),
            layer("face", "c", F(120, 130, 32, 24, 28, 0.6), { on: 1, puff: 10 }),
            layer("face", "k", F(120, 120, 12, 7, 9, 0.7, 0.55), { on: 1, gloss: 1 }),
          ],
        }),
      },
      penguin: {
        label: "Penguin",
        kind: "animal",
        color: "#3b5b8c",
        also: "bird",
        suits: "linux developer cold ice delivery travel school learn frozen open source",
        draw: () => ({
          eyes: [23, 100, "c", 9],
          head: [120, 42, 62, 96],
          top: [
            ...both((s, x, k) => [
              layer(
                "arm" + k,
                "b",
                `M${x(58)} 116C${x(84)} 128 ${x(92)} 156 ${x(84)} 176C${x(72)} 170 ${x(62)} 152 ${x(58)} 116Z`,
                { pad: 10, at: [x(58), 118], z: -4 },
              ),
            ]),
            layer("", "a", F(120, 138, 72, 96, 80, 0.66, 0.74), { fat: 0.8 }),
            layer(
              "",
              "c",
              "M120 82C108 66 70 72 72 104C73 122 78 128 76 150C74 190 92 206 120 206C148 206 166 190 164 150C162 128 167 122 168 104C170 72 132 66 120 82Z",
              { on: 1 },
            ),
            ...both((s, x) => [layer("", "p", E(x(25), 215, 23, 10), { z: 30 })]),
            layer("face", "p", "M108 112H132L120 124Z", { pad: 8, on: 1, puff: 7 }),
          ],
        }),
      },
      elephant: {
        label: "Elephant",
        kind: "animal",
        color: "#7189b8",
        also: "mammoth trunk",
        suits: "data database memory notes big storage archive finance wisdom enterprise analytics research",
        draw: () => ({
          eyes: [28, 100, "a", 9],
          head: [120, 50, 58, 100],
          neck: 164,
          crop: [0, -12, 240],
          top: [
            ...torso({ belly: false }),
            ...both((s, x, k) => [ear(F(x(72), 98, 40, 44, 48, 0.68), [x(46), 94], k, "b", { z: -14, fat: 0.5 })]),
            layer("head", "a", F(120, 104, 60, 56, 58, 0.66), { fat: 0.8 }),
            layer("face", "b", "M120 128C120 166 122 186 142 186C154 186 158 178 158 168", { w: 23, z: 44 }),
          ],
        }),
      },
      whale: {
        label: "Whale",
        kind: "animal",
        color: "#2478d4",
        also: "dolphin orca",
        suits: "ocean sea container docker cloud data water deep travel shipping logistics",
        draw: () => ({
          eyes: [44, 132, "a", 9],
          head: [112, 76, 84, 140],
          cx: 108,
          top: [
            layer("tail", "a", "M170 176C204 172 206 140 204 116", { w: 32, at: [172, 176], z: -14 }),
            layer(
              "tail",
              "a",
              "M204 112C184 108 176 92 178 80C192 80 202 88 206 98C212 88 222 82 234 84C234 98 224 110 204 112Z",
              { pad: 9, at: [172, 176], z: -14 },
            ),
            layer("", "a", F(108, 142, 86, 64, 72, 0.7, 0.78), { fat: 0.8 }),
            layer("", "c", "M24 156C60 170 156 170 192 156C188 196 156 214 108 214C60 214 28 196 24 156Z", { on: 1 }),
            ...both((s, x, k) => [
              layer("arm" + k, "b", `M${n1(108 + s * 60)} 172Q${n1(108 + s * 82)} 180 ${n1(108 + s * 86)} 200`, {
                w: 20,
                at: [n1(108 + s * 60), 172],
                z: 30,
              }),
            ]),
            layer("earL", "b", "M108 66C108 50 98 42 84 44M108 66C108 50 118 42 132 44", { w: 9, at: [108, 66], z: 0 }),
          ],
        }),
      },
      frog: {
        label: "Frog",
        kind: "animal",
        color: "#55a630",
        also: "toad",
        suits: "game jump fun language learn green nature kids habit fresh",
        draw: () => ({
          eyes: [42, 78, "c", 11],
          head: [120, 50, 74, 96],
          top: [
            ...both((s, x) => [layer("", "b", E(x(50), 212, 30, 12), { z: 10 })]),
            ...both((s, x) => [
              layer("", "a", E(x(42), 80, 30), { z: 6 }),
              layer("", "c", E(x(42), 78, 19), { on: 1 }),
            ]),
            ...arms(64, 156, "b", 19, 14, 40),
            layer("", "a", F(120, 146, 82, 62, 70, 0.7, 0.76), { fat: 0.8 }),
            layer("", "c", F(120, 184, 44, 26, 32, 0.6, 0.7), { on: 1 }),
            layer("face", "e", "M94 130Q120 146 146 130", { w: 7, on: 1, thin: 1 }),
          ],
        }),
      },
      axolotl: {
        label: "Axolotl",
        kind: "animal",
        color: "#f27ba5",
        also: "salamander newt",
        suits: "science research lab health medical biotech wellness innovation learn water",
        draw: () => ({
          eyes: [40, 116, "a", 9],
          head: [120, 62, 78, 112],
          neck: 164,
          crop: [8, -2, 224],
          top: [
            layer("tail", "b", "M150 204C186 210 206 192 208 166", { w: 24, at: [150, 204], z: -22 }),
            ...torso(),
            ...both((s, x, k) =>
              [["M64 86Q84 70 88 48"], ["M70 104Q92 98 104 80"], ["M70 124Q92 128 106 118"]].map(([d]) =>
                ear(
                  d.replace(/(\d+) (\d+)/g, (_, u, v) => `${x(+u)} ${v}`),
                  [x(62), 104],
                  k,
                  "b",
                  { w: 15, z: -10 },
                ),
              ),
            ),
            layer("head", "a", F(120, 114, 78, 48, 50, 0.7, 0.74), { fat: 0.75 }),
            layer("face", "e", "M104 134Q120 146 136 134", { w: 6, on: 1, thin: 1 }),
          ],
        }),
      },
      // ---- animals ----
      owl: {
        label: "Owl",
        kind: "animal",
        color: "#8a5a3c",
        also: "bird barn",
        suits: "education law books wisdom night research advice library",
        draw: () => ({
          eyes: [31, 100, "c", 13],
          head: [120, 50, 74, 100],
          top: [
            ...both((s, x, k) => [
              layer(
                "arm" + k,
                "b",
                `M${x(62)} 118C${x(88)} 132 ${x(92)} 164 ${x(80)} 188C${x(68)} 178 ${x(62)} 156 ${x(62)} 118Z`,
                { pad: 10, at: [x(62), 120], z: -4 },
              ),
              ear(`M${x(66)} 88L${x(70)} 36L${x(20)} 58Z`, [x(50), 70], k, "a", { pad: 12 }),
            ]),
            layer("", "a", F(120, 130, 74, 80, 88, 0.76, 0.72), { fat: 0.8 }),
            ...both((s, x) => [
              layer("", "p", E(x(24), 216, 18, 9), { z: 30 }),
              layer("", "c", E(x(31), 100, 33), { on: 1, puff: 4 }),
            ]),
            layer("", "b", "M88 158Q97 170 106 158M134 158Q143 170 152 158M111 178Q120 190 129 178", {
              w: 7,
              on: 1,
              thin: 1,
            }),
            layer("face", "p", "M112 116H128L120 132Z", { pad: 7, on: 1, puff: 8 }),
          ],
        }),
      },
      bee: {
        label: "Bee",
        kind: "animal",
        color: "#f2ab12",
        also: "bumblebee insect wasp bug hive",
        suits: "work team productivity honey garden energy community",
        draw: () => ({
          eyes: [26, 112, "a", 10],
          head: [120, 66, 70, 112],
          top: [
            ...both((s, x, k) => [
              layer(
                "arm" + k,
                "b",
                `M${x(56)} 112C${x(76)} 62 ${x(116)} 62 ${x(112)} 96C${x(108)} 124 ${x(80)} 130 ${x(56)} 124Z`,
                { pad: 8, at: [x(58), 118], z: -22, k: 0.3 },
              ),
              ear(`M${x(20)} 78Q${x(22)} 48 ${x(40)} 38`, [x(20), 78], k, "k", { w: 8 }),
              ear(E(x(42), 36, 9), [x(20), 78], k, "k"),
            ]),
            ...feet("k", 22, 20, 196),
            layer("", "a", F(120, 134, 72, 70, 74, 0.72, 0.74), { fat: 0.85 }),
            layer("", "e", "M49 142Q120 160 191 142L186 162Q120 181 54 162Z", { on: 1 }),
            layer("", "e", "M73 184Q120 197 167 184L148 200Q120 207 92 200Z", { on: 1 }),
          ],
        }),
      },
      turtle: {
        label: "Turtle",
        kind: "animal",
        color: "#2f9e5b",
        also: "tortoise",
        suits: "insurance steady calm sea savings retirement outdoors",
        draw: () => ({
          eyes: [16, 104, "a", 8],
          cx: 190,
          head: [188, 70, 38, 104],
          top: [
            layer("tail", "a", "M34 190L18 200", { w: 16, at: [36, 188] }),
            ...[56, 138].map((x) => layer("", "a", R(x - 17, 178, 34, 46, 15), { z: 14 })),
            layer("head", "a", "M150 180C182 178 188 150 188 116", { w: 32, z: 0 }),
            layer("head", "a", F(188, 106, 38, 36, 34, 0.68), { z: 10, fat: 0.9 }),
            layer("", "b", "M24 180C22 108 58 72 98 72C138 72 172 108 172 180Z", { pad: 8, fat: 0.9 }),
            layer(
              "",
              "a",
              "M98 92L122 107V137L98 152L74 137V107ZM74 137L52 150M122 137L146 150M74 107L60 98M122 107L136 98",
              { w: 7, on: 1, thin: 1 },
            ),
            layer("", "c", R(16, 172, 164, 17, 8.5), { z: 8, fat: 0.5 }),
          ],
        }),
      },
      octopus: {
        label: "Octopus",
        kind: "animal",
        color: "#7a4fd6",
        also: "squid tentacle kraken",
        suits: "automation tools sea integrations agency developer creative",
        draw: () => ({
          eyes: [27, 104, "a", 11],
          head: [120, 34, 72, 100],
          top: [
            ...both((s, x, k) => [
              layer("arm" + k, "a", `M${x(50)} 134C${x(62)} 186 ${x(102)} 190 ${x(98)} 152`, {
                w: 23,
                at: [x(50), 134],
                k: 0.4,
              }),
              layer("", "b", `M${x(38)} 146C${x(42)} 196 ${x(62)} 212 ${x(84)} 206`, { w: 23, z: -6 }),
              layer("", "a", `M${x(14)} 150C${x(16)} 188 ${x(20)} 206 ${x(38)} 212`, { w: 23, z: 8 }),
            ]),
            layer("", "a", F(120, 98, 72, 66, 66, 0.72, 0.7), { fat: 0.95 }),
            ...[
              [76, 66, 7],
              [92, 50, 5],
              [70, 84, 4],
            ].map((p) => layer("", "b", E(...p), { on: 1 })),
          ],
        }),
      },
      duck: {
        label: "Duck",
        kind: "animal",
        color: "#f7b917",
        also: "duckling rubber bird",
        suits: "kids bath debugging developer toy water fun",
        draw: () => ({
          eyes: [21, 78, "a", 9],
          cx: 146,
          head: [140, 34, 52, 82],
          top: [
            layer(
              "",
              "a",
              "M26 128C42 148 70 142 92 134C130 124 200 124 200 168C200 200 178 214 146 214H92C48 214 22 174 26 128Z",
              { pad: 8, fat: 0.95 },
            ),
            layer("head", "a", F(140, 86, 52, 52, 50, 0.6), { z: 14, fat: 0.95 }),
            layer("head", "a", "M136 38C130 24 140 18 150 20", { w: 10, z: 0 }),
            layer("armL", "b", "M64 164C86 154 118 158 128 166C122 190 92 200 74 186Z", {
              pad: 8,
              at: [122, 170],
              z: 26,
              k: 0.2,
            }),
            layer("face", "p", F(150, 104, 27, 9, 13, 0.7), { on: 1, puff: 14 }),
          ],
        }),
      },
      lion: {
        label: "Lion",
        kind: "animal",
        color: "#e8871e",
        also: "king mane cat",
        suits: "leadership finance sports strong brave law",
        draw: () => ({
          eyes: [24, 98, "a", 9],
          head: [120, 36, 76, 104],
          neck: 168,
          crop: [22, 2, 196],
          top: [
            layer("tail", "a", "M152 206C192 212 206 192 204 170", { w: 13, at: [152, 204], z: -22 }),
            layer("tail", "b", E(204, 160, 15, 18), { at: [152, 204], z: -22 }),
            ...torso(),
            layer("head", "b", ring(120, 104, 60, 25, 11) + E(120, 104, 62), { z: -8, fat: 0.6 }),
            layer("head", "a", F(120, 106, 54, 48, 48, 0.68), { z: 6, fat: 0.8 }),
            layer("face", "c", E(120, 126, 24, 17), { on: 1, puff: 7 }),
            layer("face", "k", F(120, 118, 11, 6, 9, 0.7, 0.5), { on: 1, gloss: 1 }),
          ],
        }),
      },
      giraffe: {
        label: "Giraffe",
        kind: "animal",
        color: "#eca02c",
        also: "tall neck",
        suits: "kids growth overview zoo travel vision",
        draw: () => ({
          eyes: [25, 58, "a", 8],
          head: [120, 28, 44, 58],
          neck: 100,
          crop: [54, -4, 132],
          top: [
            layer("tail", "b", "M160 176Q178 184 176 204", { w: 9, at: [160, 176], z: -20 }),
            ...[86, 154].map((x) => layer("", "b", R(x - 10, 196, 20, 28, 8), { z: -8 })),
            ...[104, 136].map((x) => layer("", "a", R(x - 11, 196, 22, 28, 8), { z: 12 })),
            layer("", "a", "M100 92H140L146 156Q172 160 170 190Q168 206 152 206H88Q72 206 70 190Q68 160 94 156Z", {
              pad: 8,
              fat: 0.7,
            }),
            ...[
              [110, 118, 9, 8],
              [130, 138, 10, 9],
              [108, 162, 11, 9],
              [142, 178, 12, 10],
              [92, 188, 9, 8],
            ].map((p) => layer("", "b", E(...p), { on: 1 })),
            ...both((s, x, k) => [
              ear(`M${x(14)} 38V18`, [x(14), 38], k, "a", { w: 9 }),
              ear(E(x(14), 14, 9), [x(14), 38], k, "b"),
              ear(
                `M${x(36)} 50C${x(50)} 34 ${x(66)} 36 ${x(68)} 42C${x(62)} 56 ${x(48)} 60 ${x(36)} 58Z`,
                [x(36), 54],
                k,
                "a",
                { pad: 5 },
              ),
            ]),
            layer("head", "a", F(120, 62, 42, 34, 36, 0.7), { fat: 0.9 }),
            layer("face", "c", F(120, 84, 32, 15, 17, 0.7), { on: 1, puff: 8 }),
            layer("face", "k", E(110, 82, 3.5) + E(130, 82, 3.5), { on: 1 }),
          ],
        }),
      },
      hedgehog: {
        label: "Hedgehog",
        kind: "animal",
        color: "#a0603a",
        also: "porcupine spiky",
        suits: "security privacy garden finance shy autumn",
        draw: () => ({
          eyes: [24, 138, "c", 9],
          head: [120, 60, 84, 130],
          top: [
            ...both((s, x) => [layer("", "a", E(x(26), 214, 20, 10), { z: 24 })]),
            layer("", "b", burst(120, 134, 76, 98, 17), { pad: 9, fat: 0.7 }),
            layer("", "a", burst(120, 132, 62, 76, 15, 0.2), { pad: 7, on: 1, puff: 6 }),
            layer(
              "",
              "c",
              "M120 122C134 98 174 104 174 146C174 182 152 204 120 204S66 182 66 146C66 104 106 98 120 122Z",
              { on: 1, puff: 14 },
            ),
            layer("face", "k", F(120, 156, 11, 8, 9, 0.65), { on: 1, gloss: 1, puff: 7 }),
          ],
        }),
      },
      snail: {
        label: "Snail",
        kind: "animal",
        color: "#e2607f",
        also: "slug shell slow",
        suits: "email calm slow garden home beauty",
        draw: () => ({
          eyes: [21, 72, "a", 8],
          cx: 185,
          head: [185, 58, 40, 74],
          top: [
            ...[164, 206].map((x, i) => layer("", "a", `M185 148Q${x} 128 ${x} 78`, { w: 14 })),
            ...[164, 206].map((x, i) => layer("", "a", E(x, 72, 18), { z: 6 })),
            layer("", "a", "M34 206H150C184 206 186 180 185 150", { w: 35, fat: 0.9 }),
            layer("", "b", E(92, 126, 68), { z: 12, fat: 0.85 }),
            layer(
              "",
              "d",
              "M146 130C146 96 122 78 94 78C62 78 44 100 44 126C44 154 64 172 90 172C114 172 126 156 126 136C126 114 110 104 94 106C78 108 72 124 78 134C82 141 90 142 96 138",
              { w: 9, on: 1, thin: 1 },
            ),
          ],
        }),
      },
      crab: {
        label: "Crab",
        kind: "animal",
        color: "#ec4b3a",
        also: "lobster claw",
        suits: "sea food rust developer beach restaurant fun",
        draw: () => ({
          eyes: [25, 90, "c", 9],
          head: [120, 70, 60, 92],
          top: [
            ...both((s, x, k) => [
              layer("", "b", `M${x(56)} 172Q${x(84)} 172 ${x(94)} 196M${x(48)} 186Q${x(68)} 192 ${x(72)} 214`, {
                w: 13,
                z: -10,
              }),
              layer("arm" + k, "a", `M${x(62)} 148Q${x(92)} 146 ${x(90)} 112`, { w: 17, at: [x(62), 148], k: 0.18 }),
              layer(
                "arm" + k,
                "a",
                `M${x(88)} 118C${x(56)} 108 ${x(60)} 66 ${x(82)} 56L${x(86)} 84L${x(104)} 58C${x(122)} 74 ${x(116)} 112 ${x(88)} 118Z`,
                { pad: 7, at: [x(62), 148], k: 0.18, z: 4 },
              ),
              layer("", "a", `M${x(25)} 124V92`, { w: 15 }),
              layer("", "a", E(x(25), 90, 22), { z: 4 }),
              layer("", "c", E(x(25), 89, 15), { on: 1, puff: 5 }),
            ]),
            layer("", "a", F(120, 154, 78, 46, 48, 0.72, 0.66), { fat: 0.9 }),
            layer("face", "e", "M102 152Q120 166 138 152", { w: 7, on: 1, thin: 1 }),
          ],
        }),
      },
      sheep: {
        label: "Sheep",
        kind: "animal",
        color: "#6b8fd6",
        also: "lamb wool goat",
        suits: "sleep farm clothing calm wool kids",
        draw: () => ({
          eyes: [17, 110, "k", 8],
          head: [120, 38, 56, 106],
          top: [
            ...[84, 156].map((x) => layer("", "k", R(x - 10, 186, 20, 38, 9), { z: 0 })),
            layer("", "a", ring(120, 134, 62, 28, 10, 0.3) + E(120, 134, 66), { fat: 0.7 }),
            ...both((s, x, k) => [
              ear(
                `M${x(32)} 96C${x(52)} 84 ${x(70)} 92 ${x(70)} 104C${x(58)} 114 ${x(42)} 112 ${x(32)} 106Z`,
                [x(34), 100],
                k,
                "k",
                { pad: 6, z: 34 },
              ),
            ]),
            layer("", "k", F(120, 108, 38, 38, 44, 0.74, 0.62), { on: 1, puff: 14 }),
            layer("", "a", E(98, 72, 16) + E(120, 64, 19) + E(142, 72, 16) + E(120, 78, 16), { z: 36, fat: 0.7 }),
          ],
        }),
      },
      pig: {
        label: "Pig",
        kind: "animal",
        color: "#f07fa8",
        also: "piggy hog",
        suits: "savings finance bank budget farm food money",
        draw: () => ({
          eyes: [42, 116, "a", 9],
          head: [120, 66, 84, 116],
          top: [
            layer("tail", "p", E(120, 54, 25), { at: [120, 74], z: 0, fat: 0.5 }),
            layer("tail", "c", "M120 44V60", { w: 7, on: 1, at: [120, 74], thin: 1 }),
            ...[70, 170].map((x) => layer("", "b", R(x - 15, 184, 30, 40, 13), { z: 4 })),
            layer("", "a", F(120, 136, 88, 70, 72, 0.7, 0.72), { fat: 0.85 }),
            layer("", "k", R(94, 72, 52, 8, 4), { on: 1 }),
            ...both((s, x, k) => [
              ear(`M${x(44)} 78L${x(82)} 54L${x(84)} 98Z`, [x(62), 82], k, "b", { pad: 12, z: 22 }),
            ]),
            layer("face", "b", F(120, 142, 30, 20, 20, 0.72), { on: 1, puff: 14 }),
            layer("face", "k", E(110, 142, 4, 6) + E(130, 142, 4, 6), { on: 1 }),
          ],
        }),
      },
      dino: {
        label: "Dino",
        kind: "animal",
        color: "#4aa53c",
        also: "dinosaur dragon rex trex reptile",
        suits: "kids game toy history fun legacy",
        draw: () => ({
          eyes: [35, 84, "a", 9],
          head: [108, 42, 66, 90],
          cx: 104,
          top: [
            layer("tail", "a", "M130 192C180 208 216 196 222 156", { w: 30, at: [134, 194], z: -14 }),
            ...[
              [146, 50, 0.6],
              [172, 82, 1],
              [176, 122, 1.35],
              [184, 160, 0.9],
            ].map(([x, y, r]) =>
              layer(
                "",
                "p",
                `M${n1(x - 17 * cos(r))} ${n1(y - 17 * sin(r))}L${n1(x + 26 * sin(r))} ${n1(y - 26 * cos(r))}L${n1(x + 17 * cos(r))} ${n1(y + 17 * sin(r))}Z`,
                { pad: 9, z: -8 },
              ),
            ),
            ...[86, 140].map((x) => layer("", "b", R(x - 18, 190, 36, 34, 14), { z: 10 })),
            layer(
              "",
              "a",
              "M44 90C44 54 72 40 108 40C152 40 176 62 176 104C176 126 172 140 172 164C172 194 150 208 116 208S66 196 66 168C66 158 68 150 70 142C52 134 44 116 44 90Z",
              { pad: 6, fat: 0.85 },
            ),
            layer("", "c", F(112, 176, 32, 26, 28, 0.65), { on: 1 }),
            ...[-1, 1].map((s) =>
              layer(s < 0 ? "armL" : "armR", "b", `M${112 + s * 42} 152Q${112 + s * 50} 164 ${112 + s * 40} 172`, {
                w: 15,
                at: [112 + s * 42, 152],
                z: 40,
                k: 0.6,
              }),
            ),
            layer("face", "e", E(94, 104, 3.5) + E(114, 104, 3.5), { on: 1 }),
          ],
        }),
      },
      fish: {
        label: "Fish",
        kind: "animal",
        color: "#f2762e",
        also: "goldfish clownfish",
        suits: "sea food aquarium water beach pet restaurant",
        draw: () => ({
          eyes: [25, 116, "a", 11],
          cx: 82,
          head: [96, 66, 78, 116],
          top: [
            layer(
              "tail",
              "b",
              "M170 128C184 96 208 78 222 82C218 104 214 116 214 130C214 144 220 158 224 180C206 180 184 160 170 128Z",
              { pad: 10, at: [172, 128], z: -6 },
            ),
            layer("earR", "b", "M84 72C96 40 128 36 146 48C144 60 146 70 150 82Z", { pad: 9, at: [118, 76], z: -6 }),
            layer("", "a", F(100, 128, 82, 62, 62, 0.6, 0.62), { fat: 0.95 }),
            layer(
              "",
              "c",
              "M124 72C140 100 140 156 124 184C134 182 144 177 152 171C162 146 162 110 152 85C144 79 134 74 124 72Z",
              { on: 1 },
            ),
            layer("armR", "b", "M108 146C126 140 138 150 142 164C128 172 112 166 104 156Z", {
              pad: 7,
              at: [108, 150],
              z: 38,
              k: 0.3,
            }),
            layer("face", "e", E(70, 146, 6, 7), { on: 1 }),
          ],
        }),
      },
      flamingo: {
        label: "Flamingo",
        kind: "animal",
        color: "#f0648c",
        also: "bird pink stork",
        suits: "travel beach fashion summer party hotel",
        draw: () => ({
          eyes: [14, 58, "a", 8],
          cx: 96,
          head: [96, 24, 38, 58],
          crop: [30, 0, 132],
          top: [
            layer("", "b", "M136 176V214H152", { w: 9, z: -4 }),
            layer("", "b", "M154 172L172 192L150 198", { w: 9, z: -14 }),
            layer("tail", "b", "M178 132C202 126 218 136 222 152C206 164 188 164 172 156Z", {
              pad: 8,
              at: [178, 146],
              z: -8,
            }),
            layer("", "a", F(148, 142, 54, 38, 42, 0.62), { fat: 0.95 }),
            layer("", "a", "M108 144C76 132 78 104 100 92C118 82 116 66 104 60", { w: 23, z: 4 }),
            layer("", "a", F(96, 58, 37, 33, 33, 0.6), { z: 12 }),
            layer("armR", "b", "M136 132C158 122 188 128 196 142C180 160 152 160 138 150Z", {
              pad: 7,
              at: [140, 140],
              z: 34,
              k: 0.25,
            }),
            layer("face", "p", "M84 70H108C112 84 104 98 94 102C88 96 84 84 84 70Z", { pad: 5, on: 1, puff: 12 }),
            layer("face", "k", "M89 90H107C104 97 100 101 94 103Q90 98 89 90Z", { pad: 4, on: 1, puff: 3 }),
          ],
        }),
      },
      monkey: {
        label: "Monkey",
        kind: "animal",
        color: "#9a5f3a",
        also: "ape chimp gorilla",
        suits: "marketing email game fun creative kids agency",
        draw: () => ({
          eyes: [21, 102, "c", 9],
          head: [120, 42, 62, 100],
          neck: 160,
          top: [
            layer("tail", "a", "M150 206C204 214 226 178 206 158C192 146 176 160 188 172", {
              w: 13,
              at: [152, 204],
              z: -22,
            }),
            ...torso({ arm: "a" }),
            ...both((s, x, k) => [
              ear(E(x(66), 102, 25), [x(58), 102], k),
              ear(E(x(66), 102, 13), [x(58), 102], k, "c", { on: 1 }),
            ]),
            layer("head", "a", F(120, 104, 62, 60, 56, 0.66), { fat: 0.85 }),
            layer("head", "a", "M120 46C112 34 122 24 132 30", { w: 11, z: 0 }),
            layer(
              "head",
              "c",
              "M120 84C132 66 168 70 166 104C165 116 160 120 160 130C160 148 142 154 120 154S80 148 80 130C80 120 75 116 74 104C72 70 108 66 120 84Z",
              { on: 1, puff: 6 },
            ),
            layer("face", "k", "M104 132Q120 146 136 132", { w: 6, on: 1, thin: 1 }),
          ],
        }),
      },
      bat: {
        label: "Bat",
        kind: "animal",
        color: "#5b4a9e",
        also: "vampire halloween",
        suits: "night security game music dark halloween audio",
        draw: () => ({
          eyes: [22, 116, "a", 11],
          head: [120, 66, 54, 112],
          top: [
            ...both((s, x, k) => [
              layer(
                "arm" + k,
                "b",
                `M${x(40)} 112C${x(58)} 78 ${x(92)} 68 ${x(114)} 84C${x(108)} 104 ${x(110)} 128 ${x(112)} 152C${x(100)} 142 ${x(92)} 142 ${x(86)} 158C${x(76)} 146 ${x(66)} 148 ${x(60)} 164L${x(40)} 156Z`,
                { pad: 7, at: [x(42), 128], z: -14, k: 0.2 },
              ),
              ear(`M${x(50)} 98L${x(50)} 36L${x(10)} 72Z`, [x(34), 76], k, "a", { pad: 9 }),
              ear(`M${x(43)} 74L${x(43)} 52L${x(27)} 68Z`, [x(34), 76], k, "b", { pad: 5, on: 1 }),
              layer("", "k", E(x(18), 200, 12, 8), { z: 18 }),
            ]),
            layer("", "a", F(120, 128, 56, 62, 70, 0.72, 0.66), { fat: 0.95 }),
            layer("face", "c", "M106 144H114L110 154ZM126 144H134L130 154Z", { pad: 3, on: 1, puff: 3 }),
          ],
        }),
      },
      chick: {
        label: "Chick",
        kind: "animal",
        color: "#f6b51b",
        also: "chicken egg hatch bird hen",
        suits: "startup farm easter new launch kids food",
        draw: () => ({
          eyes: [25, 104, "a", 9],
          head: [120, 48, 62, 100],
          top: [
            layer("earR", "a", "M120 58C112 40 100 38 94 42M120 58C122 38 134 30 142 32", { w: 10, at: [120, 58] }),
            ...both((s, x, k) => [
              layer(
                "arm" + k,
                "a",
                `M${x(56)} 124C${x(76)} 118 ${x(88)} 124 ${x(92)} 134C${x(80)} 144 ${x(66)} 146 ${x(56)} 142Z`,
                { pad: 7, at: [x(58), 132], k: 0.35 },
              ),
            ]),
            layer("", "a", F(120, 118, 62, 66, 70, 0.72), { fat: 0.9 }),
            layer("face", "p", "M110 118H130L120 132Z", { pad: 8, on: 1, puff: 9 }),
            layer(
              "",
              "c",
              "M46 150L67 164L84 146L102 164L120 146L138 164L156 146L173 164L194 150C196 194 164 220 120 220S44 194 46 150Z",
              { pad: 7, z: 14, fat: 1 },
            ),
            layer("", "p", E(84, 188, 7) + E(112, 200, 5) + E(150, 184, 8), { on: 1 }),
          ],
        }),
      },
      // ---- things ----
      rocket: {
        label: "Rocket",
        kind: "thing",
        color: "#e8453c",
        also: "spaceship shuttle",
        suits: "startup launch space growth fast marketing shipping",
        draw: () => ({
          eyes: [20, 112, "c", 9],
          head: [120, 60, 48, 110],
          top: [
            layer("tail", "p", "M100 190C96 206 108 214 120 232C132 214 144 206 140 190Z", {
              pad: 6,
              at: [120, 190],
              z: -4,
            }),
            ...both((s, x) => [
              layer(
                "",
                "b",
                `M${x(38)} 130C${x(66)} 142 ${x(76)} 170 ${x(72)} 200C${x(60)} 188 ${x(46)} 184 ${x(32)} 182Z`,
                { pad: 8, z: -4 },
              ),
            ]),
            layer(
              "",
              "a",
              "M120 16C156 46 168 88 166 130C164 164 156 180 148 192H92C84 180 76 164 74 130C72 88 84 46 120 16Z",
              { pad: 6, fat: 0.95 },
            ),
            layer("", "b", "M120 13C134 25 145 39 152 55Q120 68 88 55C95 39 106 25 120 13Z", { on: 1, bleed: 4 }),
            layer("", "c", F(120, 112, 38, 34, 34, 0.6), { on: 1, puff: 5 }),
            layer("", "b", "M103 172H137", { w: 9, on: 1, thin: 1 }),
          ],
        }),
      },
      book: {
        label: "Book",
        kind: "thing",
        color: "#2b6fd1",
        also: "novel notebook reading journal",
        suits: "education library books writing docs research school",
        draw: () => ({
          eyes: [24, 120, "a", 10],
          cx: 126,
          head: [122, 48, 68, 118],
          top: [
            ...feet("b", 26, 26),
            ...arms(62, 128, "a", 19, 26, 28),
            layer("", "b", R(54, 46, 138, 156, 16), { z: -16, fat: 0.4 }),
            layer("", "c", R(66, 56, 118, 138, 6), { z: -2, fat: 0.4 }),
            layer("", "a", R(54, 42, 124, 148, 14), { z: 8, fat: 0.45 }),
            layer("", "b", R(54, 42, 20, 148, 9), { on: 1 }),
            layer("tail", "p", "M142 34H164V84L153 74L142 84Z", { pad: 4, z: 34, at: [153, 36], fat: 0.4 }),
            layer("", "c", "M104 152H148M104 166H132", { w: 7, on: 1, thin: 1 }),
          ],
        }),
      },
      bulb: {
        label: "Bulb",
        kind: "thing",
        color: "#f4b400",
        also: "lightbulb lamp light",
        suits: "ideas energy creative education electricity consulting",
        draw: () => ({
          eyes: [25, 108, "a", 10],
          head: [120, 38, 66, 104],
          top: [
            ...both((s, x, k) => [
              ear(`M${x(82)} 70L${x(98)} 60M${x(88)} 106H${x(106)}M${x(54)} 36L${x(62)} 20`, [x(50), 100], k, "p", {
                w: 9,
              }),
            ]),
            layer(
              "",
              "a",
              "M120 36C162 36 188 66 188 104C188 132 172 146 160 160C154 168 152 174 152 182H88C88 174 86 168 80 160C68 146 52 132 52 104C52 66 78 36 120 36Z",
              { fat: 0.95 },
            ),
            layer("", "b", R(86, 178, 68, 17, 8.5), { z: 8 }),
            layer("", "b", R(92, 193, 56, 16, 8), { z: 8 }),
            layer("", "k", R(104, 207, 32, 15, 7), { z: 4 }),
            layer("", "c", "M76 88C80 72 90 62 102 58", { w: 9, on: 1, thin: 1 }),
          ],
        }),
      },
      house: {
        label: "House",
        kind: "thing",
        color: "#d9573f",
        also: "home building cottage hut",
        suits: "home property mortgage hotel insurance interior family",
        draw: () => ({
          eyes: [28, 144, "a", 10],
          head: [120, 44, 78, 140],
          top: [
            ...feet("b", 32, 28),
            layer("", "b", R(158, 44, 24, 46, 6), { z: -10 }),
            layer("", "a", "M56 96H184V188Q184 202 170 202H70Q56 202 56 188Z", { pad: 6, fat: 0.75 }),
            layer("", "b", "M120 40L206 112H34Z", { pad: 20, z: 16, fat: 0.5 }),
            layer("", "p", E(120, 84, 14), { on: 1 }),
            layer("face", "c", "M106 200V180C106 162 134 162 134 180V200Z", { on: 1 }),
          ],
        }),
      },
      camera: {
        label: "Camera",
        kind: "thing",
        color: "#2c8c99",
        also: "photo lens",
        suits: "photography video media creative events travel",
        draw: () => ({
          eyes: [19, 138, "k", 9],
          head: [120, 62, 88, 130],
          top: [
            ...feet("b", 40, 28),
            layer("", "b", R(84, 54, 72, 50, 14), { z: -4 }),
            layer("", "b", R(46, 72, 28, 24, 8), { z: -4 }),
            layer("", "a", R(28, 82, 184, 120, 30), { fat: 0.65 }),
            layer("", "c", E(120, 140, 54), { on: 1, puff: 9 }),
            layer("", "k", E(120, 140, 43), { on: 1, gloss: 1, puff: 4 }),
            layer("", "p", E(188, 106, 9), { on: 1 }),
          ],
        }),
      },
      parcel: {
        label: "Parcel",
        kind: "thing",
        color: "#b9793f",
        also: "box package cardboard",
        suits: "delivery shop shipping logistics warehouse ecommerce moving gift",
        draw: () => ({
          eyes: [28, 146, "a", 10],
          head: [120, 84, 72, 140],
          top: [
            ...feet("b", 30, 28),
            ...arms(70, 146, "a", 19, 23, 28),
            ear("M66 92L22 72L44 50L92 80Z", [70, 90], "L", "b", { pad: 7, z: 4 }),
            ear("M174 92L218 72L196 50L148 80Z", [170, 90], "R", "b", { pad: 7, z: 4 }),
            layer("", "a", R(48, 84, 144, 120, 12), { fat: 0.6 }),
            layer("", "c", "M108 84H132V112L126 107L120 112L114 107L108 112Z", { on: 1 }),
            layer("", "b", "M164 186V172M156 178L164 170L172 178", { w: 6, on: 1, thin: 1 }),
          ],
        }),
      },
      clock: {
        label: "Clock",
        kind: "thing",
        color: "#d8425b",
        also: "alarm watch timer",
        suits: "time calendar booking productivity reminder schedule payroll",
        draw: () => ({
          eyes: [22, 118, "c", 9],
          head: [120, 54, 74, 124],
          top: [
            layer("", "b", "M78 188L62 214M162 188L178 214", { w: 17, z: -4 }),
            ...both((s, x, k) => [
              ear(`M${x(74)} 74C${x(78)} 42 ${x(40)} 28 ${x(22)} 48Z`, [x(50), 60], k, "b", { pad: 9, z: 0 }),
            ]),
            layer("tail", "b", "M120 52V34M110 32H130", { w: 9, at: [120, 60] }),
            layer("", "a", E(120, 128, 76), { fat: 0.6 }),
            layer("", "c", E(120, 128, 59), { on: 1, puff: 3 }),
            layer("face", "k", "M99 142L120 154L148 138", { w: 8, on: 1, thin: 1 }),
            layer("", "p", E(120, 80, 4.5) + E(120, 176, 4.5) + E(72, 128, 4.5) + E(168, 128, 4.5), { on: 1 }),
          ],
        }),
      },
      pencil: {
        label: "Pencil",
        kind: "thing",
        color: "#f3a712",
        also: "pen crayon draw",
        suits: "design writing school art notes creative blog",
        draw: () => ({
          eyes: [17, 116, "a", 9],
          head: [120, 74, 40, 114],
          top: [
            ...feet("b", 17, 22, 200),
            ...arms(36, 128, "a", 17, 25, 24),
            layer("", "p", R(80, 176, 80, 34, 14), { fat: 0.9 }),
            layer("", "c", "M80 82L120 14L160 82Z", { pad: 6, fat: 0.9 }),
            layer("", "k", "M107 37L120 14L133 37Q120 42 107 37Z", { pad: 5, on: 1 }),
            layer("", "a", "M78 76Q91 90 104 76Q120 92 136 76Q149 90 162 76V178H78Z", { pad: 5, fat: 0.95 }),
            layer("", "b", R(76, 166, 88, 16, 5), { z: 4, fat: 0.8 }),
          ],
        }),
      },
      letter: {
        label: "Letter",
        kind: "thing",
        color: "#3f7de0",
        also: "envelope mail post",
        suits: "email newsletter messages marketing support invitation news",
        draw: () => ({
          eyes: [47, 154, "a", 10],
          head: [120, 78, 88, 140],
          top: [
            ...feet("b", 34, 28),
            ...arms(82, 142, "a", 19, 22, 28),
            layer("", "a", R(30, 72, 180, 130, 20), { fat: 0.5 }),
            layer("", "c", "M42 78H198Q206 82 200 90L130 146Q120 154 110 146L40 90Q34 82 42 78Z", { on: 1, puff: 5 }),
            layer(
              "",
              "p",
              "M120 158C104 146 96 138 98 129C101 118 115 118 120 127C125 118 139 118 142 129C144 138 136 146 120 158Z",
              { on: 1, puff: 8 },
            ),
          ],
        }),
      },
      bell: {
        label: "Bell",
        kind: "thing",
        color: "#eea21c",
        also: "ring notification alarm",
        suits: "reminder alerts news calendar hotel christmas school",
        draw: () => ({
          eyes: [25, 118, "a", 10],
          head: [120, 46, 60, 112],
          top: [
            layer("tail", "p", E(120, 200, 20), { at: [120, 160], z: 0 }),
            layer("", "b", "M106 46C100 20 140 20 134 46", { w: 12, z: -6 }),
            layer(
              "",
              "a",
              "M120 44C160 44 174 78 175 116C176 148 188 160 200 172C206 180 202 188 192 188H48C38 188 34 180 40 172C52 160 64 148 65 116C66 78 80 44 120 44Z",
              { pad: 6, fat: 0.85 },
            ),
            layer("", "b", "M56 164Q120 176 184 164", { w: 10, on: 1, thin: 1 }),
            layer("", "c", "M86 88C89 76 95 69 103 65", { w: 8, on: 1, thin: 1 }),
          ],
        }),
      },
      gamepad: {
        label: "Gamepad",
        kind: "thing",
        color: "#5a55d6",
        also: "controller joystick console",
        suits: "game esports streaming fun entertainment play",
        draw: () => ({
          eyes: [17, 124, "a", 9],
          head: [120, 80, 80, 124],
          top: [
            ...both((s, x) => [layer("", "b", R(s < 0 ? 52 : 144, 66, 44, 30, 12), { z: -8 })]),
            layer(
              "",
              "a",
              "M66 80H174C206 80 224 146 222 182C220 208 194 210 180 192L164 172H76L60 192C46 210 20 208 18 182C16 146 34 80 66 80Z",
              { pad: 8, fat: 0.8 },
            ),
            layer("", "c", "M66 106V138M50 122H82", { w: 13, on: 1, thin: 1 }),
            layer("", "p", E(174, 107, 8) + E(174, 137, 8), { on: 1, puff: 4 }),
            layer("", "c", E(159, 122, 8) + E(189, 122, 8), { on: 1, puff: 4 }),
            layer("face", "e", "M110 146Q120 154 130 146", { w: 6, on: 1, thin: 1 }),
          ],
        }),
      },
      trophy: {
        label: "Trophy",
        kind: "thing",
        color: "#e9a817",
        also: "cup award medal prize",
        suits: "sports winning rewards loyalty sales competition leadership",
        draw: () => ({
          eyes: [23, 92, "a", 10],
          head: [120, 44, 56, 90],
          top: [
            ...both((s, x, k) => [
              layer("arm" + k, "b", `M${x(54)} 66C${x(92)} 56 ${x(98)} 112 ${x(46)} 124`, {
                w: 14,
                at: [x(50), 92],
                z: -8,
                k: 0.12,
              }),
            ]),
            layer("", "a", R(106, 142, 28, 50, 8)),
            layer("", "a", "M60 46H180V88C180 130 156 156 120 156S60 130 60 88Z", { pad: 10, fat: 0.9 }),
            layer("", "b", R(82, 178, 76, 20, 8), { z: 6 }),
            layer("", "k", R(68, 196, 104, 28, 9), { z: 10, fat: 0.7 }),
            layer("", "p", star(120, 129, 12, 6), { pad: 3, on: 1 }),
          ],
        }),
      },
      planet: {
        label: "Planet",
        kind: "thing",
        color: "#6d5ae0",
        also: "saturn globe world",
        suits: "space travel astronomy science network global",
        draw: () => ({
          eyes: [24, 106, "a", 10],
          head: [120, 58, 66, 104],
          top: [
            layer("tail", "p", "M17.2 154.8A106 28 -13 0 1 222.8 107.2", { w: 13, at: [120, 131], z: -52 }),
            layer("", "a", E(120, 124, 68), { fat: 0.95 }),
            layer("", "b", E(150, 82, 9) + E(82, 78, 6) + E(166, 100, 5) + E(104, 176, 7) + E(130, 182, 4), { on: 1 }),
            layer("tail", "p", "M17.2 154.8A106 28 -13 0 0 222.8 107.2", { w: 13, at: [120, 131], z: 58 }),
          ],
        }),
      },
      lock: {
        label: "Lock",
        kind: "thing",
        color: "#167e73",
        also: "padlock key",
        suits: "security password privacy vpn bank protect login",
        draw: () => ({
          eyes: [30, 136, "a", 10],
          head: [120, 96, 68, 134],
          top: [
            ...feet("b", 30, 28),
            ...arms(66, 144, "a", 19, 22, 28),
            layer("earR", "b", "M80 112V76C80 24 160 24 160 76V112", { w: 21, z: -8, at: [160, 110], k: 0.6 }),
            layer("", "a", R(52, 96, 136, 108, 28), { fat: 0.7 }),
            layer("", "k", "M120 152A12 12 0 0 1 127 174L131 188H109L113 174A12 12 0 0 1 120 152Z", { pad: 2, on: 1 }),
          ],
        }),
      },
      magnifier: {
        label: "Lens",
        kind: "thing",
        color: "#0f8aa8",
        also: "magnifier magnifying glass loupe",
        suits: "search research find data analytics detective jobs",
        draw: () => ({
          eyes: [24, 100, "c", 11],
          cx: 104,
          head: [104, 32, 72, 100],
          top: [
            layer("", "b", "M160 156L200 200", { w: 30, z: -8 }),
            layer("", "k", "M154 150L166 163", { w: 20, z: -4 }),
            layer("", "a", E(104, 102, 78), { fat: 0.5 }),
            layer("", "c", E(104, 102, 58), { on: 1, puff: 5 }),
            layer("", "a", "M66 82C71 70 79 63 90 59", { w: 7, on: 1, thin: 1 }),
          ],
        }),
      },
      balloon: {
        label: "Balloon",
        kind: "thing",
        color: "#ef5a4c",
        also: "hotair airship",
        suits: "travel events party adventure tourism celebration",
        draw: () => ({
          eyes: [22, 92, "a", 10],
          head: [120, 20, 74, 90],
          top: [
            layer("tail", "b", "M88 156L102 192M152 156L138 192", { w: 5, at: [120, 150] }),
            layer("tail", "p", "M96 190H144L140 218Q139 222 134 222H106Q101 222 100 218Z", {
              pad: 6,
              at: [120, 150],
              z: 4,
            }),
            layer(
              "",
              "a",
              "M120 18C168 18 196 50 196 88C196 122 172 142 154 162H86C68 142 44 122 44 88C44 50 72 18 120 18Z",
              { pad: 4, fat: 0.95 },
            ),
            ...both((s, x) => [
              layer(
                "",
                "c",
                `M${x(26)} 22C${x(44)} 50 ${x(47)} 108 ${x(24)} 160H${x(33)}C${x(66)} 122 ${x(74)} 58 ${x(38)} 25Z`,
                { on: 1 },
              ),
            ]),
            layer("", "b", R(82, 154, 76, 13, 6), { z: 6 }),
          ],
        }),
      },
      puzzle: {
        label: "Puzzle",
        kind: "thing",
        color: "#1aa07a",
        also: "jigsaw piece",
        suits: "integrations plugin game education strategy consulting teamwork",
        draw: () => ({
          eyes: [24, 116, "a", 10],
          cx: 130,
          head: [122, 70, 66, 110],
          top: [
            layer(
              "",
              "a",
              "M56 74H94C84 48 100 34 120 34S156 48 146 74H184V112C210 102 224 118 224 138S210 174 184 164V206H150C158 186 142 172 122 172S86 186 94 206H56V166C78 174 92 160 92 140S78 106 56 114Z",
              { pad: 12, fat: 0.75 },
            ),
          ],
        }),
      },
      phone: {
        label: "Phone",
        kind: "thing",
        color: "#3b4a6b",
        also: "mobile smartphone iphone android",
        suits: "mobile app telecom calls contact software",
        draw: () => ({
          eyes: [20, 104, "c", 10],
          head: [120, 30, 56, 104],
          top: [
            ...feet("b", 22, 24, 200),
            ...arms(50, 122, "b", 18, 24, 26),
            layer("", "a", R(66, 24, 108, 188, 26), { fat: 0.6 }),
            layer("", "c", R(77, 38, 86, 148, 14), { on: 1 }),
            layer("", "k", R(106, 45, 28, 8, 4), { on: 1 }),
            layer("", "b", R(88, 142, 64, 12, 6) + R(88, 162, 40, 12, 6), { on: 1 }),
            layer("tail", "p", E(172, 34, 17), { at: [160, 44], z: 34 }),
          ],
        }),
      },
      mic: {
        label: "Mic",
        kind: "thing",
        color: "#c8387a",
        also: "microphone karaoke",
        suits: "podcast music audio radio voice events recording",
        draw: () => ({
          eyes: [22, 88, "a", 10],
          head: [120, 26, 60, 86],
          top: [
            layer("", "b", R(74, 208, 92, 16, 8), { z: 0 }),
            layer("", "k", "M92 146H148L138 202Q137 208 130 208H110Q103 208 102 202Z", { pad: 6, fat: 0.95 }),
            layer("", "a", F(120, 86, 60, 60, 62, 0.62), { fat: 0.95 }),
            layer("", "b", "M74 56Q120 42 166 56M104 33Q100 44 98 52M136 33Q140 44 142 52M82 118Q120 130 158 118", {
              w: 6,
              on: 1,
              thin: 1,
            }),
            layer("", "p", R(80, 136, 80, 18, 9), { z: 10 }),
          ],
        }),
      },
      car: {
        label: "Car",
        kind: "thing",
        color: "#3286e0",
        also: "vehicle auto automobile taxi",
        suits: "transport travel driving garage rental insurance ev",
        draw: () => ({
          eyes: [22, 102, "c", 9],
          head: [120, 56, 60, 100],
          top: [
            ...both((s, x) => [
              layer("", "k", R(s < 0 ? 40 : 166, 176, 34, 46, 12), { z: -4 }),
              layer("", "b", `M${x(74)} 122H${x(92)}`, { w: 15 }),
            ]),
            layer("", "a", "M66 132L82 70Q86 58 98 58H142Q154 58 158 70L174 132Z", { pad: 10, fat: 0.8 }),
            layer("", "c", "M76 126L89 78Q91 72 97 72H143Q149 72 151 78L164 126Z", { pad: 4, on: 1 }),
            layer("", "a", R(26, 122, 188, 78, 30), { z: 14, fat: 0.6 }),
            layer("", "p", E(58, 156, 14) + E(182, 156, 14), { on: 1, puff: 5 }),
            layer("", "b", "M96 156H144M100 172H140", { w: 8, on: 1, thin: 1 }),
          ],
        }),
      },
      // ---- nature ----
      mushroom: {
        label: "Mushroom",
        kind: "nature",
        color: "#d8433f",
        also: "toadstool fungus shroom",
        suits: "forest garden organic wellness game autumn",
        draw: () => ({
          eyes: [20, 164, "a", 9],
          head: [120, 34, 92, 130],
          top: [
            layer("", "a", F(120, 176, 50, 60, 48, 0.8, 0.8), { fat: 0.9 }),
            layer(
              "",
              "b",
              "M24 116C24 64 66 32 120 32S216 64 216 116C216 134 200 138 184 138H56C40 138 24 134 24 116Z",
              {
                z: 14,
                fat: 0.95,
              },
            ),
            layer("", "d", E(120, 64, 18, 15) + E(68, 96, 14, 17) + E(170, 92, 16, 18) + E(116, 112, 10, 8), {
              on: 1,
              puff: 4,
            }),
          ],
        }),
      },
      cactus: {
        label: "Cactus",
        kind: "nature",
        color: "#3a9d63",
        also: "succulent desert",
        suits: "plants garden mexican restaurant interior desert resilient",
        draw: () => ({
          eyes: [17, 104, "a", 9],
          head: [120, 38, 42, 102],
          top: [
            layer("armL", "a", "M84 142C50 146 44 126 46 102", { w: 25, at: [84, 142], k: 0.2 }),
            layer("armR", "a", "M156 124C190 128 196 108 194 78", { w: 25, at: [156, 124], k: 0.2 }),
            layer("", "a", R(78, 36, 84, 160, 42), { fat: 0.95 }),
            layer("", "b", "M104 56V68M136 58V72M100 136V150M140 138V154", { w: 7, on: 1, thin: 1 }),
            layer("earR", "p", ring(142, 34, 10, 9, 5) + E(142, 34, 8), { at: [140, 42], z: 14 }),
            layer("", "k", "M66 182H174L164 220H76Z", { pad: 8, z: 8, fat: 0.8 }),
            layer("", "b", R(58, 168, 124, 20, 9), { z: 16, fat: 0.8 }),
          ],
        }),
      },
      sun: {
        label: "Sun",
        kind: "nature",
        color: "#f7a81b",
        also: "sunshine sunny",
        suits: "solar energy weather travel summer wellness morning",
        draw: () => ({
          eyes: [24, 116, "a", 10],
          head: [120, 60, 62, 114],
          top: [
            layer(
              "tail",
              "p",
              Array.from({ length: 12 }, (_, i) => {
                const a = (i * PI) / 6;
                return `M${n1(120 + 78 * cos(a))} ${n1(122 + 78 * sin(a))}L${n1(120 + (i % 2 ? 90 : 99) * cos(a))} ${n1(122 + (i % 2 ? 90 : 99) * sin(a))}`;
              }).join(""),
              { w: 15, at: [120, 122], z: -8 },
            ),
            layer("", "a", E(120, 122, 60), { fat: 0.95 }),
            layer("face", "e", "M108 138Q120 149 132 138", { w: 6, on: 1, thin: 1 }),
          ],
        }),
      },
      flame: {
        label: "Flame",
        kind: "nature",
        color: "#ee4f24",
        also: "fire hot spark burn",
        suits: "energy fitness streak hot dating heating trending",
        draw: () => ({
          eyes: [25, 142, "a", 10],
          head: [120, 74, 68, 138],
          top: [
            layer(
              "",
              "a",
              "M132 18C130 62 192 88 192 148C192 192 162 218 120 218S48 192 48 148C48 118 64 104 68 74C82 80 90 90 94 102C112 84 118 48 132 18Z",
              { pad: 8, fat: 0.95 },
            ),
            layer(
              "",
              "p",
              "M124 160C130 172 152 178 152 196C152 210 138 216 120 216S88 210 88 196C88 184 98 180 102 172C108 176 110 178 112 182C120 178 122 170 124 160Z",
              { on: 1, puff: 5 },
            ),
          ],
        }),
      },
      moon: {
        label: "Moon",
        kind: "nature",
        color: "#5668c9",
        also: "crescent lunar",
        suits: "sleep night calm meditation wellness hotel space",
        draw: () => ({
          eyes: [19, 134, "a", 9],
          cx: 82,
          head: [96, 40, 66, 130],
          top: [
            layer(
              "",
              "a",
              "M138 34C78 26 30 72 30 126S74 220 132 214C162 210 184 194 196 172C152 184 118 156 118 116C118 82 126 58 138 34Z",
              { pad: 10, fat: 0.95 },
            ),
            layer("tail", "p", star(176, 84, 27, 13), { pad: 10, at: [176, 60], z: 6 }),
            layer("", "b", E(66, 88, 8) + E(100, 186, 9) + E(62, 170, 5), { on: 1 }),
          ],
        }),
      },
      flower: {
        label: "Flower",
        kind: "nature",
        color: "#ea5f9e",
        also: "daisy blossom bloom rose",
        suits: "florist garden beauty spring gift wedding",
        draw: () => ({
          eyes: [17, 88, "p", 8],
          head: [120, 22, 72, 86],
          top: [
            layer("", "b", "M120 140V216", { w: 13, z: -14 }),
            ...both((s, x, k) => [
              layer(
                "arm" + k,
                "b",
                `M${x(2)} 196C${x(12)} 166 ${x(40)} 156 ${x(66)} 162C${x(58)} 190 ${x(34)} 204 ${x(2)} 196Z`,
                { pad: 6, at: [x(4), 198], z: -6, k: 0.2 },
              ),
            ]),
            layer("", "a", ring(120, 88, 46, 27, 7, -PI / 2) + E(120, 88, 40), { fat: 0.6 }),
            layer("", "p", E(120, 88, 35), { on: 1, puff: 12 }),
          ],
        }),
      },
      tree: {
        label: "Pine",
        kind: "nature",
        color: "#23835a",
        also: "tree fir christmas forest evergreen",
        suits: "outdoors eco climate forest camping christmas wood",
        draw: () => ({
          eyes: [23, 156, "a", 9],
          head: [120, 60, 70, 150],
          top: [
            layer("", "b", R(102, 186, 36, 38, 9), { z: -8 }),
            layer("", "a", "M120 104L200 192H40Z", { pad: 20, fat: 0.8 }),
            layer("", "a", "M120 66L182 138H58Z", { pad: 20, z: 12, fat: 0.8 }),
            layer("", "b", "M70 145Q120 158 170 145", { w: 6, on: 1, thin: 1 }),
            layer("", "a", "M120 32L162 88H78Z", { pad: 20, z: 24, fat: 0.8 }),
            layer("tail", "p", star(120, 24, 15, 7), { pad: 6, at: [120, 34], z: 30 }),
          ],
        }),
      },
      mountain: {
        label: "Peak",
        kind: "nature",
        color: "#4b7da8",
        also: "mountain hill summit alps",
        suits: "outdoors goals adventure ski climbing travel leadership",
        draw: () => ({
          eyes: [24, 150, "a", 10],
          cx: 102,
          head: [102, 50, 70, 146],
          top: [
            layer("", "b", "M170 92L222 206H110Z", { pad: 14, z: -22, fat: 0.7 }),
            layer("", "a", "M102 46L188 204H18Z", { pad: 22, fat: 0.8 }),
            layer("", "c", "M102 36Q106 36 109 41L141 100L122 92L104 112L86 92L63 100L95 41Q98 36 102 36Z", {
              on: 1,
              puff: 5,
            }),
            layer("tail", "p", "M176 82V44M176 46L204 56L176 68", { w: 7, at: [176, 84], z: -12 }),
          ],
        }),
      },
      // ---- food ----
      donut: {
        label: "Donut",
        kind: "food",
        color: "#e9609a",
        also: "doughnut",
        suits: "bakery cafe dessert sweets snack delivery fun",
        draw: () => ({
          eyes: [28, 96, "a", 10],
          head: [120, 44, 84, 100],
          top: [
            layer("", "p", E(120, 130, 88, 84) + hole(120, 148, 20), { fat: 0.7 }),
            layer(
              "",
              "a",
              "M120 50C166 50 200 80 200 122C200 140 192 150 182 148C172 146 170 156 166 170C162 184 148 184 142 176C134 166 126 172 122 186C118 198 102 198 98 184C95 172 88 170 80 174C66 180 60 168 60 156C60 146 50 146 44 138C40 132 40 126 40 122C40 80 74 50 120 50Z" +
                hole(120, 148, 25),
              { on: 1, puff: 7 },
            ),
            layer("", "c", "M72 82L80 76M150 66L160 70M174 104L176 114M100 62H110M64 122L72 126M156 138L164 132", {
              w: 7,
              on: 1,
              thin: 1,
            }),
          ],
        }),
      },
      avocado: {
        label: "Avocado",
        kind: "food",
        color: "#5f9a34",
        also: "guacamole",
        suits: "health vegan restaurant fitness organic nutrition brunch",
        draw: () => ({
          eyes: [20, 104, "c", 9],
          head: [120, 30, 60, 100],
          top: [
            ...feet("b", 24, 24, 198),
            ...arms(62, 146, "b", 18, 22, 26),
            layer(
              "",
              "a",
              "M120 26C152 26 160 60 166 92C172 116 194 130 194 160C194 194 160 214 120 214S46 194 46 160C46 130 68 116 74 92C80 60 88 26 120 26Z",
              { fat: 0.7 },
            ),
            layer(
              "",
              "c",
              "M120 40C142 40 148 68 153 96C158 122 180 134 180 160C180 186 152 201 120 201S60 186 60 160C60 134 82 122 87 96C92 68 98 40 120 40Z",
              { on: 1 },
            ),
            layer("", "p", E(120, 160, 30), { on: 1, puff: 16, gloss: 0 }),
          ],
        }),
      },
      cupcake: {
        label: "Cupcake",
        kind: "food",
        color: "#d6538c",
        also: "muffin cake",
        suits: "bakery dessert birthday party sweets cafe",
        draw: () => ({
          eyes: [25, 124, "a", 10],
          head: [120, 60, 76, 120],
          top: [
            layer("", "b", "M58 140H182L168 212Q166 220 158 220H82Q74 220 72 212Z", { pad: 6, fat: 0.8 }),
            layer("", "d", "M84 160L91 208M108 160L111 208M132 160L129 208M156 160L149 208", { w: 6, on: 1, thin: 1 }),
            layer("", "a", R(38, 98, 164, 58, 29), { z: 10, fat: 0.8 }),
            layer("", "a", R(60, 66, 120, 52, 26), { z: 10, fat: 0.8 }),
            layer("", "a", "M84 74C84 50 112 52 122 32C140 40 158 52 156 74Z", { pad: 8, z: 10, fat: 0.8 }),
            layer("tail", "p", E(122, 30, 15), { at: [122, 44], z: 18 }),
          ],
        }),
      },
      icecream: {
        label: "Scoop",
        kind: "food",
        color: "#38a3c9",
        also: "icecream ice cream gelato cone sundae",
        suits: "dessert summer beach cafe sweets kids",
        draw: () => ({
          eyes: [25, 88, "a", 10],
          head: [120, 26, 64, 86],
          top: [
            layer("", "p", "M70 128H170L126 222Q120 230 114 222Z", { pad: 8, fat: 0.95 }),
            layer("", "b", "M90 150L132 200M124 142L146 170M150 150L108 200M116 142L94 170", {
              w: 4.5,
              on: 1,
              thin: 1,
            }),
            layer(
              "",
              "a",
              "M120 24C160 24 186 54 184 92C196 104 188 124 174 124C164 124 164 134 160 144C154 156 140 154 136 144C132 134 122 132 116 138C108 148 96 142 92 134C86 124 76 128 68 124C52 122 44 104 56 92C54 54 80 24 120 24Z",
              { pad: 4, z: 10, fat: 0.95 },
            ),
            layer("", "c", "M82 62C88 52 96 46 106 43", { w: 9, on: 1, thin: 1 }),
          ],
        }),
      },
      pizza: {
        label: "Pizza",
        kind: "food",
        color: "#efa02a",
        also: "slice pizzeria",
        suits: "restaurant delivery italian takeaway party food",
        draw: () => ({
          eyes: [25, 112, "a", 10],
          head: [120, 62, 84, 108],
          top: [
            ...arms(62, 116, "b", 17, 24, 22),
            layer("", "a", "M36 70Q120 46 204 70L134 212Q120 232 106 212Z", { pad: 10, fat: 0.45 }),
            layer("", "b", E(74, 98, 13) + E(168, 100, 14) + E(118, 164, 16) + E(122, 86, 8), { on: 1, puff: 4 }),
            layer("", "b", "M36 62Q120 38 204 62", { w: 32, z: 10 }),
          ],
        }),
      },
      // ---- characters ----
      ghost: {
        label: "Ghost",
        kind: "shape",
        color: "#7f8cf0",
        also: "spirit boo halloween spooky",
        suits: "privacy messages anonymous night game halloween blog",
        draw: () => ({
          eyes: [24, 104, "a", 12],
          head: [120, 34, 66, 100],
          top: [
            ...both((s, x, k) => [
              layer(
                "arm" + k,
                "a",
                `M${x(56)} 130C${x(78)} 124 ${x(94)} 128 ${x(98)} 140C${x(88)} 154 ${x(70)} 156 ${x(56)} 152Z`,
                { pad: 8, at: [x(58), 140], k: 0.3 },
              ),
            ]),
            layer(
              "",
              "a",
              "M54 102C54 60 82 32 120 32S186 60 186 102V198C186 214 172 216 164 204C156 192 146 192 138 204C130 216 112 216 103 204C95 192 86 192 77 204C68 216 54 214 54 198Z",
              { pad: 4, fat: 0.95 },
            ),
            layer("face", "e", E(120, 136, 7, 9), { on: 1 }),
          ],
        }),
      },
      heart: {
        label: "Heart",
        kind: "shape",
        color: "#e5304f",
        also: "love valentine",
        suits: "health charity dating care wedding nonprofit donation",
        draw: () => ({
          eyes: [28, 106, "a", 10],
          head: [120, 50, 84, 100],
          top: [
            ...feet("a", 20, 25, 188),
            ...arms(70, 120, "a", 19, 26, 26),
            layer(
              "",
              "a",
              "M120 72C134 34 204 38 204 98C204 146 156 178 120 206C84 178 36 146 36 98C36 38 106 34 120 72Z",
              { pad: 8, fat: 0.85 },
            ),
            layer("", "c", "M62 86C65 74 72 68 82 66", { w: 9, on: 1, thin: 1 }),
          ],
        }),
      },
      star: {
        label: "Star",
        kind: "shape",
        color: "#f5b014",
        also: "favourite favorite",
        suits: "reviews rewards loyalty kids awards entertainment rating",
        draw: () => ({
          eyes: [21, 122, "a", 10],
          head: [120, 66, 62, 118],
          top: [
            layer("", "a", star(120, 130, 92, 50), { pad: 28, fat: 0.95 }),
            layer("face", "e", "M110 142Q120 152 130 142", { w: 6, on: 1, thin: 1 }),
          ],
        }),
      },
      // Ours: a lowercase d with feet. No arms: the one tall ear, dipped in custard, does the talking.
      dollop: {
        label: "Dollop",
        hidden: true,
        suits: "",
        draw: () => ({
          eyes: [22, 140, "a", 13],
          cx: 110,
          head: [118, 82, 70, 142],
          crop: [10, 15, 216],
          top: [
            ...[92, 146].map((x) => layer("", "a", R(x - 16, 188, 32, 36, 14), { z: 4 })),
            layer("earR", "a", "M164 128V46", { w: 48, at: [164, 128], k: 3 }),
            layer(
              "earR",
              "p",
              "M140 46A24 24 0 0 1 188 46V68C188 78 176 78 175 68C174 62 167 62 166 68V80C165 92 151 92 150 80V70C149 64 140 66 140 58Z",
              { at: [164, 128], k: 3, on: 1, bleed: 1.2 },
            ),
            layer("", "a", F(118, 146, 70, 66, 64, 0.66, 0.72)),
          ],
        }),
      },
    };

    // ---------- your own: a body outline you can pull about, and parts that always sit on it ----------
    // A recipe is text like "shape.pear_ears.cat.110_mouth.grin": each part is its type, then its numbers in the order given here as [least, most, usual].
    const PARTS = {
      body: { types: ["one", "two"], size: [70, 135, 100] },
      eyes: {
        types: ["two", "one", "three"],
        size: [60, 170, 100],
        pos: [-60, 50, -8],
        gap: [12, 62, 28],
        side: [-60, 60, 0], // only on a body made from a logo, where the middle isn't always the place for a face
      },
      mouth: {
        types: [
          "none",
          "smile",
          "grin",
          "cat",
          "line",
          "ooh",
          "fangs",
          "teeth",
          "beak",
          "bill",
          "snout",
          "muzzle",
          "tash",
        ],
        size: [60, 170, 100],
        pos: [8, 60, 25],
      },
      mask: { types: ["none", "face", "discs", "bandit", "patches", "visor"], size: [70, 130, 100] },
      cheeks: { types: ["none", "blush"], size: [60, 160, 100] },
      ears: {
        types: ["none", "cat", "bear", "rabbit", "floppy", "side", "horns", "antlers", "feelers", "frills", "tufts"],
        size: [55, 160, 100],
        pos: [8, 92, 36],
        tilt: [-50, 50, 0],
      },
      top: {
        types: [
          "none",
          "sprout",
          "leaf",
          "hair",
          "curl",
          "feeler",
          "horn",
          "flame",
          "spikes",
          "bow",
          "beanie",
          "cap",
          "party",
          "tophat",
          "crown",
          "grad",
          "hardhat",
          "halo",
        ],
        size: [60, 150, 100],
        tilt: [-35, 35, 0],
      },
      arms: {
        types: ["none", "short", "long", "noodle", "wings", "fins", "claws"],
        size: [60, 150, 100],
        pos: [-50, 50, 6],
      },
      hold: {
        types: ["none", "flag", "balloon", "heart", "wand", "flower", "mug", "pencil", "lens", "megaphone"],
        size: [70, 150, 100],
      },
      feet: {
        types: ["none", "blocks", "shoes", "bird", "noodle", "wheels", "tentacles"],
        size: [65, 140, 100],
        gap: [12, 60, 26],
      },
      tail: {
        types: ["none", "cat", "fluffy", "stub", "dragon", "fish", "curl"],
        size: [55, 150, 100],
        pos: [-70, 10, 0],
        tilt: [-40, 40, 0],
      },
      mark: {
        types: ["none", "belly", "stripes", "forehead", "spots", "dip", "buttons", "heart", "star", "bolt", "logo"],
        size: [60, 150, 100],
      },
      finish: { types: ["satin", "matte", "glossy", "metal"], depth: [35, 130, 100] },
    };
    const FIELDS = Object.fromEntries(Object.entries(PARTS).map(([k, v]) => [k, Object.keys(v).slice(1)])),
      USUAL = { mouth: "smile", arms: "short", feet: "blocks" };
    // A body is 19 distances from its middle to its edge, from the top round to the bottom, the same on both sides.
    const RAYS = 19,
      turn = (i) => (i * PI) / 18,
      LEAST = 26,
      MOST = 108,
      round2 =
        (w, up, dn, n, m = n) =>
        (t) => {
          const c = cos(t),
            e = c > 0 ? n : m;
          return (abs(sin(t) / w) ** e + abs(c / (c > 0 ? up : dn)) ** e) ** (-1 / e);
        };
    const bump = (t, at, wide) => exp(-(((t - at) / wide) ** 2));
    const SHAPES = Object.fromEntries(
      Object.entries({
        round: round2(76, 74, 74, 2.1),
        egg: round2(70, 88, 66, 2, 2.5),
        pear: (t) => round2(76, 92, 62, 2, 2.7)(t) * (1 - 0.16 * bump(t, 0.95, 0.42)),
        square: round2(74, 70, 70, 4.2),
        pill: round2(56, 88, 88, 2.9),
        bean: round2(94, 60, 60, 2.7),
        gumdrop: round2(78, 86, 56, 2, 5),
        drop: (t) => round2(72, 70, 70, 2)(t) + 34 * bump(t, 0, 0.3),
        triangle: (t) =>
          (58 / cos((t % ((2 * PI) / 3)) - PI / 3)) * (1 - 0.13 * bump(t, 0, 0.3) - 0.14 * bump(t, (2 * PI) / 3, 0.32)),
        heart: (t) =>
          78 - 26 * bump(t, 0, 0.3) + 10 * bump(t, 0.75, 0.4) + 12 * bump(t, PI, 0.42) - 7 * bump(t, 2.2, 0.4),
        star: (t) => 74 + 18 * cos(5 * t),
        flower: (t) => 77 + 7 * cos(6 * t),
        cloud: (t) =>
          round2(84, 60, 52, 2.2, 3.6)(t) + 15 * bump(t, 0.12, 0.42) + 11 * bump(t, 1.3, 0.32) - 5 * bump(t, 0.75, 0.2),
        peak: (t) => round2(84, 80, 58, 1.35, 4)(t),
        bell: (t) => round2(84, 84, 60, 1.7, 4.4)(t) * (1 - 0.1 * bump(t, 1.05, 0.35)),
      }).map(([k, f]) => [k, Array.from({ length: RAYS }, (_, i) => f(turn(i)))]),
    );
    // Whatever is asked for, neighbours stay close enough together to make a soft edge.
    function calm(r) {
      r = r.map((v) => clamp(+v || LEAST, LEAST, MOST));
      if (r.every((v, i) => !i || (v / r[i - 1] > 0.71 && v / r[i - 1] < 1.409))) return r.map(n1);
      for (let n = 0; n < 3; n++)
        for (const d of [1, -1])
          for (let i = d > 0 ? 1 : RAYS - 2; i >= 0 && i < RAYS; i += d)
            r[i] = clamp(r[i], r[i - d] * 0.72, r[i - d] * 1.39);
      return r.map(n1);
    }
    const thick = (r) =>
        r
          .map((v) =>
            round(v * 10)
              .toString(36)
              .padStart(2, "0"),
          )
          .join(""),
      thin = (t) => Array.from({ length: RAYS }, (_, i) => parseInt(t.substr(i * 2, 2), 36) / 10);
    // A logo is text too, made by logo.js: where the face goes, then a colour and an outline for each layer, the whole shape first.
    // Every number is two letters, 0 to 240 in steps of a fifteenth. C and L are left out of the alphabet: they start curves and lines.
    const LETTERS = "0123456789ABDEFGHIJKMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
      LOGO = (() => {
        const p = "[0-9ABD-KM-Za-z]{4}",
          loop = `${p}(?:L(?:${p})+|C(?:${p}${p}${p})+)+`;
        return RegExp(`^(?:${p}){3}(?:\\.(?:[0-9a-f]{6}|c)\\.${loop}(?:-${loop})*){1,7}$`);
      })(),
      LONGEST = 9000;
    const number = (v) => {
        const n = clamp(round(v * 15), 0, 3599);
        return LETTERS[Math.floor(n / 60)] + LETTERS[n % 60];
      },
      numbers = (t) =>
        Array.from(
          { length: t.length / 2 },
          (_, i) => (LETTERS.indexOf(t[2 * i]) * 60 + LETTERS.indexOf(t[2 * i + 1])) / 15,
        );
    function artwork(text) {
      const [face, ...rest] = text.split("."),
        layers = [];
      for (let i = 0; i < rest.length; i += 2) {
        const edges = [];
        let d = "";
        for (const loop of rest[i + 1].split("-")) {
          let at = numbers(loop.slice(0, 4));
          const first = at;
          d += "M" + at.map(n2).join(" ");
          for (const [, kind, t] of loop.slice(4).matchAll(/([CL])([^CL]+)/g)) {
            const v = numbers(t),
              step = kind === "C" ? 6 : 2;
            for (let j = 0; j < v.length; j += step) {
              const p = v.slice(j, j + step),
                from = at;
              d += kind + p.map((x, k) => (k ? " " : "") + n2(x)).join("");
              at = p.slice(-2);
              for (let k = 1, last = from; k <= (step === 6 ? 8 : 1); k++) {
                const u = k / 8,
                  w = 1 - u,
                  to =
                    step === 2
                      ? at
                      : [0, 1].map(
                          (a) => w ** 3 * from[a] + 3 * u * w * w * p[a] + 3 * u * u * w * p[a + 2] + u ** 3 * p[a + 4],
                        );
                edges.push([last, to]);
                last = to;
              }
            }
          }
          edges.push([at, first]);
          d += "Z";
        }
        layers.push({ ink: rest[i], d, edges });
      }
      // It balances on the middle of its weight, not of its width.
      let area = 0,
        sum = 0,
        w = 0,
        h = 0;
      for (const [[a, b], [c, e]] of layers[0].edges) {
        const k = a * e - c * b;
        area += k;
        sum += (a + c) * k;
        w = max(w, a);
        h = max(h, b);
      }
      return { face: numbers(face), layers, w, h, mid: area ? clamp(sum / (3 * area), w * 0.25, w * 0.75) : w / 2 };
    }
    // How much a logo this wide and high is scaled to be as big as the other bodies.
    const logoScale = (w, h) => min(150 / sqrt(max(1, w * h)), 196 / max(1, w), 166 / max(1, h));
    // A logo standing where a body would. Its sides differ, so everything is asked for one side at a time: s is -1 for the left, 1 for the right.
    function standing({ layers, w, h, mid }, low, neck) {
      const k = logoScale(w, h),
        tall = h * k,
        wide = (w * k) / 2,
        // where the outline crosses a line: i 1 for a height, giving xs; i 0 for an x, giving heights
        cuts = (edges, v, i) =>
          edges
            .filter(([p, q]) => p[i] <= v !== q[i] <= v)
            .map(([p, q]) => p[1 - i] + ((q[1 - i] - p[1 - i]) * (v - p[i])) / (q[i] - p[i])),
        shape = layers[0].edges,
        // on a small body the head sinks until it rests on the neck, even when it is hollow underneath
        touch = max(...[-14, 0, 14].flatMap((x) => cuts(shape, mid + x / k, 0)), h * 0.6) * k,
        top = neck ? neck + 7 - touch : low - tall,
        place = ([x, y]) => [120 + (x - mid) * k, top + y * k],
        back = (x, y) => [(x - 120) / k + mid, (y - top) / k],
        over = (edges, x, y) => {
          const [a, b] = back(x, y);
          return cuts(edges, b, 1).filter((v) => v > a).length % 2 === 1;
        },
        inside = (x, y) => over(shape, x, y),
        row = (y) => cuts(shape, back(0, y)[1], 1).map((x) => (x - mid) * k),
        column = (x) => cuts(shape, back(x, 0)[0], 0).map((y) => top + y * k),
        out = (y, s) => max(0, ...row(y).map((x) => x * s)),
        under = (x) => max(...column(x), top);
      const best = (from, to, cost) => {
        let at = from,
          least = Infinity;
        for (let v = from; v <= to; v += 3) {
          const c = cost(v);
          if (c < least) [at, least] = [v, c];
        }
        return at;
      };
      return {
        k,
        wide,
        half: tall / 2,
        cy: top + tall / 2,
        place,
        inside,
        out,
        under,
        // the unbroken stretch of logo to each side of a point
        span: (x, y) => {
          const l = row(y).map((v) => v + 120);
          return [x - max(-999, ...l.filter((v) => v <= x)), min(999, ...l.filter((v) => v > x)) - x];
        },
        // what is on top at a point: the body, or one of the logo's own colours
        tone: (x, y) => {
          const i = layers.findLastIndex((l) => over(l.edges, x, y));
          return i < 1 ? "a" : layers[i].ink === "c" ? "c" : String(i);
        },
        // an arm goes near the height asked for, where there is something to hold it and the hand isn't hidden behind the logo
        shoulder: (s, y, hand) =>
          best(
            top + tall * 0.12,
            top + tall * 0.86,
            (v) =>
              abs(v - y) +
              (wide - out(v, s)) * 0.5 +
              (out(v, s) < 12 ? 500 : 0) +
              (inside(120 + s * (out(v, s) - 9 + hand[0]), v + hand[1]) ? 45 : 0),
          ),
        // a leg goes near the place asked for, where the logo comes down lowest
        hip: (s, x, least) => best(least, max(least, wide), (v) => abs(v - x) + (low - under(120 + s * v)) * 0.7),
        // a hat goes over the face, or on a peak close by
        peak: (x) => {
          const y = (v) => min(...column(v), top + tall),
            at = best(x - wide * 0.5, x + wide * 0.5, (v) => abs(v - x) * 1.6 + y(v));
          return [at, y(at)];
        },
        // from the middle outwards at an angle, to the edge
        rim: (a, s) => {
          for (let r = 190; r > 20; r -= 2) if (inside(120 + s * r * sin(a), top + tall / 2 - r * cos(a))) return r;
          return 20;
        },
      };
    }
    // Any text or object in, a complete recipe out.
    function recipe(from = "") {
      const said =
          typeof from === "string"
            ? Object.fromEntries(
                from
                  .slice(0, LONGEST + 600)
                  .split("_")
                  .map((p) => {
                    const [k, ...v] = p.split(".");
                    return [k, v];
                  }),
              )
            : from || {},
        out = {};
      const s = said.shape,
        name = Array.isArray(s) && s.length !== RAYS ? s[0] : s;
      out.shape = Array.isArray(name)
        ? calm(name)
        : Object.hasOwn(SHAPES, name)
          ? name
          : /^[0-9a-z]{38}$/.test(name)
            ? calm(thin(name))
            : "round";
      for (const [k, p] of Object.entries(PARTS)) {
        const v = said[k] || {},
          l = Array.isArray(v) ? v : typeof v === "string" ? [v] : [v.type, ...FIELDS[k].map((f) => v[f])];
        out[k] = { type: p.types.includes(l[0]) ? l[0] : USUAL[k] || p.types[0] };
        FIELDS[k].forEach((f, i) => {
          const [a, b, d] = p[f],
            x = l[i + 1];
          out[k][f] = x === undefined || x === "" || !Number.isFinite(+x) ? d : round(clamp(+x, a, b));
        });
      }
      const mark = [said.logo || ""].flat().join(".");
      out.logo = mark.length <= LONGEST && LOGO.test(mark) ? mark : "";
      const c = said.colors || [],
        tint = (x) => (/^#?[0-9a-f]{6}$/i.test(x || "") ? "#" + x.replace("#", "").toLowerCase() : "");
      out.colors = [tint(c[0]), tint(c[1])];
      return out;
    }
    function pack(from) {
      const q = recipe(from),
        l = [];
      if (q.shape !== "round") l.push("shape." + (typeof q.shape === "string" ? q.shape : thick(q.shape)));
      for (const k in PARTS) {
        const v = FIELDS[k].map((f) => (q[k].type === "none" || q[k][f] === PARTS[k][f][2] ? "" : q[k][f]));
        while (v.length && v.at(-1) === "") v.pop();
        if (v.length || q[k].type !== (USUAL[k] || PARTS[k].types[0])) l.push([k, q[k].type, ...v].join("."));
      }
      if (q.colors.some(Boolean)) l.push("colors." + q.colors.map((c) => c.slice(1)).join("."));
      if (q.logo) l.push("logo." + q.logo);
      return l.join("_");
    }
    const edge = (shape) => (typeof shape === "string" ? SHAPES[shape] : shape);
    // The distances from a middle point out to any closed line of points: how a scribble, or a stretched body, becomes an outline.
    function rays(pts, x, y) {
      return Array.from({ length: RAYS }, (_, i) => {
        const dx = sin(turn(i)),
          dy = -cos(turn(i));
        return max(
          ...[1, -1].map((s) => {
            let far = 0;
            pts.forEach((p, j) => {
              const q = pts[(j + 1) % pts.length],
                ax = (p[0] - x) * s,
                ay = p[1] - y,
                bx = (q[0] - x) * s,
                by = q[1] - y,
                u = ax * dy - ay * dx,
                v = bx * dy - by * dx;
              if (u * v <= 0 && u !== v) {
                const k = u / (u - v),
                  d = (ax + (bx - ax) * k) * dx + (ay + (by - ay) * k) * dy;
                far = max(far, d);
              }
            });
            return far;
          }),
        );
      });
    }
    const spots = (r, x, y) => {
      const h = r.map((v, i) => [x + v * sin(turn(i)), y - v * cos(turn(i))]);
      return [
        ...h,
        ...h
          .slice(1, -1)
          .reverse()
          .map(([a, b]) => [2 * x - a, b]),
      ];
    };
    const knot = (p, i) => {
        const n = p.length,
          [a, b, c, d] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]];
        return [
          [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6],
          [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6],
          c,
        ];
      },
      at2 = (p) => `${n1(p[0])} ${n1(p[1])}`;
    const loop = (p) => `M${at2(p[0])}${p.map((_, i) => "C" + knot(p, i).map(at2).join(" ")).join("")}Z`,
      dense = (p) =>
        p.flatMap((b, i) => {
          const [u, v, c] = knot(p, i);
          return [0, 0.25, 0.5, 0.75].map((t) =>
            [0, 1].map(
              (k) => (1 - t) ** 3 * b[k] + 3 * t * (1 - t) ** 2 * u[k] + 3 * t * t * (1 - t) * v[k] + t ** 3 * c[k],
            ),
          );
        });
    const stretch = (r, sx, sy) =>
      calm(
        rays(
          dense(spots(r, 0, 0)).map(([x, y]) => [x * sx, y * sy]),
          0,
          0,
        ),
      );

    // The parts, each drawn round its own 0 0, growing up and to the right: [tone, path, options].
    const O = (x, y, rx, ry = rx) => F(x, y, rx, ry, ry, 0.552),
      HEART = "M0 -10C6 -26 28 -24 28 -6C28 8 12 16 0 26C-12 16 -28 8 -28 -6C-28 -24 -6 -26 0 -10Z",
      STAR = burst(0, 0, 13, 25, 5),
      BOLT = "M6 -26L-14 4L-1 4L-6 26L14 -6L1 -6Z";
    const PIECES = {
      ears: {
        cat: [
          ["a", "M-25 14L0 -38L25 14Z", { pad: 15 }],
          ["b", "M-12 4L0 -20L12 4Z", { pad: 7, on: 1 }],
        ],
        bear: [
          ["a", O(0, -9, 25)],
          ["b", O(0, -10, 13), { on: 1 }],
        ],
        rabbit: [
          ["a", "M0 12C-4 -16 -3 -42 3 -62", { w: 31 }],
          ["b", "M0 0C-3 -18 -2 -40 3 -56", { w: 11, on: 1, thin: 1 }],
        ],
        floppy: [["b", "M-10 0C16 -10 36 16 34 50C32 70 12 70 8 50C6 32 0 16 -10 0Z", { pad: 10, z: 18, level: 1 }]],
        side: [
          ["a", "M-10 -8C12 -24 42 -18 50 -2C38 12 10 14 -10 8Z", { pad: 9, level: 1 }],
          ["b", "M6 -6C18 -12 32 -9 38 -2C30 4 16 5 6 2Z", { pad: 5, on: 1, level: 1 }],
        ],
        horns: [["b", "M-13 10C-16 -14 -10 -34 10 -46C8 -28 14 -8 13 10Z", { pad: 7 }]],
        antlers: [["b", "M0 12C-2 -12 4 -28 6 -52M3 -20Q20 -22 24 -42M1 -8Q-14 -14 -16 -30", { w: 10 }]],
        feelers: [
          ["b", "M0 12C-2 -12 4 -28 14 -38", { w: 8 }],
          ["p", O(16, -42, 11)],
        ],
        frills: [["b", "M-6 6Q-6 -20 -14 -36M4 8Q14 -10 14 -32M10 14Q28 6 36 -12", { w: 14 }]],
        tufts: [["a", "M-28 16L14 -36L24 16Z", { pad: 13 }]],
      },
      top: {
        sprout: [
          ["b", "M-1 6C-4 -18 -22 -34 -52 -32C-50 -6 -30 8 -1 6Z", { pad: 6 }],
          ["b", "M1 6C2 -24 22 -46 58 -46C58 -12 36 8 1 6Z", { pad: 6 }],
        ],
        leaf: [
          ["b", "M0 8C-2 -20 8 -44 40 -52C44 -20 28 4 0 8Z", { pad: 7 }],
          ["d", "M6 -2C12 -18 20 -30 30 -40", { w: 5, on: 1, thin: 1 }],
        ],
        hair: [["b", "M-10 10C-24 -6 -26 -18 -20 -28M0 10C-6 -14 0 -30 10 -38M10 10C14 -6 24 -14 34 -14", { w: 15 }]],
        curl: [["a", "M0 12C-10 -16 6 -36 22 -28C34 -20 24 -6 14 -12", { w: 13 }]],
        feeler: [
          ["b", "M0 12L0 -28", { w: 9 }],
          ["p", O(0, -36, 13)],
        ],
        horn: [
          ["p", "M-13 10L0 -56L13 10Z", { pad: 8 }],
          ["d", "M-10 -4L9 -12M-6 -22L6 -28", { w: 5, on: 1, thin: 1 }],
        ],
        flame: [
          [
            "b",
            "M0 14C-30 8 -32 -18 -14 -36C-12 -26 -6 -24 -4 -28C-6 -44 4 -56 14 -62C12 -44 32 -32 28 -8C26 6 14 14 0 14Z",
            { pad: 6 },
          ],
          ["p", "M0 10C-14 6 -14 -8 -2 -20C2 -12 14 -10 12 0C11 8 6 10 0 10Z", { pad: 4, on: 1 }],
        ],
        spikes: [["b", "M-42 22L-34 -12L-14 8ZM-20 10L0 -36L20 10ZM14 8L34 -12L42 22Z", { pad: 12 }]],
        bow: [
          [
            "p",
            "M0 0C-12 -20 -40 -26 -42 -4C-42 18 -14 14 0 0C12 -20 40 -26 42 -4C42 18 14 14 0 0Z",
            { pad: 6, z: 26 },
          ],
          ["b", O(0, -1, 11), { z: 40 }],
        ],
        beanie: [
          ["p", O(0, -56, 13), { z: 4 }],
          ["b", "M-40 0C-42 -36 -24 -50 0 -50C24 -50 42 -36 40 0Z", { pad: 6, z: 6, hat: 1 }],
          ["p", "M-41 0Q0 8 41 0", { w: 17, z: 16 }],
        ],
        cap: [
          ["b", "M-39 0C-40 -32 -22 -44 0 -44C22 -44 40 -32 39 0Z", { pad: 6, z: 6, hat: 1 }],
          ["p", "M-6 4Q38 2 68 10", { w: 13, z: 18 }],
          ["p", O(0, -48, 6), { z: 6 }],
        ],
        party: [
          ["p", "M-24 0L0 -62L24 0Z", { pad: 9, z: 4, hat: 0.7 }],
          ["b", "M-19 -10L17 -4M-10 -32L9 -28", { w: 8, on: 1, thin: 1 }],
          ["b", O(0, -68, 10), { z: 4 }],
        ],
        tophat: [
          ["b", "M-26 -2L-30 -52L30 -52L26 -2Z", { pad: 9, z: 6, hat: 1 }],
          ["p", "M-28 -13Q0 -9 28 -13", { w: 11, on: 1, puff: 3 }],
          ["b", "M-48 0Q0 8 48 0", { w: 13, z: 14 }],
        ],
        crown: [["p", "M-32 0L-38 -36L-18 -18L0 -44L18 -18L38 -36L32 0Q0 8 -32 0Z", { pad: 9, z: 8, hat: 1 }]],
        grad: [
          ["b", "M-30 -26L-30 -2Q0 10 30 -2L30 -26Z", { pad: 8, z: 4, hat: 1 }],
          ["b", "M-56 -32L0 -52L56 -32L0 -12Z", { pad: 8, z: 18, fat: 0.5 }],
          ["p", "M0 -32Q34 -28 40 -4", { w: 6, z: 32 }],
          ["p", O(40, -1, 7), { z: 32 }],
        ],
        hardhat: [
          ["p", "M-41 0C-42 -34 -24 -48 0 -48C24 -48 42 -34 41 0Z", { pad: 6, z: 6, hat: 1 }],
          ["b", "M0 -46L0 -10", { w: 11, on: 1, puff: 4 }],
          ["p", "M-50 2Q0 11 50 2", { w: 12, z: 16 }],
        ],
        halo: [["p", O(0, -26, 30, 9), { w: 8, z: 0 }]],
      },
      arms: {
        short: [["a", "M0 0Q21 9 24 31", { w: 21 }]],
        long: [["a", "M0 0Q26 14 24 47", { w: 21 }]],
        noodle: [
          ["k", "M-4 0Q32 4 27 38", { w: 8 }],
          ["b", O(27, 45, 12)],
        ],
        wings: [["b", "M-6 -10C20 4 30 32 20 58C6 50 -4 30 -6 -10Z", { pad: 10, z: -4 }]],
        fins: [["b", "M-6 -9C16 -16 32 -10 36 2C22 13 6 15 -6 10Z", { pad: 8, k: 0.35 }]],
        claws: [
          ["a", "M-4 4Q26 6 25 -22", { w: 15, k: 0.18 }],
          ["a", "M25 -18C-1 -26 2 -58 19 -66L23 -44L37 -65C52 -52 48 -20 25 -18Z", { pad: 7, k: 0.18, z: 4 }],
        ],
      },
      hold: {
        flag: [
          ["k", "M0 16L0 -56", { w: 6 }],
          ["p", "M4 -53L40 -43L4 -30Z", { pad: 6, fat: 0.4 }],
        ],
        balloon: [
          ["k", "M0 4Q9 -20 4 -44", { w: 3.5 }],
          ["p", O(4, -66, 21, 24)],
        ],
        heart: [
          ["p", HEART.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${n1(x * 0.8)} ${n1(y * 0.8 - 14)}`), { pad: 3 }],
        ],
        wand: [
          ["k", "M0 14L0 -30", { w: 6 }],
          ["p", burst(0, -44, 9, 18, 5), { pad: 7 }],
        ],
        flower: [
          ["b", "M0 14L0 -32", { w: 6 }],
          ["p", Array.from({ length: 6 }, (_, i) => O(12 * cos(i * 1.047), -44 + 12 * sin(i * 1.047), 9)).join("")],
          ["b", O(0, -44, 8), { on: 1, puff: 6 }],
        ],
        mug: [
          ["p", "M14 -26C30 -30 32 -6 14 -8", { w: 6 }],
          ["p", "M-13 -32L15 -32L13 0L-11 0Z", { pad: 8 }],
          ["b", "M-5 -46Q-10 -54 -4 -60M8 -46Q3 -54 9 -60", { w: 5 }],
        ],
        pencil: [
          ["b", "M-7 12L7 12", { w: 11 }],
          ["p", "M-7 6L-7 -36L0 -52L7 -36L7 6Z", { pad: 5 }],
          ["k", "M-3 -47L0 -54L3 -47Z", { pad: 4, on: 1, puff: 3 }],
        ],
        lens: [
          ["b", "M0 14L0 -14", { w: 9 }],
          ["b", O(0, -35, 19), { w: 8 }],
        ],
        megaphone: [
          ["b", "M4 -8L4 10", { w: 9 }],
          ["p", "M-6 -20L-6 -6L10 -6L36 8L36 -36L10 -20Z", { pad: 7 }],
        ],
      },
      tail: {
        cat: [["b", "M-10 6C46 14 54 -24 36 -54", { w: 19 }]],
        fluffy: [
          ["a", "M-14 4C36 14 68 -20 52 -74C38 -50 16 -44 -2 -30Z", { pad: 16 }],
          ["c", "M61 -42C64 -56 60 -66 54 -78Q48 -82 44 -76C36 -62 28 -54 18 -50C32 -36 48 -34 61 -42Z", { on: 1 }],
        ],
        stub: [["b", O(6, -2, 19)]],
        dragon: [
          ["p", "M22 -4L36 -30L46 -8ZM44 -18L52 -46L62 -26Z", { pad: 7, z: -8 }],
          ["a", "M-12 -14C28 -4 52 -16 66 -44C78 -8 44 28 -12 22Z", { pad: 9 }],
        ],
        fish: [["b", "M-8 0C10 -30 30 -44 42 -40C38 -22 36 -12 36 0C36 12 38 24 42 40C28 42 10 28 -8 0Z", { pad: 9 }]],
        curl: [["b", "M-8 2C18 12 34 -4 25 -17C15 -28 2 -14 14 -6C27 2 42 -6 45 -20", { w: 9 }]],
      },
      mouth: {
        smile: [["e", "M-16 -4Q0 12 16 -4", { w: 6.5, thin: 1 }]],
        grin: [
          ["e", "M-20 -6L20 -6C19 10 10 17 0 17C-10 17 -19 10 -20 -6Z", { pad: 5 }],
          ["p", "M-10 11C-6 4 6 4 10 11C6 16 -6 16 -10 11Z", { pad: 2 }],
        ],
        cat: [["e", "M-18 -2Q-9 10 0 -2Q9 10 18 -2", { w: 6, thin: 1 }]],
        line: [["e", "M-13 2L13 2", { w: 6.5, thin: 1 }]],
        ooh: [["e", O(0, 3, 8, 10)]],
        fangs: [
          ["c", "M-14 0L-5 1L-10 13ZM14 0L5 1L10 13Z", { pad: 3 }],
          ["e", "M-20 -3Q0 7 20 -3", { w: 6.5, thin: 1 }],
        ],
        teeth: [
          ["c", "M-7 3L-1.5 3L-1.5 13L-7 13ZM1.5 3L7 3L7 13L1.5 13Z", { pad: 3 }],
          ["e", "M-18 -4Q0 9 18 -4", { w: 6.5, thin: 1 }],
        ],
        beak: [["p", "M-11 -5L11 -5L0 10Z", { pad: 9, puff: 9 }]],
        bill: [["p", F(0, 2, 27, 9, 12, 0.7), { puff: 14 }]],
        snout: [
          ["b", F(0, 2, 27, 17, 17, 0.72), { puff: 14 }],
          ["k", O(-9, 2, 4, 6) + O(9, 2, 4, 6)],
        ],
        muzzle: [
          ["c", O(0, 3, 29, 21), { puff: 9 }],
          ["k", F(0, -5, 11, 7, 8, 0.7, 0.55), { gloss: 1 }],
        ],
        tash: [
          ["e", "M0 -1C10 -11 20 -2 30 -7C28 9 8 13 0 5C-8 13 -28 9 -30 -7C-20 -2 -10 -11 0 -1Z", { pad: 4, puff: 6 }],
        ],
      },
    };
    const HATS = ["beanie", "cap", "party", "tophat", "crown", "grad", "hardhat"],
      HAND = { short: [24, 29], long: [24, 46], noodle: [27, 45], wings: [19, 54] },
      LONG = { short: 42, long: 58, noodle: 58, wings: 66, fins: 18, claws: 8 },
      LEG = { none: 0, blocks: 20, shoes: 8, bird: 8, noodle: 42, wheels: 17, tentacles: 24 };
    const pairs = (d, f) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => at2(f(+x, +y))),
      spin =
        (x, y, a, k, m = 1) =>
        (u, v) => [x + m * k * (u * cos(a) - v * sin(a)), y + k * (u * sin(a) + v * cos(a))];

    function own({ parts, extra }) {
      const q = recipe(parts),
        art = q.logo ? artwork(q.logo) : null,
        worn = art && q.mark.type === "logo", // on its chest; otherwise the logo is the body
        R0 = edge(q.shape),
        two = q.body.type === "two",
        g = two ? "head" : "",
        bs = q.body.size / 100,
        low = 224 - LEG[q.feet.type] * (q.feet.type === "noodle" ? (q.feet.size + 100) / 200 : 1),
        ty = low - 33 * bs,
        neck = two ? n1(ty - 26 * bs) : 0,
        B = art && !worn ? standing(art, low, neck) : null,
        depth = q.finish.depth / 100,
        ends = spots(R0, 0, 0),
        dn = B ? B.half : max(...ends.map((p) => p[1])),
        up = B ? B.half : -min(...ends.map((p) => p[1])),
        wide = B ? B.wide : max(...R0.map((r, i) => r * sin(turn(i))));
      const cy = B ? B.cy : two ? neck + 7 - dn : low - dn,
        line = dense(spots(R0, 120, cy)),
        tw = 43 * bs,
        top = [],
        knobs = {},
        deg = PI / 180,
        kb = clamp((B ? sqrt(wide * dn) : wide) / 76, 0.62, 1.2);
      const half = (y) => {
        if (B) return min(B.out(y, 1), B.out(y, -1));
        let w = 0;
        line.forEach((p, i) => {
          const n = line[(i + 1) % line.length];
          if ((p[1] - y) * (n[1] - y) <= 0 && p[1] !== n[1])
            w = max(w, p[0] + ((n[0] - p[0]) * (y - p[1])) / (n[1] - p[1]) - 120);
        });
        return w;
      };
      const girth = two ? (y) => tw * sqrt(max(0, 1 - abs((y - ty) / (y < ty ? 44 * bs : 33 * bs)) ** 2.3)) : half,
        under = (x) => {
          if (two) return ty + 33 * bs * max(0, 1 - abs(x / tw) ** 2.3) ** 0.43;
          if (B) return B.under(120 + x);
          let b = 0;
          line.forEach((p, i) => {
            const n = line[(i + 1) % line.length],
              a = 120 + x;
            if ((p[0] - a) * (n[0] - a) <= 0) b = max(b, p[1], n[1]);
          });
          return b || cy;
        };
      const add = (part, group, pieces, f, k, o = {}) =>
        pieces.forEach(([t, d, l = {}]) =>
          top.push(
            layer(group, o.tone && t === "a" ? o.tone : t, pairs(d, f), {
              ...l,
              ...(l.w ? { w: n1(l.w * k) } : {}),
              ...(l.pad ? { pad: n1(l.pad * k) } : {}),
              z: (l.z || 0) + (o.z || 0),
              ...(o.on && { on: 1 }),
              ...(o.at && { at: o.at }),
              part,
              ...(o.tip && { tip: o.tip }),
            }),
          ),
        );
      const pair = (part, group, pieces, s, x, y, a, k, o) =>
        add(
          part,
          group,
          pieces,
          (u, v) => {
            const [X, Y] = spin(x, y, a, k)(u, v);
            return [120 + s * (X - 120), Y];
          },
          k,
          o,
        );

      // face first, so everything else can keep out of its way
      const n = { one: 1, two: 2, three: 3 }[q.eyes.type],
        glasses = extra === "glasses",
        face = q.mask.type;
      let er = 10 * (q.eyes.size / 100) * (n === 1 ? 1.5 : 1) * clamp(kb, 0.75, 1.1),
        ey = clamp(cy + q.eyes.pos * kb, cy - up + er * 2.3 + 6, cy + dn - er * 2.6 - 14);
      const roomy = min(wide * 0.62, 40 * kb),
        ys = Array.from({ length: 30 }, (_, i) => cy - up + 12 + ((up + dn - 34) * i) / 29);
      if (!B && half(ey) < roomy)
        ey =
          ys.filter((y) => half(y) >= roomy).sort((a, b) => abs(a - ey) - abs(b - ey))[0] ??
          ys.reduce((a, b) => (half(b) > half(a) ? b : a)); // a pinched waist is no place for eyes
      let room = half(ey) - 7,
        fx = 120;
      er = min(er, room / (n === 1 ? 1.9 : 3.3));
      let gap =
        n === 1
          ? 0
          : clamp(
              q.eyes.gap * kb,
              max(er * (n === 3 ? 2.2 : 1.3), glasses ? min(20, room - er - 1) : 0),
              max(er * 1.3, room - er * 1.9),
            );
      if (B) {
        const [x, y] = B.place(art.face);
        er = max(2, art.face[3] * B.k * (q.eyes.size / 100) * (n === 1 ? 1.5 : 1));
        gap = n === 1 ? 0 : max(er * 1.15, art.face[2] * B.k * (q.eyes.gap / 28)) * (n === 3 ? 1.35 : 1);
        // moved about by hand, it goes as far as there is logo to be on
        for (let t = 1; t > -0.01; t -= 0.05) {
          fx = x + q.eyes.side * kb * t;
          ey = y + (q.eyes.pos + 8) * kb * t;
          if ([-gap, gap].every((v) => B.inside(fx + v, ey))) break;
        }
        room = gap + min(...B.span(fx - gap, ey), ...B.span(fx + gap, ey)) - 2;
      }
      ey = n1(ey);
      const beside = B ? min(...B.span(fx, ey)) : half(ey),
        visor = [
          min(beside * 0.84, gap + er * 2.6 + 8) * min(1.1, q.mask.size / 100),
          min(er * 2.1 * (q.mask.size / 100) + 3, cy + dn - ey - 6, ey - cy + up - 5),
        ],
        chin =
          ({ muzzle: 25, snout: 20, grin: 20, bill: 15, fangs: 15, teeth: 15, ooh: 14, beak: 15 }[q.mouth.type] || 10) *
          (q.mouth.size / 100),
        lip = B ? clamp((art.face[5] / 100) * B.k, 0.2, 1.3) : 1, // how big a mouth its place on the logo allows
        my = B
          ? n1(min(ey + max(er * 0.8 + 5, art.face[4] * B.k + (q.mouth.pos - 25) * kb), cy + dn - 3 - chin * lip))
          : n1(
              min(
                max(
                  ey + q.mouth.pos * clamp(kb, 0.8, 1.1),
                  ey + er * (n === 1 ? 1.5 : 0.6) + 9,
                  face === "visor" ? ey + visor[1] + 11 : 0,
                ),
                cy + dn - max(17, 6 + chin),
              ),
            ),
        mk = (q.mouth.size / 100) * (B ? lip : clamp((half(my) - 8) / 34, 0.35, 1)),
        on =
          (B && face === "bandit" ? "" : { face: "c", discs: "c", bandit: "b", patches: "b", visor: "k" }[face]) ||
          (B ? B.tone(fx - gap, ey) : "a"),
        inside = (r, by) => r.map((v, i) => min(v, R0[i] * by));

      // tail and arms go behind the body
      const T = q.tail;
      if (T.type !== "none") {
        const k = (T.size / 100) * kb,
          y0 = clamp(low - 24 * (two ? bs : 1) + T.pos, two ? ty - 30 * bs : cy - up * 0.5, low - 12),
          y = B && !two ? B.shoulder(1, y0, [30, 0]) : y0,
          x = 120 + girth(y) - 8,
          a = T.tilt * deg;
        add("tail", "tail", PIECES.tail[T.type], spin(x, y, a, k), k, { at: [x, y], z: -22 });
        knobs.tail = { at: [x, y], k, tip: spin(x, y, a, k)(46, -46), base: [46, -46] };
      }
      const A = q.arms,
        ax = (y, s = 1) => (B && !two ? B.out(y, s) : girth(y)) - 9;
      let hand = null;
      const ak = (A.size / 100) * (two ? 0.88 * bs : clamp(kb, 0.75, 1.1)),
        level = min(
          two ? ty - 15 * bs : clamp(cy + A.pos, cy - up * 0.55, cy + dn * 0.7),
          222 - (LONG[A.type] || 0) * ak,
        ),
        [al, ay] = [-1, 1].map((s) =>
          B && !two
            ? B.shoulder(
                s,
                level,
                (HAND[A.type] || [28, 10]).map((v) => v * ak),
              )
            : level,
        );
      if (A.type !== "none") {
        const h = HAND[A.type],
          x = 120 + ax(ay);
        for (const s of [-1, 1]) {
          const [u, v] = s > 0 ? [x, ay] : [120 + ax(al, -1), al];
          pair("arms", "arm" + (s < 0 ? "L" : "R"), PIECES.arms[A.type], s, u, v, 0, ak, {
            at: [120 + s * (u - 120), v],
            tone: two ? "b" : "",
          });
        }
        if (h) hand = [x + h[0] * ak, ay + h[1] * ak];
        knobs.arms = { at: [x, ay], k: ak, base: h || [30, -30], tip: spin(x, ay, 0, ak)(...(h || [30, -30])) };
      }

      // feet, then the small body if there is one
      const L = q.feet,
        fk = (L.size / 100) * (two ? 0.86 * bs : clamp(kb, 0.8, 1.1)),
        step = clamp(L.gap * (two ? 0.8 * bs : kb), 15 * fk, B && !two ? wide : max(12, girth(low - 14) + 4)),
        hip = (s) => (B && !two ? B.hip(s, step, 11 * fk) : step),
        leg = (x) => min(under(x), low) - 9,
        // shoes on a logo that doesn't come down to them get a leg
        shin = (t, x, s) => (B && leg(s * x) < 200 ? [[t, `M${x} ${leg(s * x)}L${x} 212`, { w: 13 * fk }]] : []);
      if (L.type !== "none") {
        const F1 = {
          blocks: (x, s) => [
            ["a", `M${x} ${min(leg(s * x), 224 - 14 * fk)}L${x} ${224 - 14 * fk}`, { w: 28 * fk, z: 4 }],
          ],
          shoes: (x, s) => [...shin("a", x, s), ["b", O(x + s * 3, 224 - 10 * fk, 21 * fk, 10 * fk), { z: 20 }]],
          bird: (x, s) => [...shin("p", x, s), ["p", O(x + s * 3, 224 - 8 * fk, 21 * fk, 8 * fk), { z: 24 }]],
          noodle: (x, s) => [
            ["k", `M${x} ${leg(s * x)}L${x} 212`, { w: 8 }],
            ["b", O(x + s * 5, 224 - 10 * fk, 18 * fk, 10 * fk), { z: 8 }],
          ],
          wheels: (x) => [
            ["k", O(x, 224 - 18 * fk, 18 * fk), { z: 16 }],
            ["c", O(x, 224 - 18 * fk, 7 * fk), { on: 1 }],
          ],
        }[L.type];
        if (F1)
          for (const s of [-1, 1])
            add(
              "feet",
              "",
              F1(hip(s), s).map(([t, d, o]) => [t, pairs(d, (x, y) => [120 + s * x, y]), o]),
              (x, y) => [x, y],
              1,
            );
        else {
          const w = max(24, girth(low - 22) - 6),
            m = w > 58 ? 5 : 4;
          for (let i = 0; i < m; i++) {
            const x = 120 + w * ((2 * i) / (m - 1) - 1),
              t = 24 * clamp(fk, 0.8, 1.2);
            top.push(
              layer(
                "",
                i % 2 ? "b" : "a",
                `M${n1(120 + (x - 120) * 0.72)} ${n1(min(leg((x - 120) * 0.72), 200))}Q${n1(x)} ${n1(low - 8)} ${n1(x)} ${n1(224 - t / 2)}`,
                { w: n1(t), z: i % 2 ? -8 : 6, part: "feet" },
              ),
            );
          }
        }
        knobs.feet = { at: [120 + step, 224 - 10 * fk], k: fk };
      }
      const drawn = (d, f) => pairs(d, (x, y) => f([x, y])),
        body = B
          ? layer(g, "a", drawn(art.layers[0].d, B.place), { fat: 0.8 * depth, part: "body" })
          : layer(g, "a", loop(spots(R0, 120, cy)), { fat: 0.8 * depth, part: "body" }),
        inks = B
          ? art.layers
              .slice(1)
              .map((l, i) =>
                layer(g, l.ink === "c" ? "c" : String(i + 1), drawn(l.d, B.place), { on: 1, puff: 1.6, part: "body" }),
              )
          : [];
      if (two)
        top.push(
          layer("", "a", F(120, n1(ty), n1(tw), n1(44 * bs), n1(33 * bs), 0.6, 0.72), {
            fat: 0.65 * depth,
            part: "torso",
          }),
        );

      // markings: on the small body when there is one, otherwise under the face
      const M =
          B && (!two || ["stripes", "dip", "forehead", "spots", "logo"].includes(q.mark.type))
            ? { type: "none", size: 100 }
            : q.mark, // a logo keeps its own markings
        ms = M.size / 100,
        marks = [],
        mark = (group, t, d, o) => marks.push(layer(group, t, d, { on: 1, part: "mark", ...o })),
        from = my + 15 * max(0.7, mk),
        rest = cy + dn - from,
        chest = two ? [120, ty + 4 * bs, 0.62 * bs * ms] : [120, from + rest * 0.44, clamp(rest / 74, 0.25, 0.8) * ms];
      const band = (y1, y2, bend) => {
        y1 = max(y1, cy - up + 2);
        y2 = min(y2, cy + dn - 0.5);
        const ys = Array.from({ length: 9 }, (_, i) => y1 + ((y2 - y1) * i) / 8),
          w = (y) => max(0, half(y) - 0.4),
          side = (s) => ys.map((y) => [120 + s * w(y), y]),
          dip = (y) => [120, y + bend];
        return `M${at2([120 - w(y1), y1])}Q${at2(dip(y1))} ${at2([120 + w(y1), y1])}L${side(1).slice(1).map(at2).join("L")}Q${at2([120, min(y2 + bend, cy + dn - 0.5)])} ${at2([120 - w(y2), y2])}L${side(-1).reverse().slice(1).map(at2).join("L")}Z`;
      };
      if (M.type === "belly") {
        if (two)
          mark(
            "",
            "c",
            F(
              120,
              n1(ty + 5 * bs),
              n1(26 * bs * min(1.25, ms)),
              n1(25 * bs * min(1.25, ms)),
              n1(20 * bs * min(1.2, ms)),
              0.6,
              0.7,
            ),
          );
        else {
          const h = clamp(rest / 2 - 1, 9, up * 0.62),
            y = cy + dn - h - 5,
            w = min(half(y) * 0.74 * ms, wide - 8);
          mark(
            "",
            "c",
            loop(
              Array.from({ length: 28 }, (_, i) => {
                const c = cos((i * PI) / 14),
                  s = sin((i * PI) / 14),
                  e = (t) => Math.sign(t) * abs(t) ** 0.84;
                return [120 + w * e(s), y - h * e(c)];
              }).map(([x, v]) => {
                const m = max(3, half(v) - 5);
                return [clamp(x, 120 - m, 120 + m), v];
              }),
            ),
          );
        }
      }
      if (M.type === "stripes")
        for (let y = from + 2; y < cy + dn - 7; y += 27 * ms) mark(g, "b", band(y, y + 13 * ms, 7));
      if (M.type === "dip") mark(g, "b", band(min(from + rest * (0.55 - 0.4 * ms), cy + dn - 24), cy + dn, 14));
      if (M.type === "forehead") {
        const y = cy - up + 9,
          l = min(17 * ms, ey - er * 1.6 - y);
        if (l > 3)
          mark(
            g,
            "b",
            `M120 ${n1(y)}L120 ${n1(y + l)}` +
              (half(y + 6) > 32
                ? both((s, x) => [`M${x(19 * ms)} ${n1(y + 3)}L${x(17 * ms)} ${n1(y + 3 + l * 0.62)}`]).join("")
                : ""),
            { w: n1(9 * min(1.2, ms)), thin: 1 },
          );
      }
      if (M.type === "spots")
        for (const [a, f, r] of [
          [-38, 0.76, 9],
          [-62, 0.8, 5],
          [30, 0.82, 6],
          [104, 0.8, 8],
          [128, 0.74, 5],
          [-128, 0.78, 10],
          [-105, 0.84, 4],
        ]) {
          const i = abs(a) / 10,
            v = (R0[Math.floor(i)] * (1 - (i % 1)) + R0[Math.ceil(i)] * (i % 1)) * f,
            k = r * ms * kb;
          mark(g, "b", O(120 + v * sin(a * deg), cy - v * cos(a * deg), k, k * 0.92));
        }
      const [hx, hy, hk] = chest,
        pin = (d) => pairs(d, spin(hx, hy, 0, hk));
      if (M.type === "buttons") mark("", "k", pin(O(0, -13, 7) + O(0, 13, 7)), { puff: 5 });
      if (M.type === "heart") mark("", "p", pin(HEART), { pad: n1(5 * hk), puff: 5 });
      if (M.type === "star") mark("", "p", pin(STAR), { pad: n1(9 * hk), puff: 5 });
      if (M.type === "bolt") mark("", "p", pin(BOLT), { pad: n1(6 * hk), puff: 5 });
      if (M.type === "logo" && worn) {
        const w = (two ? 56 * bs : half(from + rest * 0.45) * 1.36) * ms,
          h = (two ? 46 * bs : rest - 18) * ms,
          k = min(w / art.w, h / art.h),
          y = two ? ty + 4 * bs : from + rest * 0.5 - 2,
          on = ([a, b]) => [120 + (a - art.w / 2) * k, y + (b - art.h / 2) * k];
        mark("", "w", F(120, n1(y), n1((art.w * k) / 2 + 7), n1((art.h * k) / 2 + 7), n1((art.h * k) / 2 + 7), 0.86), {
          puff: 3,
        });
        art.layers.forEach((l, i) => mark("", l.ink === "c" ? "c" : String(i), drawn(l.d, on), { puff: 1.6 }));
      }
      if (two) top.push(...marks.filter((l) => !l.g));

      const E1 = q.ears;
      if (E1.type !== "none") {
        const i = E1.pos / 10,
          v = (B ? B.rim(E1.pos * deg, 1) : R0[Math.floor(i)] * (1 - (i % 1)) + R0[Math.ceil(i)] * (i % 1)) - 5,
          x = 120 + v * sin(E1.pos * deg),
          y = cy - v * cos(E1.pos * deg),
          k = (E1.size / 100) * kb,
          set = PIECES.ears[E1.type],
          a = (set[0][2]?.level ? 0 : E1.pos * 0.62 * deg) + E1.tilt * deg,
          tip = { rabbit: [3, -70], floppy: [22, 62], side: [52, 0], bear: [0, -31] }[E1.type] || [0, -48];
        for (const s of [-1, 1]) {
          const r = B ? B.rim(E1.pos * deg, s) - 5 : v,
            [X, Y] = B ? [120 + r * sin(E1.pos * deg), cy - r * cos(E1.pos * deg)] : [x, y];
          pair("ears", "ear" + (s < 0 ? "L" : "R"), set, s, X, Y, a, k, { at: [120 + s * (X - 120), Y], z: -6 });
        }
        knobs.ears = { at: [x, y], k, a: a - E1.tilt * deg, base: tip, tip: spin(x, y, a, k)(...tip) };
      }
      const H = q.top,
        [tx, crown] = B ? B.peak(fx) : [120, cy - R0[0]],
        hat = HATS.includes(H.type),
        P = H.type === "none" ? [] : PIECES.top[H.type],
        putTop = () => {
          const drop = hat ? (B ? clamp(ey - er * 1.3 - 9 - crown, 3, 17) : 17) : 5,
            y = crown + drop,
            fit = B ? B.span(tx, y).reduce((a, b) => a + b) / 2 : half(y),
            k = hat ? min(1.6, clamp((fit * 1.03) / 41, 0.45, 1.5) * (H.size / 100)) : (H.size / 100) * kb,
            a = H.tilt * deg,
            reach = -max(...P.flatMap((l) => (l[1].match(/-?[\d.]+ -?[\d.]+/g) || []).map((p) => -p.split(" ")[1])));
          add("top", g, P, spin(tx, y, a, k), k, { z: hat || H.type === "bow" ? 6 : -4 });
          knobs.top = { at: [tx, y], k, a: 0, base: [0, reach], tip: spin(tx, y, a, k)(0, reach) };
        };
      if (H.type !== "none" && !hat && H.type !== "bow") putTop();
      const over = top.filter((l) => l.part === "ears" && l.z > 0);
      if (over.length) top.splice(0, top.length, ...top.filter((l) => !over.includes(l))); // hanging ears lie over the body
      top.push(body, ...inks, ...marks.filter((l) => !two || l.g), ...over);

      // the face
      const fg = (t, d, o) => top.push(layer("face", t, d, { on: 1, part: "mask", ...o })),
        mz = q.mask.size / 100,
        near = min(cy + dn - ey - 6, ey - cy + up - 5);
      if (face === "face" && B) {
        const y = (ey + my) / 2,
          w = min((gap + er * 2.4 + 5) * mz, B.out(ey, 1) - (fx - 120), B.out(ey, -1) + (fx - 120)),
          h = min(((my - ey) / 2 + er * 2 + 7) * mz, cy + dn - y, y - cy + up);
        fg("c", O(fx, y, max(4, w), max(4, h)), { puff: 5 });
      } else if (face === "face") {
        const s = 0.74 * min(1.18, mz);
        top.push(
          layer(
            g,
            "c",
            loop(
              spots(
                inside(
                  R0.map((v) => v * s),
                  0.9,
                ),
                120,
                cy,
              ),
            ),
            { on: 1, puff: 5, part: "mask" },
          ),
        );
      }
      if (face === "discs")
        fg(
          "c",
          (n === 1 ? [0] : n === 2 ? [-1, 1] : [-1, 0, 1])
            .map((s) => O(fx + s * gap, ey, B ? min(er * 2 * mz, near + 4) : min(er * 2.7 * mz, room - gap + 3, near)))
            .join(""),
          { puff: 4 },
        );
      if (face === "patches")
        fg(
          "b",
          (n === 1 ? [0] : n === 2 ? [-1, 1] : [-1, 0, 1])
            .map((s) =>
              pairs(
                O(0, 3, min(er * 1.9 * mz, room - gap + 1), min(er * 2.4 * mz, near - 3)),
                spin(fx + s * gap, ey, s * 0.32, 1),
              ),
            )
            .join(""),
          { puff: 3 },
        );
      if (face === "bandit" && !B)
        top.push(layer(g, "b", band(ey - er * 1.9 * mz, ey + er * 1.9 * mz, 0), { on: 1, part: "mask" }));
      if (face === "visor") fg("k", F(fx, ey, visor[0], visor[1], visor[1], 0.86), { gloss: 1, puff: 4 });
      if (q.cheeks.type !== "none") {
        const c = 9 * (q.cheeks.size / 100) * clamp(kb, 0.7, 1.1),
          y = (ey + my) / 2 + 2,
          x = B ? gap + er + c + 1 : min(max(gap, 14) + er + c + 3, half(y) - c - 4);
        if (x > er)
          top.push(
            layer(
              "face",
              on === "c" && face === "face" ? "p" : "b",
              O(fx - x, y, c, c * 0.72) + O(fx + x, y, c, c * 0.72),
              { on: 1, thin: 1, part: "cheeks" },
            ),
          );
      }
      const N = q.mouth;
      if (N.type !== "none") {
        const set = PIECES.mouth[N.type].map(([t, d, o]) => [t === "e" && face === "face" ? "k" : t, d, o]);
        add("mouth", "face", set, spin(fx, my, 0, mk), mk, { on: 1 });
        knobs.mouth = { at: [fx, my], k: mk, base: [24, 0], tip: [fx + 24 * mk, my] };
      }
      if (hat || H.type === "bow") putTop();
      if (q.hold.type !== "none" && hand) {
        const k = (q.hold.size / 100) * 0.95 * clamp(kb, 0.8, 1.1);
        add("hold", "hold", PIECES.hold[q.hold.type], spin(...hand, 0.1, k), k, {
          at: [120 + ax(ay), ay],
          tip: hand,
          z: two ? 42 : 14,
        });
        knobs.hold = { at: hand, k, base: [0, -50], tip: spin(...hand, 0.1, k)(0, -50) };
      }
      knobs.eyes = { at: [fx + gap, ey], k: kb, r: er };

      for (const part of ["tail", "hold", "arms", "ears"]) {
        const l = top.filter((x) => x.part === part),
          over =
            max(
              0,
              ...l.map((x) => {
                const e = (x.w || x.pad || 0) / 2;
                return max(...(x.d.match(/-?[\d.]+ -?[\d.]+/g) || []).map((p) => +p.split(" ")[1])) + e;
              }),
            ) - 223,
          up = (p) => [p[0], p[1] - over];
        if (over > 0) {
          for (const x of l) {
            x.d = pairs(x.d, (u, v) => up([u, v]));
            x.at = up(x.at);
            if (x.tip) x.tip = up(x.tip);
          }
          const n = knobs[part];
          n.at = up(n.at);
          n.tip = up(n.tip);
        }
      } // nothing hangs below the ground
      // however big it gets, it stands on the ground and stays inside the frame
      let x0 = 120,
        x1 = 120,
        y0 = 224;
      const see = (l) => {
        const e = (l.w || l.pad || 0) / 2;
        (l.d.match(/-?[\d.]+ -?[\d.]+/g) || []).forEach((p) => {
          const [x, y] = p.split(" ").map(Number);
          x0 = min(x0, x - e);
          x1 = max(x1, x + e);
          y0 = min(y0, y - e);
        });
      };
      top.forEach(see);
      const [hl, hr] = B ? [-B.out(ey, -1), B.out(ey, 1)] : [0, 0],
        head = 120 + (hl + hr) / 2,
        ear = B ? (hr - hl) / 2 : half(ey);
      if (extra === "headset") {
        const w = ear + 14;
        y0 = min(y0, crown - 28);
        x0 = min(x0, head - w);
        x1 = max(x1, head + w);
      }
      const k = min(1, 224 / (x1 - x0), 214 / (224 - y0)),
        dx = clamp(0, 8 - 120 - (x0 - 120) * k, 232 - 120 - (x1 - 120) * k),
        f = ([x, y]) => [n1(120 + dx + (x - 120) * k), n1(224 + (y - 224) * k)];
      for (const l of top) {
        l.d = pairs(l.d, (x, y) => f([x, y]));
        for (const a of ["w", "pad", "z"]) if (l[a]) l[a] = n1(l[a] * k);
        for (const a of ["at", "tip"]) if (l[a]) l[a] = f(l[a]);
      }
      for (const v of Object.values(knobs)) {
        v.at = f(v.at);
        if (v.tip) v.tip = f(v.tip);
        v.k *= k;
      }
      const c = f([120, cy]),
        cx = f([fx, 0])[0],
        rx = n1(ear * k),
        headTop = f([120, crown])[1],
        tall = f([0, y0])[1],
        bottom = f([0, cy + dn])[1];
      const side = two ? max(2 * wide * k + 26, bottom - tall + 22) : 0;
      return {
        eyes: [n1(gap * k), f([0, ey])[1], on, n1(er * k)],
        n,
        cx,
        head: [B ? f([head, 0])[0] : cx, headTop, max(rx, 20), f([0, ey])[1]],
        ...(worn && { lips: on }),
        ...(B && {
          lips: B.tone(fx, my),
          // on a narrow logo the face has little room to slide about
          slide: clamp((room - gap - er * 0.6) / 14, 0.15, 1),
        }),
        ...(art && {
          // in a single ink these are printed: colours at the logo's outer edge, or its shape would be lost, and all of a badge
          bold: art.layers.flatMap(({ ink, edges }, i) =>
            ink !== "c" &&
            light("#" + ink) < 0.8 &&
            (worn || (i && edges.filter(([p]) => !B.inside(...B.place(p))).length > edges.length * 0.1))
              ? [String(i)]
              : [],
          ),
          inks: Object.fromEntries(art.layers.map((l, i) => [i, l.ink]).filter(([i, c]) => c !== "c" && (i || worn))),
        }),
        ...(two && { neck: f([0, neck])[1], crop: [n1(cx - side / 2), n1((bottom + tall - side) / 2), n1(side)] }),
        top,
        k,
        knobs,
        centre: c,
        finish: q.finish.type,
        colors: q.colors,
      };
    }
    CAST.own = { label: "Your own", hidden: true, suits: "", draw: own };

    // ---------- eyes and extras ----------
    const EYES = ["oval", "dot", "wide", "sparkle", "lash", "sleepy"],
      EXTRAS = ["none", "glasses", "headset", "scarf"];
    function eyes(d, T, style) {
      const [gap, y, on, r0] = d.eyes,
        cx = d.cx || 120,
        dark = contrast(T.k, T[on]) >= 4.2,
        wide = style === "wide" && light(T[on]) < 0.72,
        t = wide ? "k" : dark ? "k" : "w",
        r = wide ? r0 * 0.95 : r0;
      return (d.n === 1 ? [0] : d.n === 3 ? [-1, 0, 1] : [-1, 1]).flatMap((s) => {
        const x = n1(cx + s * gap),
          g = s < 1 ? "eyeL" : "eyeR",
          at = [x, y],
          o = { at, on: 1, gloss: 1, eye: "open" },
          line = { at, w: n1(r * 0.62), on: 1, thin: 1 };
        return [
          ...(wide ? [layer(g, "w", E(x, y, r * 1.75), { ...o, white: 1, puff: 4 })] : []),
          layer(
            wide ? g + "p" : g,
            t,
            style === "sleepy"
              ? `M${n1(x - r * 1.2)} ${n1(y - r * 0.25)}L${n1(x + r * 1.2)} ${n1(y - r * 0.25)}C${n1(x + r * 1.15)} ${n1(y + r * 1.3)} ${n1(x - r * 1.15)} ${n1(y + r * 1.3)} ${n1(x - r * 1.2)} ${n1(y - r * 0.25)}Z`
              : style === "dot" || wide
                ? E(x, y, r)
                : style === "sparkle"
                  ? E(x, y, r * 1.1, r * 1.35)
                  : E(x, y, r * 0.82, r * 1.2),
            { ...o, puff: 3, ...(style === "sleepy" && { pad: n1(r * 0.4) }) },
          ),
          ...(style === "sparkle"
            ? [
                layer(
                  g,
                  dark ? "w" : "k",
                  E(x + r * 0.35, y - r * 0.5, r * 0.4) + E(x - r * 0.35, y + r * 0.55, r * 0.22),
                  { ...o, white: 1, gloss: 0, puff: 1.5 },
                ),
              ]
            : []),
          ...(style === "lash"
            ? [
                layer(
                  g,
                  t,
                  [-1, 1]
                    .filter((m) => !s || m === s)
                    .map(
                      (m) =>
                        `M${n1(x + m * r * 0.6)} ${n1(y - r * 0.8)}L${n1(x + m * r * 1.35)} ${n1(y - r * 1.45)}M${n1(x + m * r * 0.8)} ${n1(y - r * 0.25)}L${n1(x + m * r * 1.6)} ${n1(y - r * 0.55)}`,
                    )
                    .join(""),
                  { ...o, gloss: 0, w: n1(r * 0.36), thin: 1 },
                ),
              ]
            : []),
          layer(
            g,
            dark ? "k" : "w",
            `M${n1(x - r)} ${n1(y + r * 0.35)}Q${n1(x)} ${n1(y - r * 1.15)} ${n1(x + r)} ${n1(y + r * 0.35)}`,
            { ...line, eye: "happy" },
          ),
          layer(
            g,
            dark ? "k" : "w",
            `M${n1(x - r)} ${n1(y - r * 0.1)}Q${n1(x)} ${n1(y + r * 0.9)} ${n1(x + r)} ${n1(y - r * 0.1)}`,
            { ...line, eye: "shut" },
          ),
        ];
      });
    }
    function extra(d, T, name) {
      const [gap, y, on, r0] = d.eyes,
        cx = d.cx || 120,
        [hx, top, rx, hy] = d.head,
        q = d.k || 1,
        g = "head",
        h = contrast(T.k, T.a) < 2 ? "c" : "k",
        bright = contrast(T.k, T[on]) >= 3 ? "k" : "w";
      if (name === "glasses" && (d.n === 1 || d.n === 3)) {
        const r = d.n === 1 ? r0 * 1.9 : gap / 2 - 1;
        return [
          layer(
            "face",
            bright,
            (d.n === 1 ? [0] : [-1, 0, 1]).map((s) => E(cx + s * gap, y, r)).join("") +
              (d.n === 1
                ? `M${n1(cx + r * 0.8)} ${n1(y + r * 0.6)}Q${n1(cx + r + 10)} ${n1(y + r + 14)} ${n1(cx + r + 4)} ${n1(y + r + 30)}`
                : ""),
            { w: d.n === 1 ? 5 : 4, on: 1, thin: 1, lift: 4, rim: 1 },
          ),
        ];
      }
      if (name === "glasses") {
        const r = min(gap - 4, 23);
        return [
          layer(
            "face",
            bright,
            `${E(cx - gap, y, r)}${E(cx + gap, y, r)}M${cx - gap + r} ${y - 2}Q${cx} ${y - 8} ${cx + gap - r} ${y - 2}`,
            { w: 6, on: 1, thin: 1, lift: 4, rim: 1 },
          ),
        ];
      }
      if (name === "headset")
        return [
          layer(
            g,
            h,
            `M${n1(hx - rx)} ${hy}C${n1(hx - rx)} ${n1(top - 34 * q)} ${n1(hx + rx)} ${n1(top - 34 * q)} ${n1(hx + rx)} ${hy}`,
            { w: 9, z: 0 },
          ),
          ...[-1, 1].map((s) => layer(g, h, R(n1(hx + s * rx - 11), n1(hy - 14), 22, 38, 11), { z: 6 })),
          layer(
            g,
            h,
            `M${n1(hx - rx)} ${n1(hy + 22)}Q${n1(hx - rx + 6)} ${n1(hy + 44)} ${n1(cx - 22)} ${n1(hy + 44)}`,
            {
              w: 6,
              on: 1,
              thin: 1,
            },
          ),
          layer(g, "p", E(cx - 20, n1(hy + 44), 6), { on: 1, puff: 5 }),
        ];
      if (name === "scarf" && d.neck) {
        const x = (v) => n1(hx + v * q),
          y = (v) => n1(d.neck + v * q);
        return [
          layer("", "p", `M${x(-36)} ${d.neck}Q${x(0)} ${y(16)} ${x(36)} ${d.neck}`, { w: n1(17 * q), z: 30 }),
          layer("tail", "p", `M${x(24)} ${y(6)}L${x(30)} ${y(30)}`, { w: n1(17 * q), at: [x(24), y(4)], z: 34 }),
        ];
      }
      return [];
    }

    // A mascot is { character, color, look, eyes, extra, name }. Anything missing or wrong becomes the default.
    // "#0f766e", "0F766E" and "#0a7" are all colours; anything else is "".
    function color(text) {
      const [, h] = /^\s*#?([0-9a-f]{6}|[0-9a-f]{3})\s*$/i.exec(text || "") || [];
      return h ? "#" + (h.length === 3 ? h.replace(/./g, "$&$&") : h).toLowerCase() : "";
    }
    function clean(s = {}) {
      const pick = (v, l) => (l.includes(v) ? v : l[0]);
      return {
        character: Object.hasOwn(CAST, s.character) ? s.character : "dot",
        color: color(s.color) || "#2f5bff",
        look: pick(s.look, LOOKS),
        eyes: pick(s.eyes, EYES),
        extra: pick(s.extra, EXTRAS),
        name: String(s.name || "")
          .replace(/[<>&"\n]/g, "")
          .slice(0, 24),
        ...(s.character === "own" && { parts: pack(s.parts) }),
      };
    }
    function build(spec, head, on) {
      on = color(on);
      const s = clean(spec),
        d = CAST[s.character].draw(s),
        arm = (l) => /^(arm|hold)/.test(l.g),
        T = { ...tones(s.color, s.look, on), w: "#ffffff" };
      if (d.colors) {
        const [b, p] = d.colors,
          clear = (x) => {
            const [L, c, h] = lch(x),
              A = lch(T.a)[0];
            return [T.a, on].every((y) => !y || contrast(x, y) > 1.2) ? x : hex(A > 0.6 ? A - 0.17 : A + 0.2, c, h);
          };
        if (b) {
          T.b = clear(b);
          if (s.look === "dark") T.c = T.e = T.b;
          T.d = light(T.b) > 0.3 ? T.k : "#ffffff";
        }
        if (p) T.p = clear(p);
      } // chosen colours give way before they vanish into the body
      if (d.inks) {
        // the logo's own colours, moved only when a new body colour would swallow them
        const first = /^logo\.[^.]*\.([^.]*)|_logo\.[^.]*\.([^.]*)/.exec(s.parts),
          as = s.look === "solid" && s.color === "#" + (first?.[1] || first?.[2]);
        for (const i in d.inks) {
          const c = "#" + d.inks[i],
            [L, C, h] = lch(c);
          T[i] = as || !d.lips || contrast(c, T.a) > 1.2 ? c : hex(L > 0.6 ? L - 0.2 : L + 0.22, C, h);
        }
      }
      if (d.lips) T.e = contrast(T.k, T[d.lips]) >= 4.2 ? T.k : "#ffffff"; // a mouth on black has to be white
      if (d.neck) for (const l of d.top) if (/^(head|face|ear)/.test(l.g) && !l.on) l.z = (l.z || 0) + 14;
      if (d.neck) d.top = [...d.top.filter((l) => !arm(l)), ...d.top.filter(arm).map((l) => ({ ...l, z: 24 }))]; // a raised hand passes in front of a big head
      const mine = (l, part) => (d.knobs ? l.map((x) => ({ ...x, part })) : l),
        layers = [
          ...d.top,
          ...mine(eyes(d, T, s.extra === "glasses" ? "oval" : s.eyes), "eyes"),
          ...mine(extra(d, T, s.extra), "wear"),
        ];
      return {
        spec: s,
        T,
        d,
        layers: head && d.neck ? layers.filter((l) => /^(head|face|ear|eye)/.test(l.g)) : layers,
      };
    }

    // ---------- flat ----------
    const tag = (l, fill) => {
      const line = l.w
        ? `fill="none" stroke="${fill}" stroke-width="${l.w}" stroke-linecap="round" stroke-linejoin="round"`
        : `fill="${fill}"` +
          (l.pad || l.bleed ? ` stroke="${fill}" stroke-width="${l.pad || l.bleed}" stroke-linejoin="round"` : "");
      return `<path d="${l.d}" ${line}/>`;
    };
    // one: a single ink on paper, for stamps and embroidery. crop "head" gives a square for avatars and app icons.
    const headBox = (d) => {
      if (d.crop) return [...d.crop, d.crop[2]];
      const [hx, top, rx] = d.head,
        side = rx * 2 + 34;
      return d.neck ? [hx - side / 2, (top - 10 + d.neck - side) / 2, side, side] : [12, 14, 216, 216];
    };
    function svg(spec, { one, paper = "#ffffff", crop, back, on, size, eye = "open" } = {}) {
      const { T, d, layers, spec: s } = build(spec, crop === "head", back || on),
        box = crop === "head" ? headBox(d) : [0, 0, 240, 240];
      const pale = (t) => /^[cwpd\d]$/.test(t) && !d.bold?.includes(t);
      const ink = (l) =>
        !one
          ? T[l.t]
          : (
                l.eye
                  ? !l.g.endsWith("p") && (l.white || !pale(d.eyes[2]))
                  : l.rim || pale(l.t) || (l.on && l.t === "e" && !pale(d.lips)) || (l.on && l.t === "b")
              )
            ? paper
            : one;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.map(n1).join(" ")}"${size ? ` width="${size}" height="${size}"` : ""} role="img" aria-label="${s.name || CAST[s.character].label}">${back ? `<rect x="${n1(box[0])}" y="${n1(box[1])}" width="${n1(box[2])}" height="${n1(box[3])}" fill="${back}"/>` : ""}${layers
        .filter((l) => !l.eye || l.eye === eye)
        .map((l) => tag(l, ink(l)))
        .join("")}</svg>`;
    }

    // ---------- acting: a mood turns seconds into a handful of numbers, shared by the flat and the 3D version ----------
    // hop, squash, roll (whole body), tilt (head), nod, turn, armL and armR 0 down to 1 up, ears, tail, shut 0 to 1, arc 1 asleep or -1 smiling, gx gy where it looks, look: follow the pointer
    const REST = {
      hop: 0,
      squash: 0,
      roll: 0,
      tilt: 0,
      nod: 0,
      turn: 0,
      armL: 0,
      armR: 0,
      ears: 0,
      tail: 0,
      shut: 0,
      arc: 1,
      gx: 0,
      gy: 0,
      look: 1,
      spin: 0,
    };
    const lid = (shut, arc) => (shut > 0.86 ? (arc < 0 ? "happy" : "shut") : "open");
    const hop = (t, len) => {
      const k = (t % len) / len,
        air = clamp((k - 0.2) / 0.6, 0, 1);
      return {
        hop: 4 * air * (1 - air),
        squash:
          k < 0.2
            ? -0.1 * sin((k / 0.2) * PI)
            : k > 0.8
              ? -0.08 * sin(((k - 0.8) / 0.2) * PI)
              : 0.04 * abs(cos(air * PI)),
      };
    };
    const MOODS = {
      idle: {
        act: (t) => ({
          squash: 0.009 * sin(t * 2),
          ears: 0.03 * sin(t * 1.3),
          tail: 0.09 * sin(t * 1.8),
          armL: 0.03 * sin(t * 2),
          armR: 0.03 * sin(t * 2),
        }),
      },
      think: {
        act: (t) => ({
          tilt: 0.08,
          gx: 0.6,
          gy: 0.7 + 0.1 * sin(t * 1.4),
          look: 0,
          armR: 0.18,
          squash: 0.008 * sin(t * 2),
          ears: 0.05 * sin(t * 2),
          tail: 0.12 * sin(t * 1.4),
        }),
      },
      talk: {
        act: (t) => ({
          nod: 0.3 * sin(t * 6.1),
          tilt: 0.04 * sin(t * 2.3),
          armL: 0.16 + 0.12 * sin(t * 2.6),
          armR: 0.2 + 0.16 * sin(t * 3.4),
          squash: 0.01 * sin(t * 7),
          tail: 0.1 * sin(t * 3),
        }),
      },
      happy: {
        act: (t) => ({
          ...hop(t, 1),
          hop: hop(t, 1).hop * 0.25,
          shut: 1,
          arc: -1,
          armL: 0.25,
          armR: 0.25,
          ears: 0.08 * sin(t * 6),
          tail: 0.25 * sin(t * 8),
        }),
      },
      sad: {
        act: (t) => ({
          nod: 0.9,
          squash: -0.035 + 0.006 * sin(t * 1.4),
          shut: 0.3,
          gy: -0.8,
          look: 0,
          ears: -0.22,
          armL: -0.06,
          armR: -0.06,
          tail: -0.12,
        }),
      },
      sleep: {
        act: (t) => ({
          shut: 1,
          tilt: 0.09,
          nod: 0.6,
          squash: 0.02 * sin(t * 1.2),
          look: 0,
          ears: -0.1,
          tail: 0.02 * sin(t * 1.2),
        }),
      },
      shy: {
        act: (t) => ({
          shut: 1,
          turn: 0.8,
          tilt: -0.07,
          squash: 0.008 * sin(t * 2.4),
          look: 0,
          armL: 0.1,
          armR: 0.1,
          ears: -0.08,
        }),
      },
      wave: {
        last: 2.2,
        act: (t) => ({
          tilt: -0.06,
          armR: 0.86 + 0.13 * sin(t * 11),
          shut: t > 0.25 && t < 1.9 ? 1 : 0,
          arc: -1,
          squash: 0.01 * sin(t * 5),
          ears: 0.05 * sin(t * 6),
          tail: 0.2 * sin(t * 8),
        }),
      },
      cheer: {
        last: 1.9,
        act: (t) => ({
          ...hop(min(t, 1.899), 0.95),
          armL: 0.95,
          armR: 0.95,
          shut: 1,
          arc: -1,
          spin: clamp((t - 0.95 - 0.19) / 0.57, 0, 1),
          ears: 0.1 * sin(t * 8),
          tail: 0.3 * sin(t * 10),
        }),
      },
      nod: { last: 1.1, act: (t) => ({ nod: (1 - cos(t * 11.4)) * 0.7, shut: 1, arc: -1 }) },
      no: {
        last: 1.1,
        act: (t) => ({ turn: 0.9 * sin(t * 14) * (1 - t / 1.2), ears: 0.08 * sin(t * 14), armL: -0.03, armR: -0.03 }),
      },
      wow: {
        last: 1.4,
        act: (t) => ({ ...(t < 0.6 ? hop(t, 0.6) : {}), armL: 0.45, armR: 0.45, ears: 0.12, gy: 0.3 }),
      },
    };
    function actor() {
      let base = "idle",
        now = "idle",
        since = 0,
        clock = 0,
        from = REST,
        cur = REST,
        blink = 1 + Math.random() * 3,
        gx = 0,
        gy = 0;
      const go = (m) => {
        from = cur;
        now = m;
        since = clock;
      };
      return {
        get base() {
          return base;
        },
        get now() {
          return now;
        },
        get rested() {
          return clock - since > 0.4;
        },
        play(m) {
          if (!Object.hasOwn(MOODS, m)) throw Error(`Moods: ${Object.keys(MOODS).join(", ")}.`);
          if (!MOODS[m].last) base = m;
          go(m);
        },
        step(dt, to, still) {
          dt = clamp(dt, 0, 0.05);
          clock += dt;
          let t = clock - since;
          if (MOODS[now].last && t > MOODS[now].last) {
            go(base);
            t = 0;
          }
          const a = { ...REST, ...MOODS[now].act(still ? 0.5 : t) },
            k = still ? 1 : min(1, t / 0.22),
            e = k * k * (3 - 2 * k);
          if (still) a.hop = a.spin = 0;
          cur = {};
          for (const i in REST)
            cur[i] =
              i === "arc" ? (a.shut > 0.5 ? a.arc : from.arc) : i === "spin" ? a.spin : from[i] + (a[i] - from[i]) * e;
          const f = still ? 1 : 1 - exp(-dt * 8);
          gx += ((to ? to[0] : 0) - gx) * f;
          gy += ((to ? to[1] : 0) - gy) * f;
          let shut = cur.shut;
          blink -= dt;
          if (blink < 0 && !still) {
            if (blink < -0.15) blink = 2 + Math.random() * 4;
            else shut = max(shut, 0.84 * sin((-blink / 0.15) * PI));
          }
          return {
            ...cur,
            shut,
            gx: cur.gx + gx * cur.look,
            gy: cur.gy + gy * cur.look,
            eye: lid(shut, cur.arc),
          };
        },
      };
    }
    // ---------- search: names, other names, lines of work, colours and near misses ----------
    // Everyday words on the right lead to the word on the left, which the characters list under suits.
    const TOPICS = Object.fromEntries(
      Object.entries({
        finance:
          "accounting accountant accounts bookkeeping bookkeeper tax taxes invoice invoicing payroll money budget cash fintech payment payments pay billing loan credit wealth trading stocks crypto economy audit",
        bank: "banking atm mortgage",
        savings: "save saving pension retirement",
        health:
          "healthcare medical medicine doctor clinic hospital dentist dental nurse pharmacy therapy therapist patient physio optician vet biotech mental",
        fitness: "gym workout exercise running yoga training trainer coach cycling sport",
        wellness: "spa massage mindfulness selfcare meditation skincare",
        education:
          "school teach teacher teaching learning learn student course courses tutor tutoring university college classroom elearning study exam academy language",
        books: "bookshop bookstore reading reader publisher publishing author literature library",
        kids: "children child baby nursery kindergarten parenting parents toddler childcare daycare",
        food: "meal meals recipe grocery groceries eat eating cooking cook chef catering kitchen",
        restaurant:
          "dining diner bistro takeaway takeout menu sushi ramen burger burgers noodles tacos steakhouse seafood bbq",
        cafe: "coffee espresso barista tea coffeeshop brunch",
        bakery: "bread pastry baker baking cakes",
        dessert: "sweet sweets candy chocolate gelato",
        shop: "store retail ecommerce shopping boutique marketplace seller buy commerce merchandise",
        fashion: "clothing clothes apparel shoes jewellery jewelry wear textile tailor",
        beauty: "salon hair hairdresser barber makeup cosmetics nails",
        florist: "flowers bouquet floristry",
        delivery: "courier shipping shipment freight logistics cargo postal dispatch",
        transport: "taxi cab driving bus fleet mobility rental garage mechanic automotive transportation",
        travel: "trip trips tourism tourist flight flights airline holiday vacation booking backpacking",
        hotel: "hostel accommodation resort hospitality airbnb",
        security: "secure cybersecurity antivirus safe safety guard",
        privacy: "private encryption vpn anonymous gdpr",
        password: "login auth authentication signin",
        insurance: "insurer cover claims broker",
        law: "legal lawyer attorney solicitor notary compliance contracts",
        software: "saas app apps application tech technology it computer platform web website startup",
        developer: "code coding programming programmer engineering engineer devops api git debugging",
        cloud: "hosting server servers storage backup infrastructure",
        data: "database analytics statistics reporting dashboard metrics bigdata",
        ai: "artificial intelligence machine llm chatbot assistant gpt neural",
        automation: "workflow integration integrations zapier automate bots",
        support: "helpdesk helpline service customer helping crm",
        chat: "messaging messages message messenger conversation talking communication",
        community: "forum social club members network neighbourhood charity",
        email: "mail inbox newsletter mailing",
        marketing: "advertising ads campaign seo branding promotion pr",
        news: "journalism magazine press media blog blogging",
        design: "designer graphic illustration art artist drawing branding ux ui interior",
        creative: "agency studio content creator film video",
        photography: "photographer photos photo portrait wedding pictures",
        music: "song songs band musician audio sound concert instrument",
        podcast: "broadcast radio voice streaming recording",
        game: "gaming games gamer videogame play playing toys toy",
        events: "event conference meetup ticket tickets festival",
        party: "birthday celebration celebrate wedding",
        home: "housing realestate estate property rent renting apartment landlord furniture cleaning plumber plumbing",
        garden: "gardening landscaping lawn plants nursery greenhouse",
        farm: "farming agriculture farmer crops livestock dairy",
        eco: "sustainable sustainability recycling recycle environment climate renewable organic nature",
        energy: "solar electricity electric power utility heating battery electrician",
        outdoors: "hiking camping climbing adventure nature trekking",
        research: "science scientist laboratory lab experiment survey",
        search: "find finding discover lookup seo browse",
        space: "astronomy rocket satellite aerospace",
        calendar: "schedule scheduling appointment appointments booking planner reminder",
        productivity: "todo task tasks organise organize planning project management office",
        jobs: "recruitment recruiting hiring hr career careers staffing employment",
        sleep: "mattress bed bedtime insomnia rest",
        dating: "romance relationship match couples",
        charity: "nonprofit donation donate volunteer ngo foundation fundraising",
        sports: "football soccer tennis league athlete team basketball",
        rewards: "loyalty points prizes gamification",
        sea: "ocean marine boat sailing fishing diving nautical",
        pet: "pets animals grooming veterinary",
        leadership: "management executive mentoring",
        gift: "gifts present presents giftshop",
        weather: "forecast rain climate",
      }).map(([k, v]) => [k, v.split(" ")]),
    );
    const HUES = {
      red: "#dc2f3c",
      orange: "#f2762e",
      yellow: "#f5b81c",
      green: "#2f9e5b",
      teal: "#0f8f83",
      blue: "#2f6bea",
      navy: "#24427c",
      purple: "#7a4fd6",
      violet: "#7a4fd6",
      pink: "#f0648c",
      brown: "#9a5f3a",
      black: "#20232b",
      grey: "#6b7280",
      gray: "#6b7280",
    };
    const KINDS = {
      animal: "animals creature creatures wildlife zoo",
      thing: "things object objects item items",
      nature: "natural",
      food: "snack snacks eat",
      shape: "shapes abstract simple character characters",
    };
    const SKIP = new Set(
      "a an and the for of to in on at by or with my our your we i us is are it that this some small little big local new online company companies business brand mascot mascots character make makes making sell sells selling run running help helps people looking want need something like firm agency services co ltd inc".split(
        " ",
      ),
    );
    const stem = (w) => w.replace(/(ies)$/, "y").replace(/([^s])s$/, "$1");
    // One slip in a word of five letters or more, two in a long one: added, missing, wrong or swapped.
    function near(a, b) {
      const most = min(a.length, b.length) < 5 ? 0 : min(a.length, b.length) < 8 ? 1 : 2;
      if (!most || abs(a.length - b.length) > most || a[0] !== b[0]) return false;
      let up = [],
        row = Array.from({ length: b.length + 1 }, (_, j) => j);
      for (let i = 1; i <= a.length; i++) {
        const now = [i];
        for (let j = 1; j <= b.length; j++) {
          now[j] = min(row[j] + 1, now[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
          if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) now[j] = min(now[j], up[j - 2] + 1);
        }
        up = row;
        row = now;
      }
      return row[b.length] <= most;
    }
    // 1 for the word itself, less for the start of it and least for a slip.
    const same = (a, b) => a === b || stem(a) === stem(b),
      like = (typed, word, names) =>
        same(typed, word)
          ? 1
          : typed.length > (names ? 0 : 1) && word.startsWith(typed)
            ? 0.75
            : near(typed, word)
              ? 0.5
              : 0;
    let known;
    const isKnown = (w) =>
      (known ||= new Set(
        [
          ...Object.entries(TOPICS).flat(2),
          ...Object.keys(CAST)
            .filter((k) => !CAST[k].hidden)
            .flatMap((k) => [k, CAST[k].label.toLowerCase(), ...CAST[k].also.split(" "), ...CAST[k].suits.split(" ")]),
        ].map(stem),
      )).has(stem(w));
    // { color, hits: [{ character, score, why }] }, best first. Only what matches; nothing typed gives everything.
    function search(text = "") {
      let words =
          String(text)
            .toLowerCase()
            .slice(0, 200)
            .match(/[a-z]+/g) || [],
        color;
      const all = Object.keys(CAST).filter((k) => !CAST[k].hidden);
      const joined = words.length > 1 ? words.slice(0, -1).map((w, i) => w + words[i + 1]) : [];
      words = words
        .filter((w, i) => {
          if (HUES[w]) {
            color = HUES[w];
            return false;
          }
          return words.length === 1 || !(SKIP.has(w) || w.length === 1);
        })
        .slice(0, 12);
      if (!words.length) return { color, hits: all.map((character) => ({ character, score: 0, why: "" })) };
      const exact = new Set(words.filter(isKnown)),
        fit = (w, x, names) => (exact.has(w) ? +same(w, x) : like(w, x, names)); // "car" means the car, not cardboard
      const topics = words.map((w) => {
        let top = 0,
          found = [];
        for (const [t, list] of Object.entries(TOPICS)) {
          const s = max(fit(w, t), ...list.map((x) => fit(w, x)));
          if (s > top) {
            top = s;
            found = [t];
          } else if (s && s === top) found.push(t);
        }
        return [top, found];
      });
      const best = (w, list, names) =>
        list.reduce(
          (m, x) => {
            const s = fit(w, x, names);
            return s > m[0] ? [s, x] : m;
          },
          [0, ""],
        );
      const rows = all
        .map((character, i) => {
          const c = CAST[character],
            suits = c.suits.split(" "),
            names = [character, c.label.toLowerCase()],
            also = c.also.split(" ");
          let score = 0,
            why = "",
            top = 0;
          words.forEach((w, n) => {
            const [s1] = best(w, names, true),
              [s2] = best(w, also),
              [s3, tag] = best(w, suits),
              [ts, list] = topics[n],
              t = list.find((x) => suits.includes(x)),
              rank = t ? suits.indexOf(t) : 0,
              kind = best(w, [c.kind, ...KINDS[c.kind].split(" ")])[0] === 1;
            for (const [s, y] of [
              [s1 * 10, ""],
              [s2 * 8, ""],
              [kind ? 6 : 0, ""],
              [s3 && s3 * 4 - suits.indexOf(tag) * 0.12, tag],
              [t ? ts * 3.6 - rank * 0.12 : 0, t],
            ]
              .sort((a, b) => b[0] - a[0])
              .slice(0, 1)) {
              const v = s * (1 - min(n, 5) * 0.06);
              score += v;
              if (v > top) {
                top = v;
                why = y || "";
              }
            }
          });
          if (joined.some((w) => names.includes(w) || also.includes(w))) {
            score += 12;
            why = "";
          }
          return { character, score, why, i };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score || a.i - b.i);
      const floor = rows.length ? rows[0].score * 0.3 : 0;
      return {
        color,
        hits: rows.filter((x) => x.score >= floor).map(({ character, score, why }) => ({ character, score, why })),
      };
    }
    // The best matches first, then everyone else, each character once. Without a color each comes in its own.
    function suggest({ about = "", color, n = 12, from = 0, look } = {}) {
      const found = search(about),
        first = found.hits.map((x) => x.character),
        order = [
          ...first,
          ...search()
            .hits.map((x) => x.character)
            .filter((k) => !first.includes(k)),
        ];
      return order
        .slice(from, from + n)
        .map((character) => clean({ character, look, color: color || found.color || CAST[character].color }));
    }
    // A new one each time. rnd: any function that returns 0 to 1, so a test can repeat it.
    function invent(rnd = Math.random) {
      const one = (l) => l[Math.floor(rnd() * l.length)],
        maybe = (p, l, o = {}) => ({ type: rnd() < p ? one(l) : "none", ...o }),
        near = (a, b) => round(a + (b - a) * rnd()),
        two = rnd() < 0.3,
        look = rnd(),
        monster = rnd() < 0.3;
      const shape = one(
          two
            ? ["round", "bean", "square", "egg", "heart", "pear"]
            : [
                "round",
                "egg",
                "pear",
                "square",
                "pill",
                "bean",
                "gumdrop",
                "drop",
                "peak",
                "bell",
                "triangle",
                "cloud",
                "star",
                "flower",
                "heart",
              ],
        ),
        r = edge(shape),
        sx = 0.92 + rnd() * 0.16,
        sy = 0.92 + rnd() * 0.16;
      const spiky = ["star", "drop", "triangle", "heart", "flower"].includes(shape),
        head = rnd(),
        ears =
          head < 0.5 && !spiky
            ? {
                type: one(
                  monster
                    ? ["horns", "feelers", "antlers", "frills", "horns"]
                    : ["cat", "bear", "rabbit", "floppy", "side", "tufts"],
                ),
                size: near(80, 115),
                pos: near(28, 46),
              }
            : { type: "none" };
      const top =
        ears.type === "none" || rnd() < 0.12
          ? maybe(
              0.8,
              spiky
                ? ["sprout", "leaf", "feeler", "hair", "halo"]
                : [
                    "sprout",
                    "leaf",
                    "hair",
                    "curl",
                    "feeler",
                    "horn",
                    "flame",
                    "spikes",
                    "beanie",
                    "cap",
                    "party",
                    "tophat",
                    "crown",
                    "grad",
                    "hardhat",
                  ],
            )
          : { type: "none" };
      if (["floppy", "side"].includes(ears.type)) ears.pos = near(48, 62);
      const arms = one(["short", "short", "long", "noodle", "wings", "fins"]),
        hues = Object.values(CAST)
          .map((c) => c.color)
          .filter(Boolean);
      const q = {
        shape: spiky ? shape : stretch(r, sx, sy),
        body: { type: two ? "two" : "one" },
        eyes: {
          type: monster ? one(["one", "one", "three", "two"]) : "two",
          size: near(90, 125),
          pos: near(-16, 0),
          gap: near(23, 32),
        },
        mouth: {
          type: one(
            monster
              ? ["fangs", "grin", "teeth", "smile"]
              : ["smile", "smile", "grin", "cat", "ooh", "beak", "muzzle", "snout", "none"],
          ),
          size: near(85, 105),
          pos: near(22, 28),
        },
        mask: maybe(0.2, ["face", "discs", "patches", "visor"]),
        cheeks: maybe(0.3, ["blush"]),
        ears,
        top,
        arms: { type: arms },
        hold: maybe(0.14, PARTS.hold.types.slice(1)),
        feet: { type: one(["blocks", "blocks", "shoes", "bird", "noodle", "wheels", "tentacles", "none"]) },
        tail: maybe(0.25, PARTS.tail.types.slice(1)),
        mark: maybe(0.45, ["belly", "belly", "stripes", "spots", "dip", "forehead"]),
      };
      if (q.eyes.type === "three") q.eyes.gap = near(34, 40);
      if (two && ["wheels", "tentacles", "noodle"].includes(q.feet.type)) q.feet.type = "shoes";
      if (["beak", "snout", "muzzle"].includes(q.mouth.type) && q.mask.type === "visor") q.mask.type = "none";
      if (q.mask.type !== "none") q.cheeks.type = "none";
      return clean({
        character: "own",
        parts: q,
        color: one(hues),
        look: look < 0.68 ? "solid" : look < 0.88 ? "light" : "dark",
        eyes: one(["oval", "oval", "dot", "wide", "sparkle"]),
      });
    }
    // Where a group sits in this pose, as an SVG matrix [a b c d e f].
    const mul = (m, n) => [
      m[0] * n[0] + m[2] * n[1],
      m[1] * n[0] + m[3] * n[1],
      m[0] * n[2] + m[2] * n[3],
      m[1] * n[2] + m[3] * n[3],
      m[0] * n[4] + m[2] * n[5] + m[4],
      m[1] * n[4] + m[3] * n[5] + m[5],
    ];
    const about = ([x, y], r, sx = 1, sy = 1, dx = 0, dy = 0) => {
      const c = cos(r),
        s = sin(r);
      return [c * sx, s * sx, -s * sy, c * sy, x + dx - c * sx * x + s * sy * y, y + dy - s * sx * x - c * sy * y];
    };
    // How a layer hangs together: each step is what about() takes, from the ground up. The exports turn the same steps into joints.
    function joints(l, p, d, solid) {
      const s = 1 + p.squash,
        flip = solid ? 1 : cos(p.spin * 2 * PI),
        g = l.g,
        out = [[[120, 224], p.roll, ((flip < 0 ? -1 : 1) * max(0.06, abs(flip))) / sqrt(s), s, 0, -p.hop * 26]];
      if (!g) return out;
      if (d.neck && /^(head|face|eye|ear)/.test(g))
        out.push([[120, d.neck], p.tilt, 1, 1, p.gx * 2 + p.turn * 3, p.nod * 5]);
      if (/^(face|eye)/.test(g))
        out.push([
          [0, 0],
          0,
          1,
          1,
          (p.gx * 6 + p.turn * 13) * (solid ? 0.25 : 1) * (d.slide || 1),
          (-p.gy * 4 + (d.neck ? 0 : p.nod * 7)) * (solid ? 0.6 : 1) * (d.slide || 1),
        ]);
      if (g.startsWith("eye")) {
        if (l.eye === "open") out.push([l.at, 0, 1, max(0.08, 1 - p.shut), 0, 0]);
        if (g.endsWith("p")) out.push([[0, 0], 0, 1, 1, p.gx * 5, -p.gy * 5]);
      } else if (g === "hold") {
        const [x, y] = l.at,
          a = -p.armR * (d.neck ? 2.05 : 2.5),
          u = l.tip[0] - x,
          v = l.tip[1] - y;
        out.push([l.tip, a * 0.12, 1, 1, u * cos(a) - v * sin(a) - u, u * sin(a) + v * cos(a) - v]);
      } // what it carries goes where the hand goes, but stays upright
      else if (g.startsWith("arm"))
        out.push([l.at, (g === "armL" ? 1 : -1) * p[g] * (d.neck ? 2.05 : 2.5) * (l.k || 1), 1, 1, 0, 0]);
      else if (g.startsWith("ear"))
        out.push([l.at, clamp((g === "earL" ? -1 : 1) * p.ears * (l.k || 1), -0.42, 0.42), 1, 1, 0, 0]);
      else if (g === "tail") out.push([l.at, p.tail, 1, 1, 0, 0]);
      return out;
    }
    const place = (l, p, d, solid) =>
      joints(l, p, d, solid)
        .map((j) => about(...j))
        .reduce(mul);
    return {
      PARTS,
      SHAPES,
      RAYS,
      recipe,
      pack,
      edge,
      number,
      logoScale,
      calm,
      rays,
      stretch,
      dense,
      invent,
      CAST,
      LOOKS,
      EYES,
      EXTRAS,
      MOODS,
      HUES,
      search,
      suggest,
      headBox,
      tones,
      color,
      clean,
      build,
      svg,
      tag,
      REST,
      lid,
      actor,
      joints,
      place,
      clamp,
      contrast,
      light,
      lch,
      hex,
    };
  })();

// ---------- 3D: every outline is blown up like a balloon, so it matches the drawing exactly ----------
Dollop.solid ||= function (b, N = 200) {
  const { max, min, sqrt, hypot, PI, sin, cos } = Math,
    lo = -8,
    U = 256 / N,
    W = N + 1,
    at = (i) => lo + i * U,
    c = (Dollop.solid.pad ||= document.createElement("canvas"));
  if (c.width !== W) c.width = c.height = W;
  const x2 = c.getContext("2d", { willReadFrequently: true }),
    H = new Float32Array(W * W).fill(-999),
    out = [],
    hosts = {};
  const host = (g) =>
    (hosts[b.d.neck && /^(head|face|eye)/.test(g) ? "head" : /^(ear|tail|arm)/.test(g) ? g : ""] ||= new Float32Array(
      W * W,
    ).fill(-999)); // what a marking is painted on
  for (const [which, l] of b.layers.entries()) {
    x2.setTransform(1, 0, 0, 1, 0, 0);
    x2.clearRect(0, 0, W, W);
    x2.setTransform(1 / U, 0, 0, 1 / U, -lo / U + 0.5, -lo / U + 0.5);
    x2.lineCap = x2.lineJoin = "round";
    const path = new Path2D(l.d);
    if (l.w) {
      x2.lineWidth = l.w;
      x2.stroke(path);
    } else {
      x2.fill(path);
      if (l.pad) {
        x2.lineWidth = l.pad;
        x2.stroke(path);
      }
    }
    const px = x2.getImageData(0, 0, W, W).data;
    let a = new Float32Array(W * W);
    for (let k = 0; k < W * W; k++) a[k] = px[k * 4 + 3] / 255;
    for (const d of [1, W, 1, W]) {
      const q = a.slice();
      for (let k = d; k < W * W - d; k++) a[k] = (q[k - d] + 2 * q[k] + q[k + d]) / 4;
    }
    let x0 = W,
      x1 = 0,
      y0 = W,
      y1 = 0;
    for (let j = 1; j < N; j++)
      for (let i = 1; i < N; i++) {
        const k = j * W + i;
        if (a[k] >= 0.5) {
          x0 = min(x0, i);
          x1 = max(x1, i);
          y0 = min(y0, j);
          y1 = max(y1, j);
        }
      }
    if (x1 < x0) continue;
    // the balloon: solve a soap film over the outline, then take its square root. A circle becomes exactly a ball.
    const u = new Float32Array(W * W),
      span = max(4, min(x1 - x0, y1 - y0) + 2),
      om = 2 / (1 + sin(PI / span)),
      rounds = min(260, 30 + span * 1.6),
      D = new Float32Array(W * W).fill(4);
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const k = j * W + i;
        if (a[k] >= 0.5)
          for (const q of [k - 1, k + 1, k - W, k + W])
            if (a[q] < 0.5) {
              const t = max(0.08, (a[k] - 0.5) / (a[k] - a[q]));
              D[k] += (1 - t) / t;
            }
      } // the film touches down on the outline itself, not on the nearest grid point
    for (let n = 0; n < rounds; n++)
      for (let j = y0; j <= y1; j++)
        for (let i = x0; i <= x1; i++) {
          const k = j * W + i;
          if (a[k] >= 0.5) u[k] += om * ((u[k - 1] + u[k + 1] + u[k - W] + u[k + W] + U * U) / D[k] - u[k]);
        }
    const on = l.on && !l.free,
      P = l.puff || (l.thin ? 2.4 : on ? 2.2 : 150),
      fat = l.fat || 1,
      base = l.z || 0,
      mine = host(l.g),
      under = on ? mine.slice() : null;
    const off = on && under.map((v) => +(v < -900));
    if (on) for (let k = 0; k < W * W; k++) if (off[k]) under[k] = mine.base ?? base;
    if (!on) mine.base = base;
    const rise = (v) => {
        const s = 2 * sqrt(max(0, v)) * fat;
        return (P * s) / (P + s);
      },
      pos = [],
      nor = [],
      tri = [],
      ids = new Map();
    const put = (key, x, y, v, gx, gy, bz, bx, by) => {
      // front vertex, plus its twin on the back for solids
      let id = ids.get(key);
      if (id !== undefined) return id;
      id = pos.length / 3;
      ids.set(key, id);
      const s = 2 * sqrt(max(0, v)) * fat,
        h = (P * s) / (P + s),
        q = sqrt(max(0, v)),
        g = (fat * P * P) / (P + s) ** 2;
      let n = [-(gx * g + bx * q), -(gy * g + by * q), q];
      const L = hypot(...n) || 1;
      n = n.map((t) => t / L);
      pos.push(x, y, (on ? bz + (l.lift || 0.5) : base) + h);
      nor.push(n[0], -n[1], n[2]);
      if (!on) {
        pos.push(x, y, base - h * 0.9);
        nor.push(n[0], -n[1], -n[2]);
      }
      return id;
    };
    const sm = u.slice();
    for (let n = 0; n < 2; n++) {
      const q = sm.slice();
      for (let j = max(1, y0 - 1); j <= min(N - 1, y1 + 1); j++)
        for (let i = max(1, x0 - 1); i <= min(N - 1, x1 + 1); i++) {
          const k = j * W + i;
          sm[k] = (q[k] * 2 + q[k - 1] + q[k + 1] + q[k - W] + q[k + W]) / 6;
        }
    }
    const G = (f, k) => [(f[k + 1] - f[k - 1]) / (2 * U), (f[k + W] - f[k - W]) / (2 * U)],
      node = (i, j) => {
        const k = j * W + i,
          g = G(sm, k),
          e = on ? G(under, k) : [0, 0];
        return put(k, at(i), at(j), u[k], g[0], g[1], on ? under[k] : 0, e[0], e[1]);
      };
    const edge = (i, j, ii, jj) => {
      const k = j * W + i,
        q = jj * W + ii,
        key = W * W + (min(k, q) * 2 + (j === jj ? 0 : 1)),
        t = (0.5 - a[k]) / (a[q] - a[k]),
        inn = a[k] >= 0.5 ? k : q,
        g = G(sm, inn),
        e = on ? G(under, inn) : [0, 0];
      return put(
        key,
        at(i + (ii - i) * t),
        at(j + (jj - j) * t),
        0,
        g[0],
        g[1],
        on ? (off[inn === k ? q : k] ? under[inn === k ? q : k] : under[inn]) : 0,
        e[0],
        e[1],
      );
    };
    for (let j = y0 - 1; j <= y1; j++)
      for (let i = x0 - 1; i <= x1; i++) {
        const q = [
            [i, j],
            [i, j + 1],
            [i + 1, j + 1],
            [i + 1, j],
          ],
          v = q.map(([m, n]) => a[n * W + m] >= 0.5);
        if (!v.some(Boolean)) continue;
        const ring = [];
        for (let k = 0; k < 4; k++) {
          const n = (k + 1) % 4;
          if (v[k]) ring.push(node(...q[k]));
          if (v[k] !== v[n]) ring.push(edge(...q[k], ...q[n]));
        }
        for (let k = 1; k + 1 < ring.length; k++) {
          tri.push(ring[0], ring[k], ring[k + 1]);
          if (!on) tri.push(ring[0] + 1, ring[k + 1] + 1, ring[k] + 1);
        }
      }
    if (!l.eye || l.eye === "open")
      for (let j = y0; j <= y1; j++)
        for (let i = x0; i <= x1; i++) {
          const k = j * W + i;
          if (a[k] >= 0.5) {
            const z = (on ? under[k] : base) + rise(u[k]);
            H[k] = max(H[k], z);
            mine[k] = max(mine[k], z);
          }
        }
    out.push({ l, which, pos, nor, tri });
  }
  // Soft shade where parts meet, read off the finished height map.
  const h = (x, y) => {
      const i = Math.round((x - lo) / U),
        j = Math.round((y - lo) / U);
      return i < 0 || j < 0 || i > N || j > N ? -999 : H[j * W + i];
    },
    K = [-0.46, -0.62, 0.64];
  for (const m of out) {
    const n = m.pos.length / 3;
    m.ao = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = m.pos[i * 3],
        y = m.pos[i * 3 + 1],
        z = m.pos[i * 3 + 2] + 0.6;
      let o = 0,
        sh = 1;
      if (m.nor[i * 3 + 2] >= -0.2) {
        for (let a = 0; a < 10; a++)
          for (const r of [5, 12, 24])
            o += max(0, min(1, (h(x + r * cos(a * 0.628), y + r * sin(a * 0.628)) - z) / r - 0.12));
        if (!m.l.eye)
          for (let t = 4; t < 70; t += 4)
            sh = min(sh, max(0, 1 + (z + K[2] * t - h(x + K[0] * t, y + K[1] * t)) / (2 + t * 0.35)));
      }
      m.ao[i * 2] = max(0, 1 - (o / 30) * 1.7);
      m.ao[i * 2 + 1] = sh;
    }
  }
  return out;
};

// One WebGL canvas for the whole page; every mascot is drawn there and copied out.
Dollop.stage ||= (() => {
  let gl,
    pr,
    un,
    cv,
    dead = false,
    era = 0;
  const made = new Map();
  const VS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 s; uniform vec2 A,B,T; uniform mat3 R; uniform vec3 V; out vec3 N; out vec2 S;
  void main(){ vec2 q=A*p.x+B*p.y+T; vec3 w=R*(vec3(q.x-120.,128.-q.y,p.z)/100.); float D=9.; mat2 M=mat2(A.x,-A.y,-B.x,B.y); N=R*normalize(vec3(inverse(transpose(M))*n.xy,n.z)); S=s; float k=D/(D-w.z);
    gl_Position=vec4((w.xy*k-V.xy)/V.z,-w.z/6.,1.); }`;
  const FS = `#version 300 es
  precision highp float; in vec3 N; in vec2 S; uniform vec3 C; uniform float gloss, fin; out vec4 o;
  void main(){ vec3 n=normalize(N), L=normalize(vec3(-.46,.62,.64)), H=normalize(L+vec3(0,0,1)); float d=max(0.,(dot(n,L)+.3)/1.3)*mix(.42,1.,S.y), sky=n.y*.5+.5;
    vec3 c=C*(d*.66+mix(.42,.52,sky)*mix(.5,1.,S.x)); c=mix(c,C*c*1.3,(1.-S.x)*.4);
    if(fin>2.5&&gloss<.5){ vec3 r=reflect(vec3(0,0,-1),n); float e=r.y*.5+.5, sun=smoothstep(.5,.62,e)*(1.-smoothstep(.8,1.,e)*.45), low=smoothstep(.5,.1,e)*.35; c=(C*(.3+1.15*sun+low)+vec3(.9,.95,1.)*sun*.16)*mix(.45,1.,S.x)*mix(.7,1.,S.y); }
    float g=max(gloss,fin>1.5&&fin<2.5?.72:0.), m=fin>.5&&fin<1.5&&gloss<.5?0.:1.; c+=pow(1.-max(n.z,0.),3.)*mix(.16,.42,g*(1.-gloss))*sky*(C+.12); c+=pow(max(dot(n,H),0.),mix(22.,140.,g))*mix(.05,.75,g)*S.y*m;
    o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.); }`;
  function start() {
    if (gl || dead) return !!gl;
    cv = document.createElement("canvas");
    gl = cv.getContext("webgl2", { alpha: true, antialias: true, preserveDrawingBuffer: true });
    if (!gl) {
      dead = true;
      return false;
    }
    pr = gl.createProgram();
    for (const [t, src] of [
      [gl.VERTEX_SHADER, VS],
      [gl.FRAGMENT_SHADER, FS],
    ]) {
      const s = gl.createShader(t);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr);
    un = Object.fromEntries(
      ["A", "B", "T", "R", "V", "C", "gloss", "fin"].map((k) => [k, gl.getUniformLocation(pr, k)]),
    );
    gl.useProgram(pr);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    cv.addEventListener(
      "webglcontextlost",
      () => {
        gl = null;
        made.clear();
        era++;
        dispatchEvent(new Event("dollop-lost"));
      },
      { once: true },
    ); // a canvas only ever has one context, so the next start makes a new canvas
    return true;
  }
  const up = (parts) =>
    parts.map((m) => {
      const buffers = [],
        vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      [
        [m.pos, 3],
        [m.nor, 3],
        [m.ao, 2],
      ].forEach(([d, n], i) => {
        const b = gl.createBuffer();
        buffers.push(b);
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0);
      });
      const e = gl.createBuffer();
      buffers.push(e);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.tri), gl.STATIC_DRAW);
      return { which: m.which, vao, buffers, n: m.tri.length };
    });
  const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  function draw(to, ms, b, pose, box = [-24, -24, 288], floor = 1, view = {}) {
    const px = to.canvas.width,
      size = px < 900 ? px * 2 : px;
    if (cv.width < size || cv.height < size) cv.width = cv.height = size;
    gl.viewport(0, 0, size, size);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { sin, cos, PI } = Math;
    const y = (view.yaw ?? -0.2) + pose.gx * 0.3 + pose.turn * 0.5 + pose.spin * 2 * PI,
      x = 0.06 + (view.pitch || 0) - pose.gy * 0.12 + (b.d.neck ? 0 : pose.nod * 0.12),
      a = cos(y),
      s = sin(y),
      c = cos(x),
      d = sin(x);
    gl.uniformMatrix3fv(un.R, false, [a, s * d, -s * c, 0, c, d, s, -a * d, a * c]);
    gl.uniform3f(un.V, (box[0] + box[2] / 2 - 120) / 100, (128 - box[1] - box[2] / 2) / 100, box[2] / 200);
    gl.uniform1f(un.fin, ["satin", "matte", "glossy", "metal"].indexOf(b.d.finish || "satin"));
    for (const m of ms) {
      const l = b.layers[m.which];
      if (l.eye && l.eye !== pose.eye) continue;
      const t = Dollop.place(l, pose, b.d, true);
      gl.uniform2f(un.A, t[0], t[1]);
      gl.uniform2f(un.B, t[2], t[3]);
      gl.uniform2f(un.T, t[4], t[5]);
      gl.uniform3fv(un.C, lin(b.T[l.t]));
      gl.uniform1f(un.gloss, l.gloss ? 1 : 0);
      gl.bindVertexArray(m.vao);
      gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
    }
    to.setTransform(1, 0, 0, 1, 0, 0);
    to.clearRect(0, 0, px, px);
    to.imageSmoothingQuality = "high";
    const q = px / box[2];
    if (floor) {
      to.setTransform(q, 0, 0, q * 0.13, -box[0] * q, (224 - box[1]) * q);
      const g = to.createRadialGradient(126, 0, 8, 126, 0, 88),
        k = 0.26 * (1 - 0.55 * pose.hop);
      g.addColorStop(0, `rgba(12,16,28,${k})`);
      g.addColorStop(0.55, `rgba(12,16,28,${k * 0.4})`);
      g.addColorStop(1, "rgba(12,16,28,0)");
      to.fillStyle = g;
      to.fillRect(30, -100, 190, 200);
      to.setTransform(1, 0, 0, 1, 0, 0);
    }
    to.drawImage(cv, 0, cv.height - size, size, size, 0, 0, px, px);
  }
  // The same outlines are only blown up once, whatever colours they are shown in.
  const keyOf = (b, N) => N + b.layers.map((l) => l.d + l.w).join(""),
    has = (b, N) => made.has(keyOf(b, N));
  let line = Promise.resolve();
  const turn = () => (line = line.then(() => new Promise((ok) => setTimeout(ok))));
  const mesh = (b, N) => {
    const key = keyOf(b, N);
    let ms = made.get(key);
    if (ms) made.delete(key);
    else ms = up(Dollop.solid(b, N));
    made.set(key, ms);
    ms.own = b.spec.character === "own";
    if (ms.own) {
      const old = [...made].filter(([, m]) => m.own);
      if (old.length > 60) {
        const [k, m] = old[0];
        made.delete(k);
        m.gone = true;
        for (const p of m) {
          gl.deleteVertexArray(p.vao);
          p.buffers.forEach((x) => gl.deleteBuffer(x));
        }
      }
    }
    return ms;
  }; // shapes people pull about never repeat, so the oldest make way
  return {
    start,
    mesh,
    has,
    turn,
    draw,
    get era() {
      return era;
    },
  };
})();

Dollop.dpr = () => Math.min(window.devicePixelRatio || 1, 2);

// ---------- the tag ----------
Dollop.warn ||= (
  (told) => (text) =>
    told.has(text) || (told.add(text), console.warn("dollop-mascot: " + text))
)(new Set()); // each thing once
if (typeof customElements !== "undefined" && !customElements.get("dollop-mascot"))
  customElements.define(
    "dollop-mascot",
    class extends HTMLElement {
      static observedAttributes = [
        "on",
        "character",
        "color",
        "look",
        "eyes",
        "extra",
        "name",
        "parts",
        "mode",
        "mood",
        "crop",
      ];
      #root = this.attachShadow({ mode: "open" });
      #act = Dollop.actor();
      #b = null;
      #els = null;
      #ms = null;
      #era = 0;
      #x = null;
      #seen = false;
      #raf = 0;
      #last = 0;
      #to = null;
      #at = null;
      #off = null;
      #due = 0;
      #size = 0;
      #said = null;
      #calm = matchMedia("(prefers-reduced-motion: reduce)");
      constructor() {
        super();
        this.#root.innerHTML = `<style>:host{display:inline-block;width:200px;height:200px;position:relative;contain:layout}:host([hidden]){display:none}:host([corner]){position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));width:112px;height:112px;z-index:2147483000}:host([corner=left]){right:auto;left:16px}svg{width:100%;height:100%;display:block;overflow:visible}:host([crop]) svg{overflow:hidden}canvas{position:absolute;inset:-10%;width:120%;height:120%;pointer-events:none}:host([crop]) canvas{inset:0;width:100%;height:100%}</style><div style="display:contents"></div>`;
      }
      get spec() {
        return Dollop.clean(
          Object.fromEntries(
            ["character", "color", "look", "eyes", "extra", "name", "parts"].map((k) => [k, this.getAttribute(k)]),
          ),
        );
      }
      set spec(s) {
        for (const [k, v] of Object.entries(Dollop.clean(s))) if (this.getAttribute(k) !== v) this.setAttribute(k, v);
      }
      get mood() {
        return this.#act.base;
      }
      set mood(m) {
        this.setAttribute("mood", m);
      }
      // idle, think, talk, happy, sad, sleep and shy last until you choose another. wave, cheer, nod, no and wow happen once.
      play(m) {
        this.#act.play(m);
        this.#wake();
      }
      get busy() {
        return this.#act.now !== "idle" || !this.#act.rested;
      }
      // 3D only: turn it. view = { yaw, pitch } in radians. quick = true makes rougher 3D at once, for while something is being dragged.
      turn(yaw, pitch = 0) {
        this.view = { yaw, pitch };
        this.#wake();
      }
      // Watch something on the page; lookAt(null) goes back to following the pointer.
      lookAt(node) {
        this.#at = node;
        this.#wake();
      }
      connectedCallback() {
        if (!this.hasAttribute("role")) this.setAttribute("role", "img");
        const move = (e) => {
            if (e.pointerType !== "touch") {
              this.#to = this.#aim(e.clientX, e.clientY);
              this.#wake();
            }
          },
          gone = () => {
            this.#to = null;
          },
          lost = () => this.#wake();
        const seen = new IntersectionObserver(
            ([e]) => {
              this.#seen = e.isIntersecting;
              if (this.#seen) this.#make();
            },
            { rootMargin: "120px" },
          ),
          size = new ResizeObserver(() => {
            this.#size = 0;
            this.#wake();
          });
        seen.observe(this);
        size.observe(this);
        addEventListener("dollop-lost", lost); // one standing still would stay blank after the browser drops 3D
        if (this.getAttribute("follow") !== "off") {
          addEventListener("pointermove", move, { passive: true });
          document.documentElement.addEventListener("pointerleave", gone);
        }
        this.#off = () => {
          seen.disconnect();
          size.disconnect();
          removeEventListener("dollop-lost", lost);
          removeEventListener("pointermove", move);
          document.documentElement.removeEventListener("pointerleave", gone);
          cancelAnimationFrame(this.#raf);
          this.#raf = 0;
        };
        if (this.hasAttribute("mood")) this.#mood(this.getAttribute("mood"));
        this.#soon();
      }
      disconnectedCallback() {
        this.#off?.();
      }
      attributeChangedCallback(k, was, now) {
        if (was === now || !this.isConnected) return;
        if (k === "mood") this.#mood(now || "idle");
        else this.#soon();
      }
      #mood(m) {
        if (Object.hasOwn(Dollop.MOODS, m)) this.play(m);
        else Dollop.warn(`there is no mood "${m}". Moods: ${Object.keys(Dollop.MOODS).join(", ")}.`);
      }
      // A wrong value still shows something, so say what happened to whoever is building the page.
      #check() {
        const said = (k) => this.getAttribute(k),
          c = said("character");
        if (c && !Object.hasOwn(Dollop.CAST, c)) {
          const near = Dollop.search(c).hits[0]?.character;
          Dollop.warn(
            `there is no character "${c}", so this is a dot. ${near ? `Did you mean "${near}"?` : "Dollop.CAST lists them all."}`,
          );
        }
        for (const k of ["color", "on"])
          if (said(k) && !Dollop.color(said(k)))
            Dollop.warn(`${k}="${said(k)}" isn't a colour like #0f766e, so it isn't used.`);
        for (const [k, l] of [
          ["look", Dollop.LOOKS],
          ["eyes", Dollop.EYES],
          ["extra", Dollop.EXTRAS],
          ["mode", ["3d", "flat"]],
        ])
          if (said(k) && !l.includes(said(k))) Dollop.warn(`${k}="${said(k)}" isn't one of ${l.join(", ")}.`);
      }
      // Named at once, not when it scrolls into view. A name the page gave it stays.
      #name() {
        const now = this.getAttribute("aria-label");
        if (now !== null && now !== this.#said) return;
        const s = this.spec,
          who = s.name || (s.character === "own" ? "" : Dollop.CAST[s.character].label);
        this.#said = this.getAttribute("label") || (who ? `${who}, the mascot` : "Mascot");
        this.setAttribute("aria-label", this.#said);
      }
      #soon() {
        this.#b = null;
        this.#name();
        if (!this.#due)
          this.#due = Promise.resolve().then(() => {
            this.#due = 0;
            this.#check();
            if (this.#seen) this.#make();
          });
      }
      #make() {
        if (this.#b && this.#era === Dollop.stage.era) return this.#wake();
        const s = this.spec,
          b = (this.#b = Dollop.build(s, this.hasAttribute("crop"), this.getAttribute("on"))),
          box = this.#root.lastChild;
        this.#era = Dollop.stage.era;
        const wide = this.clientWidth * Dollop.dpr(),
          N = this.quick ? 96 : wide > 420 ? 210 : wide > 210 ? 150 : 110,
          solid = this.getAttribute("mode") === "3d" && Dollop.stage.start(),
          late = solid && !this.quick && !Dollop.stage.has(b, N);
        if (late)
          Dollop.stage.turn().then(() => {
            if (this.#b === b && this.isConnected) {
              if (Dollop.stage.start()) Dollop.stage.mesh(b, N);
              this.#b = null;
              this.#make();
            }
          });
        if (late && this.#ms) {
          this.#ms = null;
          return;
        } // keep the old picture up meanwhile
        if (solid && !late) {
          this.#ms = Dollop.stage.mesh(b, N);
          if (!this.#x?.canvas.isConnected) {
            box.innerHTML = "<canvas></canvas>";
            this.#x = box.firstChild.getContext("2d");
            this.#size = 0;
          }
        } else {
          this.#ms = null;
          const v = this.hasAttribute("crop") ? Dollop.headBox(b.d) : [0, 0, 240, 240];
          box.innerHTML = `<svg viewBox="${v.join(" ")}" aria-hidden="true">${b.layers.map((l) => Dollop.tag(l, b.T[l.t])).join("")}</svg>`;
          this.#els = [...box.firstChild.children];
          this.#x = null;
        }
        this.#last = 0;
        this.#frame(performance.now());
        this.dispatchEvent(new Event("ready"));
      }
      #aim(x, y) {
        const r = this.getBoundingClientRect(),
          s = Math.max(280, r.width * 1.5);
        return [
          Dollop.clamp((x - r.left - r.width / 2) / s, -1, 1),
          Dollop.clamp((r.top + r.height * 0.45 - y) / s, -1, 1),
        ];
      }
      #wake() {
        if (!this.#raf && this.#seen && this.#b && this.isConnected) {
          this.#last = 0;
          this.#raf = requestAnimationFrame(this.#frame);
        }
      }
      #frame = (now) => {
        cancelAnimationFrame(this.#raf);
        this.#raf = 0;
        if (this.#last && this.#act.now === "idle" && now - this.#last < 28) {
          this.#raf = requestAnimationFrame(this.#frame);
          return;
        } // breathing needs only 30 frames a second
        if (!this.#seen || !this.#b || !this.isConnected) return;
        if (this.#ms && (this.#ms.gone || this.#era !== Dollop.stage.era)) {
          this.#b = null;
          return this.#make();
        }
        const calm = this.#calm.matches,
          dt = this.#last ? Math.min(0.05, (now - this.#last) / 1000) : 0.016;
        this.#last = now;
        const n = this.#at?.isConnected && this.#at.getBoundingClientRect(),
          p = this.#act.step(dt, n ? this.#aim(n.left + n.width / 2, n.top + n.height / 2) : this.#to, calm),
          b = this.#b;
        if (this.#x) {
          if (!this.#ms) return;
          if (!this.#size) {
            const c = this.#x.canvas;
            this.#size = Math.max(1, Math.min(1100, Math.round(c.clientWidth * Dollop.dpr())));
            c.width = c.height = this.#size;
          }
          Dollop.stage.draw(
            this.#x,
            this.#ms,
            b,
            p,
            this.hasAttribute("crop") ? Dollop.headBox(b.d) : undefined,
            this.getAttribute("shadow") === "off" || this.hasAttribute("crop") ? 0 : 1,
            this.view,
          );
        } else
          b.layers.forEach((l, i) => {
            const e = this.#els[i];
            if (l.eye) e.style.display = l.eye === p.eye ? "" : "none";
            e.setAttribute(
              "transform",
              `matrix(${Dollop.place(l, p, b.d)
                .map((v) => v.toFixed(3))
                .join(" ")})`,
            );
          });
        if (!calm && !(this.hasAttribute("still") && this.#act.now === "idle" && this.#act.rested))
          this.#raf = requestAnimationFrame(this.#frame);
      };
    },
  );
if (typeof module !== "undefined") module.exports = Dollop;
