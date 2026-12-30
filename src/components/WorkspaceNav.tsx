import { BriefcaseBusiness, Library, Map, PanelsTopLeft } from "lucide-react";
import { isWorldMap } from "../lib/cityAtlas";
import { AppLink } from "../lib/navigation";
import { warmDirectory } from "../lib/directoryPage";
import { useWorkspace } from "../lib/Workspace";
export default function WorkspaceNav({
  current,
  mapHref = "/map",
  listHref = "/?list=1",
}: {
  current: "list" | "directory" | "map" | "tracker" | "auto-apply" | "pricing" | "about" | "admin";
  mapHref?: string;
  listHref?: string;
}) {
  const { applications } = useWorkspace();
  function warmMap() {
    const url = new URL(mapHref, location.origin);
    if (isWorldMap(url.pathname, url.search, url.hash)) void import("../pages/WorldMap");
    else void import("../App");
  }
  return (
    <nav className="workspace-nav glass" aria-label="Product navigation">
      <AppLink
        href={mapHref}
        onPointerEnter={warmMap}
        onFocus={warmMap}
        aria-current={current === "map" ? "page" : undefined}
      >
        <Map size={14} />
        Job Maps
      </AppLink>
      <AppLink
        href={listHref}
        onPointerEnter={() => void import("../pages/JobList")}
        onFocus={() => void import("../pages/JobList")}
        aria-current={current === "list" ? "page" : undefined}
      >
        <BriefcaseBusiness size={14} />
        Job List
      </AppLink>
      <AppLink
        href="/tracker"
        onPointerEnter={() => void import("../pages/Tracker")}
        onFocus={() => void import("../pages/Tracker")}
        aria-current={current === "tracker" ? "page" : undefined}
      >
        <PanelsTopLeft size={14} />
        Job Tracker
        {applications.length > 0 && (
          <span title={`${applications.length} applications`}>
            {applications.length > 99 ? "99+" : applications.length}
          </span>
        )}
      </AppLink>
      <AppLink
        href="/auto-apply"
        onPointerEnter={() => void import("../pages/AutoApply")}
        onFocus={() => void import("../pages/AutoApply")}
        aria-current={current === "auto-apply" ? "page" : undefined}
      >
        Auto Apply
      </AppLink>
      <AppLink
        href="/jobs"
        onPointerEnter={warmDirectory}
        onFocus={warmDirectory}
        aria-current={current === "directory" ? "page" : undefined}
      >
        <Library size={14} />
        Directory
      </AppLink>
    </nav>
  );
}
