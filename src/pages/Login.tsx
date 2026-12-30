import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { track } from "../lib/analytics";
import { useAuth } from "../lib/Auth";
import { pendingPlan, useAccess } from "../lib/Access";
import { PASSES, type PlanId } from "../lib/accessRules";
import Spinner from "../components/Spinner";
import { getBackend } from "../lib/backend";
import { heldSearch } from "../lib/jobAlert";
import SoundToggle from "../components/SoundToggle";
import Brand from "../components/Brand";
import { arrivalCamera, globeZoom } from "../lib/geo/daylight";
import { writeHandoff } from "../lib/geo/handoff";
import { createStoryMap, LONDON, StoryPins, type StoryMap } from "../lib/geo/storyMap";
import { liquidLens, reducedMotion, riseLines } from "../lib/daylightMotion";
import { hoursSince, useLiveCities, useLiveCity } from "../lib/livePlaces";
import { ago } from "../lib/freshness";
import { tealVars } from "../lib/marketingTheme";
import { useInteractionSound } from "../lib/useInteractionSound";
import "../daylight.css";
import "../login-daylight.css";
import { AppLink, navigate } from "../lib/navigation";

const SPLIT = 0.46;
const narrow = () => innerWidth <= 860;

// Login, Daylight (4 November 2026, from the approved prototype): a calm white form beside a big
// satellite globe in space, with the live counts. Signing in, or exploring as a guest, widens the
// globe to the whole screen and dives into London, where it turns into the light map and hands
// the camera to the workspace, which carries on from exactly there. Account logic is unchanged.
export default function Login() {
  // Every live city marks the globe; arriving dives to the biggest.
  const cities = useLiveCities(true);
  const city = useLiveCity(cities.length > 0, cities[0]);
  // One employer can appear in several cities. Keep the counts with their source city.
  const newest = useMemo(() => city.places
    .filter((p) => !p.locked && !p.newest.locked)
    .sort((a, b) => hoursSince(a.newest.posted ?? a.newest.seen) - hoursSince(b.newest.posted ?? b.newest.seen))
    .slice(0, 6), [city.places]);
  const [tick, setTick] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const sound = useInteractionSound();
  const [spinning, setSpinning] = useState(() => !reducedMotion());
  const [globeReady, setGlobeReady] = useState(false);
  const auth = useAuth();
  const access = useAccess();
  const params = new URLSearchParams(location.search);
  const deleted = !auth.user && params.get("deleted") === "1";
  // Arriving from a pricing tile: once signed in, the access provider resumes checkout.
  const [plan] = useState(
    () =>
      (PASSES.find((p) => p.id === params.get("plan"))?.id as
        | PlanId
        | undefined) ?? pendingPlan() ?? undefined,
  );
  const [mode, setMode] = useState<"login" | "signup" | "reset">(
    params.get("mode") === "signup" ? "signup" : "login",
  ),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    // The address a confirmation link went to; kept for this tab so a reload still shows it.
    [sentTo, setSentTo] = useState<string | null>(() => {
      try {
        return sessionStorage.getItem("ezjobs.confirm-sent");
      } catch {
        return null;
      }
    }),
    [unconfirmed, setUnconfirmed] = useState(false),
    [cooldown, setCooldown] = useState(0);
  // A signed-in visitor never stays here: the account lives in the avatar menu on the map.
  // The one exception is a chosen pass, where this page holds while checkout opens.
  const submitted = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const earthHost = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const story = useRef<StoryMap | null>(null);
  const pins = useRef<StoryPins | null>(null);
  const marks = useMemo(() => (cities.length ? cities : city.live ? [city] : [])
    .map((c) => ({ id: c.id, name: c.label, lat: c.lat, lng: c.lng, roles: c.roles })), [cities, city]);
  const marksRef = useRef(marks);
  marksRef.current = marks;
  const cityRef = useRef(city);
  cityRef.current = city;
  const arriving = useRef(false);
  // Into the workspace: the globe widens to the whole screen and dives to the roles, then the map
  // page carries on from the same camera. Without motion (or before the globe is ready) it is a
  // plain navigation, and the map page still opens on the same frame.
  const arriveRef = useRef<(path: string, animate: boolean) => void>(() => {});
  arriveRef.current = (path, animate) => {
    if (arriving.current) return;
    const cam = arrivalCamera(cityRef.current.places, innerWidth, innerHeight);
    writeHandoff({ center: cam.center, zoom: cam.zoom });
    const s = story.current;
    if (!animate || !s || reducedMotion()) return navigate(path, true);
    arriving.current = true;
    sound.play("navigate");
    setSpinning(false);
    root.current?.classList.add("is-arriving");
    requestAnimationFrame(() => s.map.resize());
    earthHost.current?.animate([{ clipPath: `inset(0 0 0 ${narrow() ? 0 : SPLIT * 100}%)` }, { clipPath: "inset(0 0 0 0%)" }], {
      duration: 900,
      easing: "cubic-bezier(.76,0,.18,1)",
      fill: "forwards",
    });
    s.map.flyTo({ center: cam.center, zoom: cam.zoom, padding: { top: 0, bottom: 0, left: 0, right: 0 }, curve: 1.5, speed: 0.9, duration: 3400, essential: true });
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      navigate(path, true);
    };
    s.map.once("moveend", go);
    setTimeout(go, 4600);
  };

  // The globe beside the form: satellite, turning slowly until you take it or pause it.
  useEffect(() => {
    liquidLens();
    riseLines(card.current, 120, 80);
    const host = earthHost.current;
    if (!host) return;
    let cancelled = false;
    const panel = () => (narrow() ? { w: innerWidth, h: innerHeight * 0.34 } : { w: innerWidth * (1 - SPLIT), h: innerHeight });
    const pad = () => ({ top: 0, bottom: 0, right: 0, left: narrow() ? 0 : Math.round(innerWidth * SPLIT) });
    void createStoryMap(host, { center: [LONDON.lng - 16, 30], zoom: globeZoom(panel().w, panel().h, narrow() ? 0.4 : 0.42), interactive: true }).then((s) => {
      if (cancelled) return s.destroy();
      story.current = s;
      s.map.scrollZoom.disable();
      s.map.setPadding(pad());
      const p = new StoryPins(s);
      pins.current = p;
      const c = cityRef.current;
      p.setPlaces(c.places);
      p.setCities(marksRef.current, () => arriveRef.current("/map", true));
      s.map.getCanvas().addEventListener("pointerdown", () => setSpinning(false));
      setGlobeReady(true);
    }).catch(() => {
      // A blocked WebGL context must leave the account form usable.
      if (!cancelled) setSpinning(false);
    });
    const onResize = () => {
      const s = story.current;
      if (!s || arriving.current) return;
      s.map.setPadding(pad());
      s.map.setZoom(globeZoom(panel().w, panel().h, narrow() ? 0.4 : 0.42));
    };
    addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      removeEventListener("resize", onResize);
      story.current?.destroy();
      story.current = null;
      pins.current = null;
    };
  }, []);
  useEffect(() => {
    const s = story.current;
    if (!s || !globeReady || !spinning) return;
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      if (arriving.current) return;
      frame = requestAnimationFrame(tick);
      if (now - last < 32 || document.hidden) return;
      const dt = Math.min(64, now - last);
      last = now;
      const center = s.map.getCenter();
      s.map.setCenter([center.lng + (360 / 120) * (dt / 1000), center.lat]);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [globeReady, spinning]);
  useEffect(() => {
    const p = pins.current;
    if (!p) return;
    p.setPlaces(city.places);
    p.setCities(marks, () => arriveRef.current("/map", true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, cities]);
  useEffect(() => {
    if (!spinning || newest.length < 2) return;
    const timer = setInterval(() => !document.hidden && setTick((n) => n + 1), 4200);
    return () => clearInterval(timer);
  }, [spinning, newest.length]);
  const latest = newest.length ? newest[tick % newest.length]! : null;
  const latestAge = latest && ago(latest.newest.posted ?? latest.newest.seen);
  const holdForCheckout = !!plan && (access.loading || !access.active);
  useEffect(() => {
    const user = auth.user;
    if (!user || holdForCheckout) return;
    let welcome = submitted.current ? "back" : "";
    try {
      sessionStorage.removeItem("ezjobs.confirm-sent");
      // Arriving from the confirmation link: the address was confirmed moments ago.
      const confirmed = Date.parse(user.email_confirmed_at ?? "");
      if (!welcome && Date.now() - confirmed < 30 * 60e3 && localStorage.getItem("ezjobs.welcomed") !== user.id) {
        welcome = "1";
        localStorage.setItem("ezjobs.welcomed", user.id);
      }
    } catch {
      /* The welcome note is optional. */
    }
    // Someone who asked for a weekly email goes back to that search, where it is switched on.
    const search = heldSearch();
    if (search) return navigate(search, true);
    arriveRef.current(welcome ? `/map?welcome=${welcome}` : "/map", !!welcome);
  }, [auth.user?.id, holdForCheckout]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);
  function rememberSent(address: string | null) {
    setSentTo(address);
    try {
      if (address) sessionStorage.setItem("ezjobs.confirm-sent", address);
      else sessionStorage.removeItem("ezjobs.confirm-sent");
    } catch {
      /* The panel lasts until reload. */
    }
  }
  async function resend(address: string) {
    if (cooldown > 0 || busy) return;
    setBusy(true);
    setError("");
    try {
      const client = await getBackend();
      const result = await client.auth.resend({
        type: "signup",
        email: address,
        options: { emailRedirectTo: new URL("/login", location.origin).href },
      });
      if (result.error) throw result.error;
      rememberSent(address);
      setUnconfirmed(false);
      setMessage(`A new confirmation link is on its way to ${address}.`);
      setCooldown(60);
    } catch (e) {
      const code = (e as { code?: string }).code;
      setError(
        code === "over_email_send_rate_limit"
          ? "Too many emails just now. Please wait a minute and try again."
          : (e as Error).message || "The email could not be sent. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const client = await getBackend();
      if (mode === "reset") {
        const result = await client.auth.resetPasswordForEmail(email, {
          redirectTo: new URL("/account/reset", location.origin).href,
        });
        if (result.error) throw result.error;
        setMessage(
          "If an account exists for this address, a recovery link will be sent.",
        );
      } else if (mode === "signup") {
        const result = await client.auth.signUp({
          email,
          password,
          options: {
            // Must stay an exact allowlisted URL; the chosen plan is kept in storage.
            emailRedirectTo: new URL("/login", location.origin).href,
          },
        });
        if (result.error) throw result.error;
        track("signup_requested");
        if (result.data.session) submitted.current = true;
        else {
          rememberSent(email);
          setCooldown(60);
        }
      } else {
        submitted.current = true;
        const result = await client.auth.signInWithPassword({
          email,
          password,
        });
        if (result.error) {
          submitted.current = false;
          throw result.error;
        }
      }
    } catch (e) {
      const code = (e as { code?: string }).code;
      setUnconfirmed(code === "email_not_confirmed");
      setError(
        code === "invalid_credentials"
          ? "The email or password did not match. Try again or reset your password."
          : code === "email_not_confirmed"
            ? "This account is waiting for its confirmation link. Check your inbox, or send a new link."
            : code === "over_email_send_rate_limit"
              ? "Email delivery is temporarily limited. Please try again later."
              : (e as Error).message ||
                "Could not reach account services. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  const title = deleted
    ? "Your account is deleted."
    : auth.user
      ? "Welcome in."
      : mode === "signup"
        ? "Create your account"
        : mode === "reset"
          ? "Reset your password"
          : "Welcome back";
  const switchMode = (m: "login" | "signup" | "reset") => {
    if (m !== mode) sound.play("toggle");
    setMode(m);
    setError("");
    setMessage("");
  };
  return (
    <div className="lgd dl-scope" ref={root} style={tealVars}>
      <div className="lgd-earth" ref={earthHost} aria-hidden="true" />
      <div className="lgd-night">
        <span className="dl-label dl-glass-night lgd-chip">
          <i className="dl-live-dot" aria-hidden="true" />
          <span>{cities.length ? `Hiring across ${cities.length} ${cities.length === 1 ? "city" : "cities"}` : "Employer hiring feeds"}</span>
        </span>
        {city.live && <div className="lgd-stat dl-glass-night">
          <strong>{city.roles.toLocaleString("en-GB")}</strong>
          <span>
            {city.roles === 1 ? "fresh role" : "fresh roles"} in <b>{city.label}</b> at{" "}
            {city.companies.toLocaleString("en-GB")} {city.companies === 1 ? "employer" : "employers"}
          </span>
          {latest && (
            <p className="lgd-latest" key={latest.key}>
              <i className="dl-live-dot" aria-hidden="true" />
              <span>
                <b>{latest.newest.title}</b> at {latest.name}
                {latestAge && ` · ${latest.newest.posted ? "Posted" : "Spotted"} ${latestAge}`}
              </span>
            </p>
          )}
        </div>}
        {(globeReady || newest.length >= 2) && <button type="button" className="dl-btn dl-btn-sm lgd-spin" onClick={() => setSpinning((v) => !v)}>
          {globeReady ? spinning ? "Pause globe" : "Turn globe" : spinning ? "Pause roles" : "Show roles"}
        </button>}
      </div>

      <main className="lgd-form-side">
        <header className="lgd-top">
          <Brand />
          <div className="lgd-top-end">
            <SoundToggle />
            <AppLink href="/" className="lgd-back">
              Back to EzJobs
            </AppLink>
          </div>
        </header>
        <section className="lgd-card" ref={card} aria-labelledby="login-title">
          <span className="dl-mask">
            <span className="dl-label dl-ink2 dl-line" data-rise>
              Your account
            </span>
          </span>
          <h1 id="login-title">
            <span className="dl-mask">
              <span key={title} className="dl-line lgd-title" data-rise>
                {title}
              </span>
            </span>
          </h1>
          <p className="lgd-sub">
            <span className="dl-mask">
              <span className="dl-line" data-rise>
                {mode === "reset" ? "Enter your email to request a password reset link." : "Keep your shortlist and application plans in sync across devices."}
              </span>
            </span>
          </p>
          {plan && !auth.user && (
            <p className="lgd-plan" role="status">
              {PASSES.find((p) => p.id === plan)!.label} pass chosen. Sign in or create an account and secure checkout opens next.
            </p>
          )}
          {auth.user ? (
            <div className="lgd-signed" aria-live="polite">
              {!access.error && <Spinner size={22} label={holdForCheckout ? "Opening secure checkout" : "Opening your map"} />}
              <p>
                {plan && !access.active
                  ? `Signed in as ${auth.user.email}. Opening secure checkout for your ${PASSES.find((p) => p.id === plan)!.label} pass.`
                  : `Signed in as ${auth.user.email}. Taking you to the map.`}
              </p>
              {access.error && (
                <p className="lgd-notice is-error" role="alert">
                  {access.error}
                </p>
              )}
            </div>
          ) : (
            <>
              <div
                className="dl-seg lgd-mode"
                role="group"
                aria-label="Account mode"
                style={{ "--n": 2, "--i": mode === "signup" ? 1 : 0 } as CSSProperties}
              >
                <span className="dl-seg-thumb" aria-hidden="true" />
                {(["login", "signup"] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m || (m === "login" && mode === "reset")} onClick={() => switchMode(m)}>
                    {m === "login" ? "Log in" : "Create an account"}
                  </button>
                ))}
              </div>
              {import.meta.env.VITE_GOOGLE_AUTH_ENABLED === "true" && (
                <>
                  <button
                    type="button"
                    className="dl-btn dl-btn-ghost dl-btn-lg lgd-google"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      const { error } = await (await getBackend()).auth.signInWithOAuth({
                        provider: "google",
                        options: { redirectTo: new URL("/login", location.origin).href },
                      });
                      if (error) {
                        setError("Google sign-in could not start. Use your email instead.");
                        setBusy(false);
                      }
                    }}
                  >
                    <span className="lgd-google-letter" aria-hidden="true">
                      G
                    </span>
                    Continue with Google
                  </button>
                  <div className="lgd-or" aria-hidden="true">
                    <span />
                    or use your email
                    <span />
                  </div>
                </>
              )}
              {sentTo ? (
                <section className="lgd-confirm" aria-live="polite">
                  <h2>Check your inbox</h2>
                  <p>
                    We sent a confirmation link to <strong>{sentTo}</strong>. Open it on this device and you will land on the map, signed in.
                  </p>
                  <ol>
                    <li>Look for an email from EzJobs, subject “Confirm your EzJobs account”.</li>
                    <li>Not there after a minute? Check spam or promotions.</li>
                  </ol>
                  <button type="button" className="dl-btn dl-btn-primary dl-btn-lg" disabled={busy || cooldown > 0} onClick={() => void resend(sentTo)}>
                    {cooldown > 0 ? `Send again in ${cooldown}s` : "Send the link again"}
                  </button>
                  <div className="lgd-confirm-actions">
                    <button
                      type="button"
                      className="lgd-text-btn"
                      onClick={() => {
                        rememberSent(null);
                        setMessage("");
                        setError("");
                        setMode("signup");
                      }}
                    >
                      Use a different email
                    </button>
                    <button
                      type="button"
                      className="lgd-text-btn"
                      onClick={() => {
                        setEmail(sentTo);
                        rememberSent(null);
                        setMessage("");
                        setError("");
                        setMode("login");
                      }}
                    >
                      Already confirmed? Log in
                    </button>
                  </div>
                  {message && (
                    <p className="lgd-notice" role="status">
                      {message}
                    </p>
                  )}
                  {error && (
                    <p className="lgd-notice is-error" role="alert">
                      {error}
                    </p>
                  )}
                </section>
              ) : (
                <form onSubmit={submit} className="lgd-form">
                  <div className="lgd-field">
                    <label htmlFor="login-email">Email address</label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      required
                      maxLength={254}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={busy}
                    />
                  </div>
                  {mode !== "reset" && (
                    <div className="lgd-field">
                      <span className="lgd-field-row">
                        <label htmlFor="login-password">Password</label>
                        {mode === "login" && (
                          <button type="button" className="lgd-text-btn" onClick={() => switchMode("reset")}>
                            Forgot password?
                          </button>
                        )}
                      </span>
                      <span className="lgd-password">
                      <input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete={mode === "signup" ? "new-password" : "current-password"}
                        required
                        // Supabase's own floor is 6 characters; no other rules apply (user request 20 October 2026).
                        minLength={mode === "signup" ? 6 : 1}
                        maxLength={128}
                        placeholder={mode === "signup" ? "Any password, 6 characters or more" : "Your password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={busy}
                      />
                        <button type="button" className="lgd-text-btn lgd-reveal" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((v) => !v)}>
                          {showPassword ? "Hide" : "Show"}
                        </button>
                      </span>
                    </div>
                  )}
                  {error && (
                    <div className="lgd-notice is-error" role="alert">
                      {error}
                      {unconfirmed && (
                        <button type="button" className="lgd-text-btn" disabled={busy || cooldown > 0} onClick={() => void resend(email)}>
                          {cooldown > 0 ? `Send again in ${cooldown}s` : "Send a new confirmation link"}
                        </button>
                      )}
                    </div>
                  )}
                  {message && (
                    <p className="lgd-notice" role="status">
                      {message}
                    </p>
                  )}
                  <button type="submit" className="dl-btn dl-btn-primary dl-btn-lg lgd-submit" disabled={busy || !auth.configured}>
                    {busy ? "Connecting…" : mode === "signup" ? "Create account" : mode === "reset" ? "Send recovery link" : "Log in"}
                  </button>
                  {mode === "reset" && (
                    <button type="button" className="lgd-text-btn lgd-back-to" onClick={() => switchMode("login")}>
                      Back to log in
                    </button>
                  )}
                </form>
              )}
              {!auth.configured && <p className="lgd-notice">Account services are being configured. You can explore as a guest.</p>}
            </>
          )}
          {auth.error && <p role="alert">{auth.error}</p>}
          <div className="lgd-or" aria-hidden="true">
            <span />
            or
            <span />
          </div>
          <a
            className="dl-btn dl-btn-ghost dl-btn-lg lgd-guest"
            href="/map"
            onClick={(e) => {
              e.preventDefault();
              arriveRef.current("/map", true);
            }}
          >
            {auth.user ? "Continue to the map" : "Explore as a guest"}
          </a>
          <p className="dl-label dl-ink2 lgd-note">Guest discoveries stay in this browser until you choose to import them.</p>
        </section>
      </main>
    </div>
  );
}
