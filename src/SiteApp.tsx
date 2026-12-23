import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import { SoundProvider } from "./lib/SoundProvider";
import PressFeedback from "./components/PressFeedback";
import { AuthProvider } from "./lib/Auth";
import { AccessProvider } from "./lib/Access";
import Spinner from "./components/Spinner";
import CookieConsent from "./components/CookieConsent";
import { WorkspaceStageProvider, useWorkspaceStage } from "./lib/WorkspaceStage";
import { WorkspaceProvider } from "./lib/Workspace";
import { AppLink, navigate, useRoute } from "./lib/navigation";
import { isWorldMap } from "./lib/cityAtlas";
import { productMeta } from "./lib/productMeta";

// Start the matching screen alongside session restoration. Choose a stable
// component on first mount, including when the session finishes first.
function page<P extends object>(matches: boolean, load: () => Promise<{ default: ComponentType<P> }>) {
  const Lazy = lazy(load);
  let ready: ComponentType<P> | undefined;
  if (matches) void load().then(module => { ready = module.default; }, () => {});
  return function Page(props: P) {
    const [Screen] = useState(() => ready ?? Lazy);
    return <Screen {...props} />;
  };
}

const path = location.pathname;
const world = isWorldMap(path, location.search, location.hash);
const WorldMap = page(world, () => import("./pages/WorldMap"));
const Landing = page(path === "/about", () => import("./pages/Landing"));
// Pages the server writes: job lists, one role, and how assistants connect.
const JobList = page(path === "/" || /^\/(?:jobs?|role|mcp)(?:\/|$)/.test(path), () => import("./pages/JobList"));
const ResetPassword = page(path === "/account/reset", () => import("./pages/ResetPassword"));
const Login = page(path === "/login" || path === "/account", () => import("./pages/Login"));
const Discovery = page(path === "/map" && !world, () => import("./App"));
const Tracker = page(path === "/tracker", () => import("./pages/Tracker"));
const Pricing = page(path === "/pricing", () => import("./pages/Pricing"));
const Admin = page(path === "/admin", () => import("./pages/Admin"));
const Privacy = page(path === "/privacy", () => import("./pages/Privacy"));
// Only mount the map when the user explicitly asks to see one.
function Workspace() {
  const { trackerOpen, trackerView } = useWorkspaceStage();
  if (!trackerOpen) return <Discovery />;
  return (
    <>
      {trackerView === "map" && <Suspense fallback={null}><Discovery overlaid /></Suspense>}
      <Tracker />
    </>
  );
}
function Routes() {
  const { route, world } = useRoute();
  const directory = /^\/jobs(?:\/|$)|^\/(?:job|role)\/|^\/mcp$/.test(route);
  const legacy =
    route === "/" &&
    (new URLSearchParams(location.hash.slice(1)).has("shortlist") ||
      // "/" is the job list (7 December 2026): search, city and workplace are understood there;
      // old links with map-only settings still open the map.
      ["view", "saved", "team", "stage", "salary", "company"].some(
        (key) => new URLSearchParams(location.search).has(key),
      ));
  useEffect(() => {
    if (directory) return;
    if (legacy) navigate("/map" + location.search + location.hash, true);
    const page = productMeta[route as keyof typeof productMeta];
    document.title = page?.title ?? (
      route === "/tracker" ? "Application tracker · EzJobs"
      : route === "/account/reset" ? "Reset your password · EzJobs"
      : route === "/login" || route === "/account" ? "Your account · EzJobs"
      : route === "/admin" ? "Admin · EzJobs"
      : route === "/privacy" ? "Privacy and cookies · EzJobs"
      : productMeta["/"].title
    );
    const description = page?.description ?? productMeta["/"].description;
    // A direct Directory visit has Open Graph tags but no Twitter tags.
    for (const name of ["twitter:title", "twitter:description"]) {
      if (!document.querySelector(`meta[name="${name}"]`))
        document.head.append(Object.assign(document.createElement("meta"), { name }));
    }
    document.querySelectorAll('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]')
      .forEach(tag => tag.setAttribute("content", description));
    const canonical = new URL(route, "https://www.ezjobs.company").href;
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", canonical);
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", canonical);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
    document.querySelector('meta[name="twitter:title"]')?.setAttribute("content", document.title);
  }, [route, legacy, directory]);
  return (
    <Suspense
      fallback={directory ? null :
        <div className="route-loading" role="status">
          <Spinner size={30} />
          <span>Opening EzJobs</span>
        </div>
      }
    >
      {world ? <WorldMap /> : route === "/map" || route === "/tracker" || legacy ? (
        <WorkspaceStageProvider trackerOpen={route === "/tracker"}>
          <Workspace />
        </WorkspaceStageProvider>
      ) : route === "/account/reset" ? (
        <ResetPassword />
      ) : route === "/login" || route === "/account" ? (
        <Login />
      ) : route === "/pricing" ? (
        <Pricing />
      ) : route === "/admin" ? (
        <Admin />
      ) : route === "/privacy" ? (
        <Privacy />
      ) : route === "/about" ? (
        <Landing />
      ) : route === "/" || directory ? (
        <JobList directory={directory ? route : undefined} />
      ) : (
        <div className="not-found-page">
          <h1>Let’s find your way back.</h1>
          <p>This page could not be found.</p>
          <AppLink href="/">Open EzJobs</AppLink>
        </div>
      )}
    </Suspense>
  );
}
export default function SiteApp() {
  return (
    <SoundProvider>
      <AuthProvider>
        <AccessProvider>
          <WorkspaceProvider>
            <PressFeedback />
            <Routes />
          </WorkspaceProvider>
          <CookieConsent />
        </AccessProvider>
      </AuthProvider>
    </SoundProvider>
  );
}
