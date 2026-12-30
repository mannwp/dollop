// Types for mascot.js. node test.js checks that the lists here match the library.
declare namespace Dollop {
  type Character =
    | "dot" | "bubble" | "spark" | "ghost" | "heart" | "star"
    | "shield" | "bag" | "mug" | "bot" | "rocket" | "book" | "bulb" | "house" | "camera" | "parcel" | "clock" | "pencil" | "letter" | "bell" | "gamepad" | "trophy" | "planet" | "lock" | "magnifier" | "balloon" | "puzzle" | "phone" | "mic" | "car"
    | "cloud" | "sprout" | "mushroom" | "cactus" | "sun" | "flame" | "moon" | "flower" | "tree" | "mountain"
    | "cat" | "bear" | "rabbit" | "dog" | "penguin" | "elephant" | "whale" | "frog" | "axolotl" | "owl" | "bee" | "turtle" | "octopus" | "duck" | "lion" | "giraffe" | "hedgehog" | "snail" | "crab" | "sheep" | "pig" | "dino" | "fish" | "flamingo" | "monkey" | "bat" | "chick"
    | "donut" | "avocado" | "cupcake" | "icecream" | "pizza"
    /** Built from `parts`. */
    | "own";
  type Look = "solid" | "light" | "dark";
  type Eyes = "oval" | "dot" | "wide" | "sparkle" | "lash" | "sleepy";
  type Extra = "none" | "glasses" | "headset" | "scarf";
  /** These last until you choose another. */
  type LastingMood = "idle" | "think" | "talk" | "happy" | "sad" | "sleep" | "shy";
  /** These happen once. */
  type OnceMood = "wave" | "cheer" | "nod" | "no" | "wow";
  type Mood = LastingMood | OnceMood;

  type Shape = "round" | "egg" | "pear" | "square" | "pill" | "bean" | "gumdrop" | "drop" | "triangle" | "heart" | "star" | "flower" | "cloud" | "peak" | "bell";
  interface Part {
    type?: string;
    size?: number;
    pos?: number;
    gap?: number;
    tilt?: number;
    depth?: number;
    /** The face, sideways. Only on a body made from a logo. */
    side?: number;
  }
  type PartName = "body" | "eyes" | "mouth" | "mask" | "cheeks" | "ears" | "top" | "arms" | "hold" | "feet" | "tail" | "mark" | "finish";
  /** What an "own" mascot is made of. A plain word sets only the type. `Dollop.PARTS` lists the types and ranges. */
  type Parts = { [K in PartName]?: string | Part } & {
    /** A named body, or 19 distances from the middle to the edge, top round to bottom. */
    shape?: Shape | number[];
    /** Second colour, then small details. Empty means worked out from `color`. */
    colors?: string[];
    /** A logo as text, made by `logo.js`. It is the body, or a badge on the chest with `mark: "logo"`. */
    logo?: string;
  };

  /** Anything missing or wrong becomes the default. */
  interface MascotInput {
    character?: Character | (string & {});
    /** `#rrggbb` or `#rgb` */
    color?: string;
    look?: Look;
    eyes?: Eyes;
    extra?: Extra;
    name?: string;
    parts?: Parts | string;
  }
  interface Mascot {
    character: Character;
    color: string;
    look: Look;
    eyes: Eyes;
    extra: Extra;
    name: string;
    parts?: string;
  }
  interface SvgOptions {
    /** A square around the face, for avatars and app icons. */
    crop?: "head";
    /** Fills the background. */
    back?: string;
    /** The background it will stand on, so no accent is lost on it. */
    on?: string;
    /** A single ink, for stamps and embroidery. */
    one?: string;
    /** The colour behind that single ink. White unless set. */
    paper?: string;
    /** Width and height in pixels. */
    size?: number;
    eye?: "open" | "happy" | "shut";
  }

  interface Library {
    /** The drawing as SVG text. Works in Node too. */
    svg(mascot?: MascotInput, options?: SvgOptions): string;
    /** Only what matches, best first. `color` is set when the words name one. */
    search(text?: string): { color?: string; hits: { character: Character; score: number; why: string }[] };
    /** Best matches first, then the rest, each character once. */
    suggest(options?: { about?: string; color?: string; look?: Look; n?: number; from?: number }): Mascot[];
    clean(mascot?: MascotInput): Mascot;
    /** `"#0a7"`, `"0F766E"` and so on as `#rrggbb`, or `""` when it isn't a colour. */
    color(text: string): string;
    /** A complete random mascot. */
    invent(random?: () => number): Mascot;
    /** Parts as the short text used in links and in the tag's `parts` attribute. */
    pack(parts?: Parts | string): string;
    /** How well two colours stand apart, 1 to 21. */
    contrast(a: string, b: string): number;
    /** How much a logo that wide and high is scaled to be as big as the other bodies. */
    logoScale(width: number, height: number): number;
    readonly LOOKS: Look[];
    readonly EYES: Eyes[];
    readonly EXTRAS: Extra[];
    readonly MOODS: Record<Mood, object>;
    /** Every part: its types, and [least, most, usual] for each number. */
    readonly PARTS: Record<PartName, { types: string[] } & { [number: string]: string[] | [number, number, number] }>;
    readonly SHAPES: Record<Shape, number[]>;
    readonly CAST: Record<Character, { label: string; kind: string; color: string; also: string; suits: string }>;
  }

  /** The `<dollop-mascot>` tag. */
  interface MascotElement extends HTMLElement {
    get spec(): Mascot;
    set spec(mascot: MascotInput);
    mood: LastingMood;
    /** True while it is doing something. */
    readonly busy: boolean;
    play(mood: Mood): void;
    /** Watch something on the page. `null` goes back to following the pointer. */
    lookAt(node: Element | null): void;
    /** Turn the 3D one, in radians. */
    turn(yaw: number, pitch?: number): void;
  }
  /** The tag's attributes. */
  interface MascotAttributes extends Omit<MascotInput, "parts"> {
    parts?: string;
    mode?: "flat" | "3d";
    mood?: LastingMood;
    crop?: "head";
    corner?: boolean | "left";
    /** The background it stands on, `#rrggbb`. */
    on?: string;
    follow?: "off";
    shadow?: "off";
    /** What a screen reader says. */
    label?: string;
    /** Moves only when played. */
    still?: boolean;
  }
}
declare const Dollop: Dollop.Library;
export = Dollop;
export as namespace Dollop;

declare global {
  interface HTMLElementTagNameMap {
    "dollop-mascot": Dollop.MascotElement;
  }
}
