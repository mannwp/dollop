// Types for logo.js.
import type Dollop = require("./mascot");

declare namespace DollopLogo {
  interface Options {
    /** The body colour for a logo that is only white. */
    color?: string;
  }
  interface Version {
    /** "Whole logo", "Without the name", "Just the sign", "Filled in" or "On its chest". */
    name: string;
    /** How well a face fits, higher is better. */
    score: number;
    mascot: Dollop.Mascot;
  }
  interface Library {
    /** What a logo could become, best first. SVG, PNG, JPG or WebP. Nothing is sent anywhere. Browser only. */
    read(file: File | Blob, options?: Options): Promise<Version[]>;
    /** The same from pixels, RGBA. Works in Node. `soft`: how much neighbours may differ and still be one colour, 10 unless set. */
    trace(
      picture: { data: ArrayLike<number>; width: number; height: number; soft?: number },
      options?: Options,
    ): Version[];
  }
}
declare const DollopLogo: DollopLogo.Library;
export = DollopLogo;
export as namespace DollopLogo;
