import { useEffect, useRef, useState } from "react";
import { Button, ThemeProvider, useTheme } from "@mui/material";
import { LockKeyhole, Mail, Pause, Play } from "lucide-react";
import { useAuth } from "../lib/Auth";
import { pendingPlan, useAccess } from "../lib/Access";
import { PRICING, type PlanId } from "../lib/accessRules";
import Spinner from "../components/Spinner";
import { getBackend } from "../lib/backend";
import SoundToggle from "../components/SoundToggle";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import CityScene from "../components/CityScene";
import { useCity } from "../lib/cityBoard";
import { landingFriends } from "../data/landingFriends";
import type { Company } from "../data/companies";
import { tealTheme, tealVars } from "../lib/marketingTheme";
import "../pricing.css";
import "../login-v3.css";
import { AppLink, navigate } from "../lib/navigation";
const friendMarks = landingFriends.slice(0, 7).map(
  ([name, domain]): Company => ({
    id: `friend-${domain}`,
    name,
    mark: name[0],
    color: "#ffffff",
    ink: "#1d1d1f",
    city: "london",
    lat: 0,
    lng: 0,
    area: "",
    industry: "",
    stage: "",
    size: "",
    description: "",
    website: `https://${domain}`,
    jobs: [],
  }),
);
// Login, reimagined 2 November 2026: a white form beside the night city from the landing page,
// with the live counts. Account logic is unchanged.
export default function Login() {
  const parentTheme = useTheme();
  const city = useCity();
  const [motion, setMotion] = useState(
    () => !(typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches),
  );
  const [theme] = useState(() => tealTheme(parentTheme));
  const auth = useAuth();
  const access = useAccess();
  const params = new URLSearchParams(location.search);
  const deleted = !auth.user && params.get("deleted") === "1";
  // Arriving from a pricing tile: once signed in, the access provider resumes checkout.
  const [plan] = useState(
    () =>
      (PRICING.find((p) => p.id === params.get("plan"))?.id as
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
    navigate(welcome ? `/map?welcome=${welcome}` : "/map", true);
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
  return (
    <ThemeProvider theme={theme}>
    <div className="login-page lgx" data-palette="cyan" style={tealVars}>
      <main className="lgx-layout">
        <section className="lgx-form-side">
          <header className="lgx-header">
            <Brand />
            <div className="login-header-actions">
              <SoundToggle />
              <AppLink href="/">Back to EzJobs</AppLink>
            </div>
          </header>
          <div className="lgx-card">
          <h1>
            {deleted
              ? "Your account is deleted."
              : auth.user
                ? "Welcome in."
                : mode === "signup"
                  ? "Make room for possibility."
                  : mode === "reset"
                    ? "Let’s get you back in."
                    : "Good to see you."}
          </h1>
          <p className="lgx-sub">Your shortlist, priorities and next steps, in one place.</p>
          {plan && !auth.user && (
            <p className="pricing-banner positive" role="status">
              {PRICING.find((p) => p.id === plan)!.label} pass chosen. Sign in
              or create an account and secure checkout opens next.
            </p>
          )}
          {auth.user ? (
            <div className="account-summary" aria-live="polite">
              {!access.error && (
                <Spinner size={22} label={holdForCheckout ? "Opening secure checkout" : "Opening your map"} />
              )}
              <p>
                {plan && !access.active
                  ? `Signed in as ${auth.user.email}. Opening secure checkout for your ${PRICING.find((p) => p.id === plan)!.label} pass.`
                  : `Signed in as ${auth.user.email}. Taking you to the map.`}
              </p>
              {access.error && (
                <p className="account-notice is-error" role="alert">
                  {access.error}
                </p>
              )}
            </div>
          ) : (
            <>
              <div
                className="login-mode"
                role="group"
                aria-label="Account mode"
                data-mode={mode === "signup" ? "signup" : "login"}
              >
                <span className="lgx-mode-thumb" aria-hidden="true" />
                {(["login", "signup"] as const).map((m) => (
                  <button
                    key={m}
                    aria-pressed={mode === m}
                    onClick={() => {
                      setMode(m);
                      setError("");
                      setMessage("");
                    }}
                  >
                    {m === "login" ? "Log in" : "Create an account"}
                  </button>
                ))}
              </div>
              {import.meta.env.VITE_GOOGLE_AUTH_ENABLED === "true" && (
                <>
                  <Button
                    className="google-login-button"
                    variant="outlined"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      const { error } = await (
                        await getBackend()
                      ).auth.signInWithOAuth({
                        provider: "google",
                        options: {
                          redirectTo: new URL("/login", location.origin).href,
                        },
                      });
                      if (error) {
                        setError(
                          "Google sign-in could not start. Use your email instead.",
                        );
                        setBusy(false);
                      }
                    }}
                  >
                    <span className="google-letter" aria-hidden="true">
                      G
                    </span>
                    Continue with Google
                  </Button>
                  <div className="login-divider">
                    <span />
                    or use your email
                    <span />
                  </div>
                </>
              )}
              {sentTo ? (
                <section className="confirm-panel" aria-live="polite">
                  <span className="confirm-icon" aria-hidden="true">
                    <Mail size={22} />
                  </span>
                  <h2>Check your inbox</h2>
                  <p>
                    We sent a confirmation link to <strong>{sentTo}</strong>.
                    Open it on this device and you will land on the map, signed in.
                  </p>
                  <ol>
                    <li>Look for an email from EzJobs, subject “Confirm your EzJobs account”.</li>
                    <li>Not there after a minute? Check spam or promotions.</li>
                  </ol>
                  <Button variant="contained" disabled={busy || cooldown > 0} onClick={() => void resend(sentTo)}>
                    {cooldown > 0 ? `Send again in ${cooldown}s` : "Send the link again"}
                  </Button>
                  <div className="confirm-actions">
                    <button
                      className="account-text-button"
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
                      className="account-text-button"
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
                  {message && <p className="account-notice" role="status">{message}</p>}
                  {error && <p className="account-notice is-error" role="alert">{error}</p>}
                </section>
              ) : (
              <form onSubmit={submit} className="lgx-form">
                <div className="lgx-field">
                  <label htmlFor="login-email">Email address</label>
                  <div className="lgx-input">
                    <Mail size={17} aria-hidden="true" />
                    <input
                      id="login-email"
                      aria-label="Email address"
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
                </div>
                {mode !== "reset" && (
                  <div className="lgx-field">
                    <span className="lgx-label-row">
                      <label htmlFor="login-password">Password</label>
                      {mode === "login" && !sentTo && (
                        <button
                          type="button"
                          className="account-text-button"
                          onClick={() => {
                            setMode("reset");
                            setError("");
                            setMessage("");
                          }}
                        >
                          Forgot password?
                        </button>
                      )}
                    </span>
                    <div className="lgx-input">
                      <LockKeyhole size={17} aria-hidden="true" />
                      <input
                        id="login-password"
                        aria-label="Password"
                        type="password"
                        autoComplete={
                          mode === "signup"
                            ? "new-password"
                            : "current-password"
                        }
                        required
                        // Supabase's own floor is 6 characters; no other rules apply (user request 20 October 2026).
                        minLength={mode === "signup" ? 6 : 1}
                        maxLength={128}
                        placeholder={
                          mode === "signup"
                            ? "Any password, 6 characters or more"
                            : "Your password"
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={busy}
                      />
                    </div>
                  </div>
                )}
                {error && (
                  <div className="account-notice is-error" role="alert">
                    {error}
                    {unconfirmed && (
                      <button
                        type="button"
                        className="account-text-button"
                        disabled={busy || cooldown > 0}
                        onClick={() => void resend(email)}
                      >
                        {cooldown > 0 ? `Send again in ${cooldown}s` : "Send a new confirmation link"}
                      </button>
                    )}
                  </div>
                )}
                {message && (
                  <p className="account-notice" role="status">
                    {message}
                  </p>
                )}
                <Button
                  type="submit"
                  variant="contained"
                  disabled={busy || !auth.configured}
                >
                  {busy
                    ? "Connecting..."
                    : mode === "signup"
                      ? "Create account"
                      : mode === "reset"
                        ? "Send recovery link"
                        : "Log in with email"}
                </Button>
                {mode === "reset" && (
                  <button
                    type="button"
                    className="account-text-button lgx-back"
                    onClick={() => {
                      setMode("login");
                      setError("");
                      setMessage("");
                    }}
                  >
                    Back to log in
                  </button>
                )}
              </form>
              )}
              {!auth.configured && (
                <p className="login-preview-note">
                  <LockKeyhole size={15} />
                  <span>Account services are being configured. You can explore as a guest.</span>
                </p>
              )}
            </>
          )}
          {auth.error && <p role="alert">{auth.error}</p>}
          <div className="lgx-or">
            <span />
            or
            <span />
          </div>
          <AppLink className="guest-login-link" href="/map">
            {auth.user ? "Continue to the map" : "Explore as a guest"}
          </AppLink>
          </div>
          <small className="login-local-note">
            Guest discoveries stay in this browser until you choose to import
            them.
          </small>
        </section>
        <section className="lgx-night" aria-label="EzJobs, live">
          <div className="lgx-night-copy">
            <span className="lgx-chip">
              <i aria-hidden="true" />
              {city.postedToday ? `Live · ${city.postedToday.toLocaleString("en-GB")} roles posted today` : "Live from employer hiring feeds"}
            </span>
            <h2>The city is hiring.</h2>
            <p>
              <strong>{city.roles.toLocaleString("en-GB")}</strong> live roles at{" "}
              <strong>{city.companies.toLocaleString("en-GB")}</strong> companies, all from the last 21 days.
            </p>
          </div>
          <CityScene city={city} variant="panel" paused={!motion} className="lgx-city" />
          <div className="lgx-night-foot">
            <div className="login-friends">
              <span className="login-friend-marks" aria-hidden="true">
                {friendMarks.map((c) => (
                  <BrandMark key={c.id} company={c} small />
                ))}
              </span>
              <span>Used by friends from some pretty cool places.</span>
            </div>
            <button
              type="button"
              className="lgx-motion"
              aria-pressed={!motion}
              onClick={() => setMotion((m) => !m)}
            >
              {motion ? <Pause size={14} /> : <Play size={14} />}
              {motion ? "Pause motion" : "Play motion"}
            </button>
          </div>
        </section>
      </main>
    </div>
    </ThemeProvider>
  );
}
