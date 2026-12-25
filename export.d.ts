// Types for export.js.
import type Dollop = require("./mascot");

declare namespace DollopExport {
  interface MotionOptions {
    /** What it does. `wave` unless set. */
    mood?: Dollop.Mood;
    /** A colour behind it, `#rrggbb`. Without one it is see-through. */
    back?: string;
  }
  interface PictureOptions extends MotionOptions {
    mode?: "flat" | "3d";
    /** Width and height in pixels. */
    size?: number;
    /** Called with 0 to 1 while it is being made. */
    progress?: (done: number) => void;
  }
  interface Library {
    /** A 3D model with every mood as a named clip, for Blender, three.js and game engines. Browser only. */
    glb(mascot: Dollop.MascotInput, options?: { moods?: Dollop.Mood[]; detail?: number; fps?: number }): Blob;
    /** For 3D printing: closed shells that overlap, `height` in millimetres. Browser only. */
    stl(mascot: Dollop.MascotInput, options?: { height?: number; detail?: number }): Blob;
    /** Browser only. */
    gif(mascot: Dollop.MascotInput, options?: PictureOptions): Promise<Blob>;
    /** Animated PNG, with soft see-through edges. Browser only. */
    apng(mascot: Dollop.MascotInput, options?: PictureOptions & { fps?: number }): Promise<Blob>;
    /** MP4, or WebM where the browser can't record MP4: look at the blob's `type`. Takes as long as it lasts. Browser only. */
    video(mascot: Dollop.MascotInput, options?: PictureOptions & { seconds?: number }): Promise<Blob>;
    /** SVG text that moves by itself, even in an `<img>`. Flat. Works in Node. */
    animatedSvg(mascot: Dollop.MascotInput, options?: MotionOptions & { size?: number; fps?: number }): string;
    /** For the Lottie players on iOS, Android and the web. Flat. Works in Node. */
    lottie(mascot: Dollop.MascotInput, options?: MotionOptions & { fps?: number }): Record<string, unknown>;
  }
}
declare const DollopExport: DollopExport.Library;
export = DollopExport;
export as namespace DollopExport;
