# Dollop

Mascots for real products. Each character is one vector drawing, shown flat or in 3D, coloured from one brand colour.
No build step, no dependencies. `mascot.js` is the whole library; the pages only use it.
It is also the npm package `dollop-mascot`: `mascot.d.ts`, `export.d.ts` and `react.d.ts` are its types, so a new character or option goes there too. `TODO.md` is what is left before it is public.
Format with `npx prettier --write .` (settings in `.prettierrc`). `clay/` is frozen: old links keep working, nothing new goes in.

- `index.html` try a character in your colour inside example product screens
- `explore.html` every character once, with search; `#kept=1` the ones kept here, `#m=...&m=...` ones somebody sent (`#about=coffee&kind=food&color=0f766e&mode=3d`); `view.html#c=cat&color=0f766e&look=light&eyes=dot&extra=glasses&mode=3d` one mascot, its files and its code
- `build.html#c=own&parts=...` the editor: pull the outline about or draw one, then choose parts. Same link format as `view.html`
- `logo.js` a logo in, a mascot out: pixels to colours, outlines and the best place for a face, all as `parts` text (`logo.…`). `mascot.js` only draws that text: `artwork` reads it, `standing` says where its edges are. Change the text format in both, and keep old text working
- `export.js` 3D models, moving pictures and Lottie, on top of `mascot.js`. It moves parts by `Dollop.joints`, so a new kind of movement goes there and every format follows
- `node pages.js` makes `public/` for the web (`vercel.json` runs it): the pages as they are, plus `mascots/<character>`. Never edit `public/`
- `node test.js` checks every character
- `node test-browser.js` opens the pages in Chrome and checks that 3D comes back after the browser drops it. Run it after touching the 3D, the tag or a page
- `clay/` the older clay modeller, separate and self-contained. It has its own AGENTS.md and tests

## A mascot is a small object

`{ character, color, look, eyes, extra, name }`. Anything missing or wrong becomes the default.

- character, one of:
  - shape: dot bubble spark ghost heart star
  - thing: shield bag mug bot rocket book bulb house camera parcel clock pencil letter bell gamepad trophy planet lock magnifier balloon puzzle phone mic car
  - nature: cloud sprout mushroom cactus sun flame moon flower tree mountain
  - animal: cat bear rabbit dog penguin elephant whale frog axolotl owl bee turtle octopus duck lion giraffe hedgehog snail crab sheep pig dino fish flamingo monkey bat chick
  - food: donut avocado cupcake icecream pizza
- color: `#rrggbb` or `#rgb` (`Dollop.color(text)` reads either, `""` if it isn't one). The tag warns once in the console about each wrong value. look: `solid` `light` `dark`. eyes: `oval` `dot` `wide` `sparkle` `lash` `sleepy`. extra: `none` `glasses` `headset` `scarf` (scarf only on characters with a neck)

```js
const Dollop = require("./mascot.js");                       // or the global Dollop on any of the pages
Dollop.search("dentist").hits                               // only what matches, best first: { character, score, why }
Dollop.suggest({ about: "online bank", color: "#0f766e", n: 6 })   // best matches first, then the rest, each character once
Dollop.svg({ character: "cat", color: "#0f766e" })                 // options: { crop: "head", back: "#fff", one: "#000", size: 512, eye: "happy" }
```

## Build one that isn't in the list

`character: "own"` takes one more field, `parts`. Write it as an object or as text; `clean` turns both into the short text used in links and in the tag's `parts` attribute.

```js
Dollop.svg({ character: "own", color: "#0f766e", eyes: "sparkle", parts: { shape: "pear", body: "two", ears: { type: "cat", size: 110, tilt: -8 }, mouth: "grin", mark: "belly", hold: "flag", colors: ["#f5b81c"] } })
Dollop.svg({ character: "own", parts: "shape.pear_body.two_ears.cat.110..-8_mouth.grin" })   // type, then its numbers in the order PARTS lists them; leave one empty for the usual value
Dollop.invent()        // a complete random one
Dollop.PARTS           // every part: its types, and [least, most, usual] for each number
Dollop.SHAPES          // named bodies. shape also takes 19 distances, middle to edge, from the top round to the bottom; both sides match
```

`colors` is [second colour, small details]; empty means worked out from `color`. `logo` is text from `DollopLogo.read(file)` (browser) or `.trace(pixels)`: it replaces `shape` as the body, or is worn with `mark: "logo"`. `finish` (`satin` `matte` `glossy` `metal`, and depth) shows only in 3D. Numbers out of range are pulled in, parts are always attached to the body, eyes stay on the face, and the whole figure is scaled to stand on the ground inside the frame, so any recipe is safe to show.

## On a web page

```html
<script src="mascot.js"></script>
<dollop-mascot character="cat" color="#0f766e" mode="3d"></dollop-mascot>
```

Attributes: the ones above (`parts` too) plus `on="#rrggbb"` (the background, so no accent is lost on it), `mode="3d"`, `mood`, `crop="head"`, `corner` (or `corner="left"`), `follow="off"`, `shadow="off"`, `label`, `still` (moves only when played). Size it with CSS.
`play("think")` lasts: idle think talk happy sad sleep shy. `play("cheer")` happens once: wave cheer nod no wow. `lookAt(element)` watches something. `turn(yaw, pitch)` turns the 3D one, in radians.

## Drawing a new character

Add an entry to `CAST` in `mascot.js`. The grid is 240 by 240, standing on y = 224. Rules the set follows: a recognisable outline, one signature detail,
rounded corners, only the tones a b c k p d e (d marks the accent, e is a dark mark on the body), no mouth unless the character needs one, and under 45 layers. Give it `kind`, its own `color`, other names in `also` and lines of work in `suits`: search reads those, and `TOPICS` holds the everyday words. Then run `node test.js`.

`dollop` is our own mascot and `fox` is retired (too close to Firefox's). Neither is suggested to anyone; both still open from old links.
