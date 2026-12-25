// Lets React 19 and TypeScript accept <dollop-mascot>. Add once, anywhere: import type {} from "dollop-mascot/react";
import type { ClassAttributes, HTMLAttributes } from "react";
import type Dollop from "./mascot";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "dollop-mascot": Omit<HTMLAttributes<Dollop.MascotElement>, "color"> & ClassAttributes<Dollop.MascotElement> & Dollop.MascotAttributes & { spec?: Dollop.MascotInput };
    }
  }
}
