import { lazy, Suspense, useEffect, useState } from "react";
import { SoundProvider } from "./lib/SoundProvider";
import PressFeedback from "./components/PressFeedback";
import { AuthProvider } from "./lib/Auth";
import { AccessProvider } from "./lib/Access";
import Spinner from "./components/Spinner";
import { WorkspaceStageProvider } from "./lib/WorkspaceStage";
import { WorkspaceProvider } from "./lib/Workspace";
import { AppLink, navigate, useRoute } from "./lib/navigation";
const Landing = lazy(() => import("./pages/Landing"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Login = lazy(() => import("./pages/Login"));
const Discovery = lazy(() => import("./App"));
const Tracker = lazy(() => import("./pages/Tracker"));
const Pricing = lazy(() => import("./pages/Pricing"));
const Admin = lazy(() => import("./pages/Admin"));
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
  const route = useRoute();
  const legacy =
    route === "/" &&
    (new URLSearchParams(location.hash.slice(1)).has("shortlist") ||
      ["q", "city", "view", "saved", "team", "work", "stage", "salary"].some(
        (key) => new URLSearchParams(location.search).has(key),
      ));
  useEffect(() => {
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
            : route === "/map"
              ? "Discover London · EzJobs"
              : "EzJobs · Your next role, closer than you think";
  }, [route, legacy]);
  return (
    <Suspense
      fallback={
        <div className="route-loading" role="status">
          <Spinner size={30} />
          <span>Opening your next possibility</span>
        </div>
      }
    >
      {route === "/map" || route === "/tracker" || legacy ? (
        <Workspace tracker={route === "/tracker"} />
      ) : route === "/account/reset" ? (
        <ResetPassword />
      ) : route === "/login" || route === "/account" ? (
        <Login />
      ) : route === "/pricing" ? (
        <Pricing />
      ) : route === "/admin" ? (
        <Admin />
      ) : route === "/" ? (
        <Landing />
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
        </AccessProvider>
      </AuthProvider>
    </SoundProvider>
  );
}
