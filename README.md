# Dollop

Mascots for real products. Pick one of 72 characters, bring your logo to life or build your own, give it your brand colour, and show it flat or in 3D. It blinks, waves, thinks and follows the pointer.

One file, no dependencies, no build step. Nothing is fetched and nothing is sent anywhere.

## On a web page

Copy `mascot.js` to your site:

```html
<script src="mascot.js"></script>
<dollop-mascot character="cat" color="#0f766e" mode="3d"></dollop-mascot>
```

Size it with CSS. This also holds its place while the script loads, which can be `defer`:

```css
dollop-mascot {
  display: inline-block;
  width: 200px;
  height: 200px;
}
```

A wrong character, colour or mood still shows a mascot, and the browser console says what was wrong. Tell it what happened:

```js
const mascot = document.querySelector("dollop-mascot");
mascot.play("cheer"); // once: wave, cheer, nod, no, wow
mascot.play("think"); // until you change it: idle, think, talk, happy, sad, sleep, shy
mascot.lookAt(emailField); // watch something on the page
```

| Attribute | Values |
| --- | --- |
| `character` | `cat`, `rocket`, `mug` and so on. `explore.html` shows them all |
| `color` | `#rrggbb` or `#rgb` |
| `look` | `solid`, `light`, `dark` |
| `eyes` | `oval`, `dot`, `wide`, `sparkle`, `lash`, `sleepy` |
| `extra` | `none`, `glasses`, `headset`, `scarf` |
| `mode` | `3d`, otherwise flat. Without WebGL 2 it stays flat |
| `mood` | any of the lasting ones above |
| `on` | the background it stands on, `#rrggbb`, so no accent is lost |
| `crop` | `head` |
| `corner` | pins it to the corner of the page; `left` for the other side |
| `label` | what a screen reader says. For decoration only, set `aria-hidden="true"` |
| `still` | moves only when played |
| `follow="off"`, `shadow="off"` | no pointer following, no shadow |

People who ask their device for less motion get a still mascot.

## With npm

```sh
npm install dollop-mascot
```

```js
import Dollop from "dollop-mascot"; // also registers <dollop-mascot> in the browser

Dollop.svg({ character: "cat", color: "#0f766e" }); // SVG text, in Node too
Dollop.svg({ character: "cat" }, { crop: "head", back: "#ffffff", size: 512 }); // an avatar
Dollop.suggest({ about: "online bank", color: "#0f766e", n: 6 }); // characters that suit it
```

### React 19

```jsx
import "dollop-mascot";

<dollop-mascot character="cat" color="#0f766e" mode="3d" ref={mascot} />;
```

With TypeScript, add this once, anywhere: `import type {} from "dollop-mascot/react";`

## Files: 3D models, moving pictures, app animations

`view.html` has a button for each. In code, they are in `export.js`, so pages that only show a mascot don't load them:

```js
import DollopExport from "dollop-mascot/export"; // or <script src="export.js"></script> after mascot.js

const cat = { character: "cat", color: "#0f766e" };
DollopExport.glb(cat); // 3D model with all twelve moods as clips
DollopExport.stl(cat, { height: 80 }); // for 3D printing, in millimetres
await DollopExport.gif(cat, { mood: "wave", mode: "3d", size: 480 });
await DollopExport.apng(cat, { mood: "wave" }); // soft see-through edges
await DollopExport.video(cat, { mood: "cheer", back: "#ffffff" }); // MP4, or WebM where MP4 can't be recorded
DollopExport.animatedSvg(cat, { mood: "wave" }); // text, in Node too
DollopExport.lottie(cat, { mood: "wave" }); // object, in Node too
```

Moving SVG and Lottie are always flat. The STL is several closed shells that overlap; slicing programs join them.

## From your logo

`build.html` takes a logo: choose it, drop it or paste it. It becomes the body, with its own outline and colours, and gets a face, arms and feet where they fit. A logo that has eyes keeps them where they are. In code it is `logo.js`, so pages that only show a mascot don't load it:

```js
import DollopLogo from "dollop-mascot/logo"; // or <script src="logo.js"></script> after mascot.js

const versions = await DollopLogo.read(file); // a File: SVG, PNG, JPG or WebP. Best first
mascot.spec = versions[0].mascot; // an ordinary mascot: links, 3D and every file format work
```

It reads the picture, not the file's code, so gradients, strokes and text are fine; a gradient becomes one flat colour, and there are six colours at most. A very thin logo or a word goes on the mascot's chest instead. Pictures under about 150 pixels lose detail. The logo becomes 1,000 to 6,000 letters of `parts` text, which makes links longer. Nothing leaves the browser.

Only use a logo you have the right to use.

## Build your own

`build.html` is the editor. In code, use `character: "own"` with `parts`:

```js
Dollop.svg({ character: "own", color: "#0f766e", parts: { shape: "pear", ears: "cat", mouth: "grin", hold: "flag" } });
```

`Dollop.PARTS` lists every part with its types and ranges.

## What stays the same in version 1

Attributes, saved links and `parts` text keep working. Drawings may get small improvements.

## Working on it

Open `index.html` in a browser; there is nothing to install. `node pages.js` makes `public/`, the folder that goes on the web, with a page for every character. `node test.js` checks every character, and `node test-browser.js` checks the pages and 3D in Chrome (Node 22 or later). `AGENTS.md` explains how to draw a new character.

## Licence

MIT, copyright Mann Patel. Use the characters in anything, including products you sell. The one exception is `dollop`, the project's own mascot: please don't use it, or the Dollop name, as your brand.

The site's font, Schibsted Grotesk, is under the SIL Open Font License (`fonts/OFL.txt`). It is not part of the npm package.
