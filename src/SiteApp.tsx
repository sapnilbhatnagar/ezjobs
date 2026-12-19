import { lazy, Suspense, useEffect, useState } from "react";
import { SoundProvider } from "./lib/SoundProvider";
import PressFeedback from "./components/PressFeedback";
import { AuthProvider } from "./lib/Auth";
import { AccessProvider } from "./lib/Access";
import Spinner from "./components/Spinner";
import CookieConsent from "./components/CookieConsent";
import { WorkspaceStageProvider } from "./lib/WorkspaceStage";
import { WorkspaceProvider } from "./lib/Workspace";
import { AppLink, navigate, useRoute } from "./lib/navigation";
const WorldMap = lazy(() => import("./pages/WorldMap"));
const Landing = lazy(() => import("./pages/Landing"));
// Resolve the home screen while WorkspaceProvider checks the session. If it
// is ready at first render, skip a second loading screen and Suspense delay.
const loadJobList = () => import("./pages/JobList");
const LazyJobList = lazy(loadJobList);
let readyJobList: typeof import("./pages/JobList").default | undefined;
if (location.pathname === "/") {
  void loadJobList().then(module => { readyJobList = module.default; }, () => {
    // The lazy route will retry if the speculative request failed.
  });
}
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Login = lazy(() => import("./pages/Login"));
const Discovery = lazy(() => import("./App"));
const Tracker = lazy(() => import("./pages/Tracker"));
const Pricing = lazy(() => import("./pages/Pricing"));
const Admin = lazy(() => import("./pages/Admin"));
const Privacy = lazy(() => import("./pages/Privacy"));
// Map and tracker are one space (20 October 2026): the map stays mounted and the tracker
// rises over it as a glass layer, then settles away again. Nothing reloads in between.
function Workspace({ tracker }: { tracker: boolean }) {
  const [shown, setShown] = useState(tracker);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (tracker) {
      setShown(true);
      setLeaving(false);
      return;
    }
    if (!shown) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(false);
      return;
    }
    setLeaving(true);
    const timer = setTimeout(() => {
      setShown(false);
      setLeaving(false);
    }, 280);
    return () => clearTimeout(timer);
  }, [tracker]);
  return (
    <WorkspaceStageProvider trackerOpen={tracker}>
      <Discovery overlaid={tracker} />
      {shown && (
        <Suspense fallback={null}>
          <Tracker overlay leaving={leaving} />
        </Suspense>
      )}
    </WorkspaceStageProvider>
  );
}
function Routes() {
  const [JobList] = useState(() => readyJobList ?? LazyJobList);
  const { route, world } = useRoute();
  const directory = /^\/jobs(?:\/|$)|^\/job\//.test(route);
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
    document.title =
      route === "/tracker"
        ? "Application tracker · EzJobs"
        : route === "/account/reset"
          ? "Reset your password · EzJobs"
          : route === "/login" || route === "/account"
            ? "Your account · EzJobs"
            : route === "/pricing"
              ? "Pricing · EzJobs"
              : route === "/admin"
                ? "Admin · EzJobs"
                : route === "/privacy"
                  ? "Privacy and cookies · EzJobs"
            : route === "/map"
              ? "Job Map: startup and tech jobs around the world · EzJobs"
              : route === "/about"
                ? "How EzJobs works · EzJobs"
                : "Startup and tech jobs around the world | EzJobs";
    // The homepage owns the map-search metadata; keep SPA navigation canonical to its route.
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
          <span>Opening your next possibility</span>
        </div>
      }
    >
      {world ? <WorldMap /> : route === "/map" || route === "/tracker" || legacy ? (
        <Workspace tracker={route === "/tracker"} />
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
