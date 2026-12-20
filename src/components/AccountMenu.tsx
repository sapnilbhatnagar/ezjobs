import { useState } from "react";
import { Button, Dialog, IconButton, Popover } from "@mui/material";
import {
  CircleHelp,
  DoorOpen,
  FileJson,
  Keyboard,
  LayoutList,
  Shield,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "../lib/Auth";
import { useAccess } from "../lib/Access";
import { useWorkspace } from "../lib/Workspace";
import { PRICING } from "../lib/accessRules";
import { deleteOwnAccount, downloadAccountData } from "../lib/accountData";
import { navigate } from "../lib/navigation";
import Spinner from "./Spinner";
import "../account-menu.css";
import { AVATARS, AvatarFace, useAvatar } from "../lib/avatars";

const DAY = 24 * 3600 * 1000;
const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

/** The account lives where people look for it: under the avatar, over the map (after NextMove).
 *  Plan, time left, upgrade, administrator view, data and sign out, without leaving the map. */
export default function AccountMenu({
  anchor,
  onClose,
  onShortcuts,
  onAbout,
}: {
  anchor: HTMLElement | null;
  onClose: () => void;
  onShortcuts: () => void;
  onAbout: () => void;
}) {
  const auth = useAuth();
  const access = useAccess();
  const workspace = useWorkspace();
  const [dataOpen, setDataOpen] = useState(false);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [notice, setNotice] = useState("");
  const [avatarNotice, setAvatarNotice] = useState("");
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [picking, setPicking] = useState(false);
  const { avatar, choose } = useAvatar();
  const user = auth.user;
  const initial = user?.email ? user.email[0]!.toUpperCase() : "G";
  const pick = async (id: string | null) => {
    if (savingAvatar) return;
    setSavingAvatar(true);
    try {
      await choose(id);
      setAvatarNotice(id ? `Avatar set to ${AVATARS.find((a) => a.id === id)!.label}.` : "Profile picture reset.");
    } catch {
      setAvatarNotice("Could not save your avatar. Please try again.");
    } finally {
      setSavingAvatar(false);
    }
  };

  const go = (href: string) => {
    onClose();
    navigate(href);
  };
  const pass = PRICING.find((p) => p.id === access.plan);
  const end = access.current_period_end ? Date.parse(access.current_period_end) : NaN;
  const daysLeft = Number.isFinite(end) ? Math.max(0, Math.ceil((end - Date.now()) / DAY)) : null;
  const ending = access.cancel_at_period_end || !access.active;

  const plan = access.loading ? (
    <Spinner size={20} label="Checking your plan" />
  ) : access.admin ? (
    <>
      <div className="account-plan-head">
        <span className="plan-chip active">Administrator</span>
        <strong>{access.preview_free ? "Seeing the Free view" : "Every company and role is open"}</strong>
      </div>
      <p>Administrators are never billed. Switch views to check exactly what a free member sees.</p>
      <div className="admin-segment" role="group" aria-label="Your view">
        {(
          [
            [false, "Full access"],
            [true, "Free view"],
          ] as const
        ).map(([free, label]) => (
          <button
            key={label}
            aria-pressed={!!access.preview_free === free}
            disabled={previewBusy}
            onClick={async () => {
              if (!!access.preview_free === free) return;
              setPreviewBusy(true);
              await access.setPreview(free);
              setPreviewBusy(false);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <Button variant="outlined" startIcon={<Shield size={16} />} onClick={() => go("/admin")}>
        Admin portal
      </Button>
    </>
  ) : pass ? (
    <>
      <div className="account-plan-head">
        <span className="plan-chip active">{pass.label} pass</span>
        <strong>
          {daysLeft === null
            ? "Every company and role is open"
            : daysLeft === 0
              ? "Last day of your pass"
              : `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`}
        </strong>
      </div>
      {daysLeft !== null && (
        <div
          className="account-plan-meter"
          role="meter"
          aria-label="Time left on your pass"
          aria-valuemin={0}
          aria-valuemax={pass.days}
          aria-valuenow={Math.min(daysLeft, pass.days)}
        >
          <span style={{ width: `${Math.min(100, (daysLeft / pass.days) * 100)}%` }} />
        </div>
      )}
      <p>
        {Number.isFinite(end)
          ? `${ending ? "Ends" : "Renews"} ${longDate(access.current_period_end!)}. ${ending ? "Renew any time to keep every company open." : "Cancel any time in billing."}`
          : "Every company, role and employer link is open."}
      </p>
      <Button variant="outlined" disabled={!!access.busy} onClick={() => void access.manageBilling()}>
        {access.busy === "portal" ? <Spinner size={16} label="Opening billing" /> : "Manage billing"}
      </Button>
    </>
  ) : (
    <>
      <div className="account-plan-head">
        <span className="plan-chip">Free</span>
        <strong>Preview every job</strong>
      </div>
      <p>Apply to selected roles for free. The £{PRICING[0].price} weekly pass opens every employer link and renews until you cancel.</p>
      <Button
        variant={user ? "contained" : "outlined"}
        startIcon={<Sparkles size={16} />}
        onClick={() => {
          onClose();
          access.openPaywall();
        }}
      >
        View passes
      </Button>
    </>
  );

  return (
    <>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={onClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { className: "account-menu", role: "dialog", "aria-label": "Your account" } as object }}
      >
        <header className="account-menu-head">
          <button
            type="button"
            className="account-menu-avatar"
            aria-expanded={picking}
            aria-controls={picking ? "account-avatars" : undefined}
            aria-label={avatar ? `Avatar: ${avatar.label}. Change avatar` : "Choose an avatar"}
            onClick={() => setPicking((v) => !v)}
          >
            {avatar || user?.email ? (
              <AvatarFace avatar={avatar} initial={initial} size={48} />
            ) : (
              <i className="avatar-tile is-initial" style={{ width: 48, height: 48 }}>
                <UserRound size={22} />
              </i>
            )}
          </button>
          <div>
            <strong title={user?.email}>{user ? user.email : "Exploring as a guest"}</strong>
            <span>
              {user
                ? `Member since ${new Date(user.created_at).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}`
                : "Your shortlist stays in this browser"}
            </span>
            <button type="button" className="avatar-edit" aria-controls={picking ? "account-avatars" : undefined}
              aria-expanded={picking} onClick={() => setPicking(v => !v)}>
              {picking ? "Done" : "Change avatar"}
            </button>
          </div>
        </header>
        {picking && (
          <section id="account-avatars" className="account-avatars" aria-label="Choose an avatar">
            <p role="status">{savingAvatar ? "Saving profile picture..." : avatarNotice ||
              (user ? "Your picture follows you across devices." : "Your picture stays in this browser.")}</p>
            <div role="group" aria-label="Profile pictures" aria-busy={savingAvatar}>
              {AVATARS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={avatar?.id === a.id}
                  aria-label={a.label}
                  title={a.label}
                  aria-disabled={savingAvatar}
                  onClick={() => void pick(a.id)}
                >
                  <AvatarFace avatar={a} size={66} />
                </button>
              ))}
            </div>
            {avatar && (
              <button type="button" className="avatar-edit" disabled={savingAvatar} onClick={() => void pick(null)}>
                Reset profile picture
              </button>
            )}
          </section>
        )}
        <section className="account-plan" aria-label="Your plan">
          {plan}
          {access.error && (
            <p className="account-notice is-error" role="alert">
              {access.error}
            </p>
          )}
        </section>
        {user && !!workspace.guestCount && (
          <section className="account-import">
            <p>
              {workspace.guestCount} {workspace.guestCount === 1 ? "role is" : "roles are"} saved in this
              browser. Bring {workspace.guestCount === 1 ? "it" : "them"} into your account.
            </p>
            <Button
              variant="outlined"
              disabled={workspace.importing || !!workspace.pending || workspace.loading}
              onClick={() => void workspace.importGuest?.()}
            >
              {workspace.importing ? "Importing..." : "Import"}
            </Button>
          </section>
        )}
        {!user && (
          <div className="account-auth">
            <Button variant="contained" onClick={() => go("/login?mode=signup")}>
              Create an account
            </Button>
            <Button variant="outlined" onClick={() => go("/login")}>
              Log in
            </Button>
          </div>
        )}
        <nav className="account-menu-list" aria-label="Account">
          <button onClick={() => go("/tracker")}>
            <LayoutList size={18} /> Your tracker
          </button>
          <button
            onClick={() => {
              onClose();
              onShortcuts();
            }}
          >
            <Keyboard size={18} /> Keyboard shortcuts
          </button>
          <button
            onClick={() => {
              onClose();
              onAbout();
            }}
          >
            <CircleHelp size={18} /> About EzJobs
          </button>
          <button onClick={() => go("/privacy")}>
            <Shield size={18} /> Privacy and cookies
          </button>
          {user && (
            <>
              <button
                onClick={() => {
                  onClose();
                  setDataOpen(true);
                }}
              >
                <FileJson size={18} /> Your data
              </button>
              <button
                disabled={signingOut || !!workspace.pending}
                onClick={async () => {
                  setSigningOut(true);
                  setNotice("");
                  try {
                    await auth.signOut();
                    onClose();
                  } catch {
                    setNotice("Could not sign out. Please retry.");
                  } finally {
                    setSigningOut(false);
                  }
                }}
              >
                <DoorOpen size={18} /> {signingOut ? "Signing out..." : "Sign out"}
              </button>
            </>
          )}
        </nav>
        {(notice || (user && !!workspace.pending)) && (
          <p className="account-menu-note" role="status">
            {workspace.pending ? "Saving your changes. Sign out is available once they sync." : notice}
          </p>
        )}
      </Popover>
      {user && <AccountData open={dataOpen} onClose={() => setDataOpen(false)} />}
    </>
  );
}

/** Export and deletion: rare, deliberate actions, kept a step away from the menu. */
function AccountData({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const workspace = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const blocked = busy || !!workspace.pending || workspace.loading;
  if (!user) return null;
  return (
    <Dialog open={open} onClose={onClose} className="account-data-dialog" aria-labelledby="account-data-title">
      <IconButton className="traverse-close" aria-label="Close" onClick={onClose}>
        <X size={18} />
      </IconButton>
      <div className="account-data-body">
        <h2 id="account-data-title">Your data</h2>
        <p>Download your saved roles, application plans and activity as a JSON file.</p>
        <Button
          variant="outlined"
          disabled={blocked}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await downloadAccountData({ id: user.id, email: user.email, created_at: user.created_at });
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
            This permanently deletes your account, saved roles, application plans and activity. Download a copy
            first if you want to keep them.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (confirmation !== "DELETE" || busy) return;
              setBusy(true);
              setError("");
              try {
                await deleteOwnAccount(password);
              } catch (e) {
                setError((e as Error).message);
                setBusy(false);
              }
            }}
          >
            <label>
              Current password
              <input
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
                autoComplete="off"
                spellCheck={false}
                required
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                disabled={busy}
              />
            </label>
            <Button variant="outlined" type="submit" disabled={blocked || confirmation !== "DELETE" || !password}>
              Delete my account
            </Button>
          </form>
        </details>
        {message && (
          <p className="account-notice" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="account-notice is-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
