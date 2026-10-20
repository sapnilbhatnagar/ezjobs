import { useState } from "react";
import { downloadAccountData, deleteOwnAccount } from "../lib/accountData";
import { Button, ThemeProvider, useTheme } from "@mui/material";
import { LockKeyhole, Mail } from "lucide-react";
import { useAuth } from "../lib/Auth";
import { pendingPlan, useAccess } from "../lib/Access";
import { PRICING, type PlanId } from "../lib/accessRules";
import Spinner from "../components/Spinner";
import { useWorkspace } from "../lib/Workspace";
import { getBackend } from "../lib/backend";
import SoundToggle from "../components/SoundToggle";
import Brand from "../components/Brand";
import FilmPlayer from "../components/FilmPlayer";
import BrandMark from "../components/BrandMark";
import { landingFriends } from "../data/landingFriends";
import type { Company } from "../data/companies";
import { tealTheme, tealVars } from "../lib/marketingTheme";
import "../login-v2.css";
import "../pricing.css";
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
export default function Login() {
  const parentTheme = useTheme();
  const [theme] = useState(() => tealTheme(parentTheme));
  const auth = useAuth(),
    workspace = useWorkspace();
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
    [confirmation, setConfirmation] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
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
        if (result.data.session && !plan) navigate("/map");
        else
          setMessage(
            "Check your email to confirm your account. Then return here to log in.",
          );
      } else {
        const result = await client.auth.signInWithPassword({
          email,
          password,
        });
        if (result.error) throw result.error;
        if (!plan) navigate("/map");
      }
    } catch (e) {
      const code = (e as { code?: string }).code;
      setError(
        code === "invalid_credentials"
          ? "The email or password did not match. Try again or reset your password."
          : code === "email_not_confirmed"
            ? "Confirm your email before logging in."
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
    <div className="login-page login-v2" style={tealVars}>
      <header>
        <Brand />
        <div className="login-header-actions">
          <SoundToggle />
          <AppLink href="/">Back to EzJobs</AppLink>
        </div>
      </header>
      <main className="login-layout">
        <section className="login-form-side">
          <span className="launch-pill">
            <span />
            Your next chapter starts here
          </span>
          <h1>
            {deleted
              ? "Your account is deleted."
              : auth.user
                ? "Your space."
                : mode === "signup"
                  ? "Make room for possibility."
                  : mode === "reset"
                    ? "Let’s get you back in."
                    : "Good to see you."}
          </h1>
          <p>
            One place for your discoveries,
            <br />
            your priorities and your next steps.
          </p>
          {plan && !auth.user && (
            <p className="pricing-banner positive" role="status">
              {PRICING.find((p) => p.id === plan)!.label} pass chosen. Sign in
              or create an account and secure checkout opens next.
            </p>
          )}
          {auth.user ? (
            <div className="account-summary">
              <p>Signed in as {auth.user.email}</p>
              <section className="plan-card" aria-label="Your plan">
                {access.loading || (plan && access.busy) ? (
                  <Spinner size={22} label="Checking your plan" />
                ) : (
                  <>
                    <span className={`plan-chip ${access.active ? "active" : ""}`}>
                      {access.plan
                        ? `${access.plan[0].toUpperCase()}${access.plan.slice(1)} pass`
                        : access.admin
                          ? access.preview_free
                            ? "Administrator · Free view"
                            : "Administrator"
                          : "Free"}
                    </span>
                    <strong>
                      {access.active
                        ? "Every company and role is open."
                        : "1 in 4 companies open."}
                    </strong>
                    <span>
                      {access.current_period_end
                        ? `${access.cancel_at_period_end || !access.active ? "Ends" : "Renews"} ${new Date(access.current_period_end).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`
                        : access.admin
                          ? "Full access through your administrator role."
                          : "Unlock every company from £3.99 a week."}
                    </span>
                    <div className="plan-card-actions">
                      {access.plan ? (
                        <Button
                          variant="outlined"
                          disabled={!!access.busy}
                          onClick={() => void access.manageBilling()}
                        >
                          {access.busy === "portal" ? (
                            <Spinner size={16} label="Opening billing" />
                          ) : (
                            "Manage billing"
                          )}
                        </Button>
                      ) : (
                        <Button component={AppLink} href="/pricing" variant="contained">
                          See plans
                        </Button>
                      )}
                      {access.admin && (
                        <Button component={AppLink} href="/admin" variant="outlined">
                          Admin portal
                        </Button>
                      )}
                    </div>
                    {access.error && <p role="alert">{access.error}</p>}
                  </>
                )}
              </section>
              <Button component={AppLink} href="/tracker" variant="contained">
                Open your tracker
              </Button>
              {!!workspace.guestCount && (
                <div className="guest-import">
                  <h2>Bring your shortlist along.</h2>
                  <p>
                    {workspace.guestCount} roles are saved in this browser. Live
                    roles are imported in small batches. Existing account work
                    is kept.
                  </p>
                  <Button
                    disabled={
                      workspace.importing ||
                      !!workspace.pending ||
                      workspace.loading
                    }
                    onClick={() => void workspace.importGuest?.()}
                    variant="outlined"
                  >
                    {workspace.importing
                      ? "Importing roles..."
                      : "Import browser shortlist"}
                  </Button>
                </div>
              )}
              <p role="status">{workspace.storageNotice}</p>
              <Button
                disabled={!!workspace.pending || busy}
                variant="outlined"
                onClick={async () => {
                  setBusy(true);
                  try {
                    await auth.signOut();
                  } catch {
                    setError("Could not sign out. Please retry.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Sign out
              </Button>
              <details className="account-data-controls">
                <summary>Your account data</summary>
                <p>
                  Download your saved roles, application plans and activity as a
                  JSON file.
                </p>
                <Button
                  variant="outlined"
                  disabled={busy || !!workspace.pending || workspace.loading}
                  onClick={async () => {
                    if (!auth.user) return;
                    setBusy(true);
                    setError("");
                    try {
                      await downloadAccountData({
                        id: auth.user.id,
                        email: auth.user.email,
                        created_at: auth.user.created_at,
                      });
                      setMessage("Your account export is ready in downloads.");
                    } catch (e) {
                      setError((e as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Download account data
                </Button>
                <details className="account-delete">
                  <summary>Delete account</summary>
                  <p>
                    This permanently deletes your account, saved roles,
                    application plans and activity. Download a copy first if you
                    want to keep them.
                  </p>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (confirmation !== "DELETE" || busy) return;
                      setBusy(true);
                      setError("");
                      try {
                        await deleteOwnAccount(password);
                        setPassword("");
                        setConfirmation("");
                        setMessage("Your EzJobs account has been deleted.");
                      } catch (e) {
                        setError((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <label>
                      Current password
                      <input
                        aria-label="Current password"
                        type="password"
                        autoComplete="current-password"
                        required
                        maxLength={128}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={busy}
                      />
                    </label>
                    <label>
                      Type DELETE to confirm
                      <input
                        aria-label="Type DELETE to confirm"
                        autoComplete="off"
                        spellCheck={false}
                        required
                        value={confirmation}
                        onChange={(e) => setConfirmation(e.target.value)}
                        disabled={busy}
                      />
                    </label>
                    <Button
                      variant="outlined"
                      type="submit"
                      disabled={
                        busy ||
                        confirmation !== "DELETE" ||
                        !password ||
                        !!workspace.pending ||
                        workspace.loading
                      }
                    >
                      Delete my account
                    </Button>
                  </form>
                </details>
              </details>
              {!!workspace.pending && (
                <p>Wait for your changes to sync before signing out.</p>
              )}
            </div>
          ) : (
            <>
              <div
                className="login-mode"
                role="group"
                aria-label="Account mode"
              >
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
              <form onSubmit={submit}>
                <label>
                  Email address
                  <div>
                    <Mail size={17} />
                    <input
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
                </label>
                {mode !== "reset" && (
                  <label>
                    Password
                    <div>
                      <LockKeyhole size={17} />
                      <input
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
                  </label>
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
              </form>
              {mode === "login" && (
                <button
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
              <p className="login-preview-note">
                <LockKeyhole size={15} />
                <span>
                  {auth.configured
                    ? "Your account keeps your shortlist, priorities and application plans together across devices."
                    : "Account services are being configured. You can explore as a guest."}
                </span>
              </p>
            </>
          )}
          {error && (
            <p className="account-notice" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="account-notice" role="status">
              {message}
            </p>
          )}
          {auth.error && <p role="alert">{auth.error}</p>}
          <AppLink className="guest-login-link" href="/map">
            {auth.user ? "Return to the map" : "Explore as a guest"}
          </AppLink>
          <small className="login-local-note">
            Guest discoveries stay in this browser until you choose to import
            them.
          </small>
        </section>
        <section className="login-visual-side" aria-label="EzJobs in motion">
          <div className="login-visual-copy">
            <span className="section-kicker">Something good could be close by</span>
            <h2>A place for your next move.</h2>
            <p>Dive in from the globe, see who is hiring around you and keep every next step in view.</p>
          </div>
          <FilmPlayer className="login-film" />
          <div className="login-friends">
            <span className="login-friend-marks" aria-hidden="true">
              {friendMarks.map((c) => (
                <BrandMark key={c.id} company={c} small />
              ))}
            </span>
            <span>Used by friends from some pretty cool places.</span>
          </div>
        </section>
      </main>
    </div>
    </ThemeProvider>
  );
}
