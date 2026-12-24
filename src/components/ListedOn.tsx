import type { CSSProperties } from "react";
import { listedOn } from "../../shared/listedOn";

/** "Featured in" and the sites with their own logos. */
export default function ListedOn() {
  return (
    <p className="jl-listed">
      Featured in {listedOn.map(([name, icon, url]) => {
        const logo = { "--icon": icon } as CSSProperties;
        return url ? <a key={name} href={url} target="_blank" rel="noopener" title={name} style={logo}>{name}</a> : <span key={name} title={name} style={logo}>{name}</span>;
      })}
    </p>
  );
}
