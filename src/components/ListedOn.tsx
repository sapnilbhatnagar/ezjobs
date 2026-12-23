import type { CSSProperties } from "react";
import type { Listing } from "../../shared/listedOn";

/** A short line of sites with their own logos, for example "Featured on TrustMRR CodeHype". */
export default function ListedOn({ label, sites }: { label: string; sites: Listing[] }) {
  return (
    <p className="jl-listed">
      {label}{" "}
      {sites.map(([href, name, icon]) => <a key={href} href={href} target="_blank" rel="noopener" style={{ "--icon": icon } as CSSProperties}>{name}</a>)}
    </p>
  );
}
