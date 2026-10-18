import { useState } from "react";
import { Button } from "@mui/material";
import { getBackend } from "../lib/backend";
import { useAuth } from "../lib/Auth";
import { AppLink, navigate } from "../lib/navigation";
export default function ResetPassword() {
  const auth = useAuth(),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <main className="account-recovery">
      <h1>Choose a new password.</h1>
      {auth.user ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              const { error } = await (
                await getBackend()
              ).auth.updateUser({ password });
              if (error) throw error;
              navigate("/login");
            } catch {
              setError(
                "The password could not be changed. Request a fresh recovery link and try again.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            New password
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <Button variant="contained" type="submit" disabled={busy}>
            {busy ? "Saving..." : "Save password"}
          </Button>
        </form>
      ) : (
        <p>Open the recovery link from your email to change your password.</p>
      )}
      {error && <p role="alert">{error}</p>}
      <AppLink href="/login">Return to your account</AppLink>
    </main>
  );
}
