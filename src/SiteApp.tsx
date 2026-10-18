import { lazy, Suspense, useEffect } from "react";
import { SoundProvider } from "./lib/SoundProvider";
import PressFeedback from "./components/PressFeedback";
import { AuthProvider } from "./lib/Auth";
import { WorkspaceProvider } from "./lib/Workspace";
import { AppLink, navigate, useRoute } from "./lib/navigation";
const Landing = lazy(() => import("./pages/Landing"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Login = lazy(() => import("./pages/Login"));
const Discovery = lazy(() => import("./App"));
const Tracker = lazy(() => import("./pages/Tracker"));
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
          : route === "/login"
            ? "Your account · EzJobs"
            : route === "/map"
              ? "Discover London · EzJobs"
              : "EzJobs · Your next role, closer than you think";
  }, [route, legacy]);
  return (
    <Suspense
      fallback={
        <div className="route-loading" role="status">
          <img src="/favicon-iris.svg" alt="" />
          Opening your next possibility...
        </div>
      }
    >
      {route === "/map" || legacy ? (
        <Discovery />
      ) : route === "/tracker" ? (
        <Tracker />
      ) : route === "/account/reset" ? (
        <ResetPassword />
      ) : route === "/login" ? (
        <Login />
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
        <WorkspaceProvider>
          <PressFeedback />
          <Routes />
        </WorkspaceProvider>
      </AuthProvider>
    </SoundProvider>
  );
}
