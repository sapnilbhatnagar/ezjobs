import { Map, PanelsTopLeft } from "lucide-react";
import { AppLink } from "../lib/navigation";
import { useWorkspace } from "../lib/Workspace";
export default function WorkspaceNav({
  current,
}: {
  current: "map" | "tracker";
}) {
  const { applications } = useWorkspace();
  return (
    <nav className="workspace-nav glass" aria-label="Product navigation">
      <AppLink
        href="/map"
        aria-current={current === "map" ? "page" : undefined}
      >
        <Map size={15} />
        Map
      </AppLink>
      <AppLink
        href="/tracker"
        onPointerEnter={() => void import("../pages/Tracker")}
        onFocus={() => void import("../pages/Tracker")}
        aria-current={current === "tracker" ? "page" : undefined}
      >
        <PanelsTopLeft size={15} />
        Tracker
        {applications.length > 0 && (
          <span title={`${applications.length} applications`}>
            {applications.length > 99 ? "99+" : applications.length}
          </span>
        )}
      </AppLink>
    </nav>
  );
}
