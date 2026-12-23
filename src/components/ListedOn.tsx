import type { CSSProperties } from "react";
import type { Listing } from "../../shared/listedOn";

/** "Featured in" and the sites with their own logos. Launches still ahead follow after "and soon". */
export default function ListedOn({ sites, soon = [] }: { sites: Listing[]; soon?: Listing[] }) {
  const show = (listings: Listing[]) => listings.map(([href, name, icon]) => {
    const logo = { "--icon": icon } as CSSProperties;
    return href ? <a key={name} href={href} target="_blank" rel="noopener" style={logo}>{name}</a> : <span key={name} style={logo}>{name}</span>;
  });
  return (
    <p className="jl-listed">
      Featured in {show(sites)}
      {soon.length > 0 && <>and soon {show(soon)}</>}
    </p>
  );
}
