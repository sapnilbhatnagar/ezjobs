import { Dialog, IconButton } from "@mui/material";
import { Lock, Sparkles, X } from "lucide-react";
import { useEffect } from "react";
import { useAccess } from "../lib/Access";
import { useAuth } from "../lib/Auth";
import { tealVars } from "../lib/marketingTheme";
import { useInteractionSound } from "../lib/useInteractionSound";
import PricingTiles from "./PricingTiles";

export default function Paywall({
  open,
  reason,
  celebrate,
  onClose,
}: {
  open: boolean;
  reason?: string;
  celebrate: boolean;
  onClose: () => void;
}) {
  const access = useAccess();
  const { user } = useAuth();
  const sound = useInteractionSound();
  useEffect(() => {
    if (celebrate) sound.play("priority");
  }, [celebrate]);
  if (celebrate)
    return (
      <Dialog
        open
        onClose={onClose}
        className="paywall-dialog celebrate"
        aria-labelledby="paywall-title"
        style={tealVars as React.CSSProperties}
      >
        <div className="paywall-burst" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <i key={i} style={{ "--i": i } as React.CSSProperties} />
          ))}
        </div>
        <div className="paywall-body">
          <span className="paywall-badge">
            <Sparkles size={20} />
          </span>
          <h2 id="paywall-title">Every company and role is open.</h2>
          <p>
            {access.active
              ? "Thanks for backing EzJobs. The whole map is yours, with every role and employer link."
              : "Your payment is being confirmed. Roles unlock the moment Stripe tells us, usually within seconds."}
          </p>
          <button className="pricing-cta wide" onClick={onClose}>
            Start exploring
          </button>
        </div>
      </Dialog>
    );
  return (
    <Dialog
      open={open}
      onClose={onClose}
      className="paywall-dialog"
      aria-labelledby="paywall-title"
      maxWidth={false}
      style={tealVars as React.CSSProperties}
    >
      <IconButton className="paywall-close" aria-label="Close plans" onClick={onClose}>
        <X size={18} />
      </IconButton>
      <div className="paywall-body">
        <span className="paywall-badge">
          <Lock size={18} />
        </span>
        <h2 id="paywall-title">See every company and every role.</h2>
        <p>
          {reason
            ? `${reason} is waiting behind a pass. `
            : "Free shows 1 in 4 companies and half of their roles. "}
          A pass opens every company, every role and every employer link. Less than a coffee a week, cancel any time.
        </p>
        <PricingTiles compact />
        {access.error && (
          <p className="paywall-error" role="alert">
            {access.error}
          </p>
        )}
        <p className="paywall-fine">
          {user
            ? "Secure checkout by Stripe. Apple Pay, Google Pay and cards. Have a coupon? Add it at checkout."
            : "Create a free account first, then checkout takes under a minute. Have a coupon? Add it at checkout."}
        </p>
      </div>
    </Dialog>
  );
}
