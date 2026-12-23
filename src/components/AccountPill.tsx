// The account pill at the top right of the Job List and the Tracker (7 December 2026), matching the
// map's: the chosen avatar (or the initial on the workspace colour) and the plan, opening the
// account menu.
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { UserRound } from "lucide-react";
import { useAccess } from "../lib/Access";
import { useAuth } from "../lib/Auth";
import { AvatarFace, useAvatar } from "../lib/avatars";

const AccountMenu = lazy(() => import("./AccountMenu"));

export default function AccountPill({
  onShortcuts,
}: {
  /** The map opens its own shortcuts sheet. */
  onShortcuts?: () => void;
}) {
  const auth = useAuth();
  const access = useAccess();
  const { avatar } = useAvatar();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const pill = useRef<HTMLButtonElement>(null);
  // The guide pages have no menu of their own for members, so they open this one.
  useEffect(() => {
    if (location.hash !== "#account") return;
    history.replaceState(history.state, "", location.pathname + location.search);
    setAnchor(pill.current);
  }, []);
  useEffect(() => {
    if (anchor) setLoaded(true);
  }, [anchor]);
  const plan = access.active ? (access.plan ? "Pass" : "Admin") : "Free";
  return (
    <>
      <button
        ref={pill}
        type="button"
        className="account-pill"
        onClick={(e) => setAnchor(e.currentTarget)}
        onPointerEnter={() => void import("./AccountMenu")}
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        aria-label={`${auth.user ? `Signed in as ${auth.user.email}. ` : "Not signed in. "}Open your account. ${avatar ? `${avatar.label} avatar. ` : ""}${plan === "Free" ? "Free plan" : plan === "Pass" ? `${access.plan} pass` : "Full access"}`}
      >
        {avatar || auth.user?.email ? (
          <AvatarFace avatar={avatar} initial={auth.user?.email?.[0]?.toUpperCase()} size={32} />
        ) : (
          <i className="avatar-tile is-initial" style={{ width: 32, height: 32 }} aria-hidden="true">
            <UserRound size={18} />
          </i>
        )}
        <span>{plan}</span>
      </button>
      {loaded && (
        <Suspense fallback={null}>
          <AccountMenu
            anchor={anchor}
            onClose={() => setAnchor(null)}
            onShortcuts={onShortcuts}
          />
        </Suspense>
      )}
    </>
  );
}
