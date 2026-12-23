import type { CSSProperties } from "react";
import { listedOn } from "../../shared/listedOn";

/** "Featured in" and the sites with their own logos. */
export default function ListedOn() {
  return (
    <p className="jl-listed">
      Featured in {listedOn.map(([name, icon]) => <span key={name} style={{ "--icon": icon } as CSSProperties}>{name}</span>)}
    </p>
  );
}
