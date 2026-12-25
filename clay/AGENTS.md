# Building in Dollop as an agent

You never need coordinates. Say what to add and where, read the notes, look at a picture, adjust.

**In a browser** (`build.html`, no server needed), run JavaScript in the page:

```js
dollop.run(`start ball size 7 stretch 3
add ring name handle on body at back size 5`)   // { ok, size, parts, notes } or { ok: false, error }
dollop.look("sheet")    // PNG data URL: front, right, back and corner. Also "front", "top", ...
dollop.help()           // the whole command language
dollop.link()           // a link with the model inside it
```

If you can only click and type, press **Type commands** and use the box.

**In a terminal:** `node cli.js model.txt out.glb` prints the same report and writes the file. `node cli.js help` prints the language.

## Things worth knowing

- A script is all or nothing. If one line fails, nothing changes, and the error names the line.
- Every part sits on its parent's surface, so nothing can float. Attach things to the part they belong to
  (`add ball name foot on leg at tip`), and they follow when it moves.
- The front of the model faces you: `front` is towards the viewer, `top` is up.
- Repeat a direction to weight it. `front front top` is mostly front and a little up.
- Anything off the centre line gets a mirrored twin. Say `one` if you want a single part.
- `ring 6` goes round the parent (legs, petals, crowns). `row 6` runs along the spine (plates, buttons).
- `carve` cuts through what was added **before** it. Add teeth or a tongue after the mouth.
- Sizes are steps, and a part stays within 5 below and 1 above its parent. Change by steps with `size +1`.
- Colours are roles (`main second accent light dark`), so choose the palette whenever you like.
- `notes` tells you what a picture might not: parts that are hidden, or melting into something they shouldn't.
  An empty list means nothing is wrong, not that it looks right. Look at the picture too.

## Example

```
palette canary
finish glaze
start ball name pot size 7 stretch 3
add ring name handle on pot at back size 5 tone second
add horn name spout on pot at front size 6 stretch 5 curl 2 tone second
add dome name lid on pot at top size 6 stretch 2 tone accent
add ball name knob on lid at top size 2 tone light
```

## Mascots

`index.html` is the home page, `explore.html` suggests mascots, `build.html` is the editor, `view.html#<model>` shows one, and `embed.js` puts it on any page. A mascot is an ordinary
model, so everything above still works on it. Its name is the name of its first part.

```
node cli.js mascot "coffee shop" "#5b4bff" 6        names, kinds and links
```
```js
dollop.mascots({ about: "coffee shop", colour: "#5b4bff", kind: "cup", n: 6 })   // on explore.html: [{ name, kind, model, view }]
```

On a web page:

```html
<script src="https://your-host/dollop/embed.js"></script>
<dollop-mascot id="pal" model="<model text>"></dollop-mascot>      <!-- add corner to pin it to the bottom right -->
```
```js
pal.play("think")          // lasts: idle think talk happy sad sleep shy
pal.play("cheer")          // once, then back to the lasting mood: wave cheer nod no wow
pal.lookAt(someElement)    // watch something on the page; lookAt(null) follows the pointer again
```

`mascots.js` rolls again until `faults(model)` finds nothing wrong: covered or touching eyes, a hidden mouth, limbs melting into each
other. Call it on your own model too: `require("./mascots.js").faults(model)` returns a list, empty when it is fine.

Attributes: `model`, `mood`, `label`, `corner` (or `corner="left"`), `follow="off"`, `shadow="off"`. Set the size with CSS.
Where scripts aren't allowed, use `<iframe src="https://your-host/dollop/view.html?mood=idle#<model>">` and send it
`frame.contentWindow.postMessage({ dollop: "cheer" }, "*")`. `example.html` is a working page to copy from.

Moving parts are found by name: arm, wing and hand wave; ear, leaf, stem, antenna and tuft bob; tail and tentacle swish.
Only a limb, horn or fin can move, and not if the face is on it.
