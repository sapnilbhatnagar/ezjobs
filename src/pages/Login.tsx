import { useState } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import { LockKeyhole, Mail, X } from "lucide-react";
import SoundToggle from "../components/SoundToggle";
import Brand from "../components/Brand";
import OpportunityScene from "../components/OpportunityScene";
import { AppLink } from "../lib/navigation";
export default function Login() {
  const [mode, setMode] = useState<"login" | "signup">("login"),
    [preview, setPreview] = useState(false);
  return (
    <div className="login-page">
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
            {mode === "login"
              ? "Good to see you."
              : "Make room for possibility."}
          </h1>
          <p>
            One place for your discoveries,
            <br />
            your priorities and your next steps.
          </p>
          <div className="login-mode" role="group" aria-label="Account mode">
            <button
              aria-pressed={mode === "login"}
              onClick={() => setMode("login")}
            >
              Log in
            </button>
            <button
              aria-pressed={mode === "signup"}
              onClick={() => setMode("signup")}
            >
              Create an account
            </button>
          </div>
          <Button
            className="google-login-button"
            variant="outlined"
            onClick={() => setPreview(true)}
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
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPreview(true);
            }}
          >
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
                />
              </div>
            </label>
            <Button type="submit" variant="contained">
              Continue with email
            </Button>
          </form>
          <p className="login-preview-note">
            <LockKeyhole size={15} />
            <span>
              Account design preview. No password is collected and no email is
              sent.
            </span>
          </p>
          <AppLink className="guest-login-link" href="/map">
            Explore the prototype as a guest
          </AppLink>
          <small className="login-local-note">
            Your prototype shortlist and applications stay in this browser.
          </small>
        </section>
        <section
          className="login-visual-side"
          aria-label="EzJobs discovery preview"
        >
          <div>
            <span className="section-kicker">
              SOMETHING GOOD COULD BE CLOSE BY
            </span>
            <h2>
              A place for
              <br />
              your next move.
            </h2>
            <p>
              Discover on the map. Prioritise with intention.
              <br />
              Keep every next step in view.
            </p>
          </div>
          <OpportunityScene account />
          <div className="login-visual-footer">
            <span>London, UK</span>
            <span>Discover · Prioritise · Apply · Follow up</span>
          </div>
        </section>
      </main>
      <Dialog
        open={preview}
        onClose={() => setPreview(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle className="dialog-title">
          You’re in the account preview
          <IconButton
            aria-label="Close account preview"
            onClick={() => setPreview(false)}
          >
            <X size={19} />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <p>
            Secure sign-in and account sync will be connected for launch. No
            account has been created and no email has been sent.
          </p>
          <p>
            You can try the complete discovery and application journey as a
            guest.
          </p>
          <Button component={AppLink} href="/map" variant="contained" fullWidth>
            Continue as a guest
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
