import { Dialog, IconButton } from "@mui/material";
import { Lock, Sparkles, X } from "lucide-react";
import { PRICING } from "../lib/accessRules";
import { useAccess } from "../lib/Access";
import { useAuth } from "../lib/Auth";
import { tealVars } from "../lib/marketingTheme";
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
          <h2 id="paywall-title">{access.active ? "Your pass is active." : "Confirming your payment"}</h2>
          <p>
            {access.active
              ? "You can now read every full description and open each employer’s application page."
              : "We’re confirming your payment. Your roles should open in a few seconds."}
          </p>
          <button className="pricing-cta wide" onClick={onClose}>
            Continue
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
        <h2 id="paywall-title">Unlock all apply links.</h2>
        <p>
          {reason
            ? `Unlock ${reason}. `
            : "Preview every job for free. "}
          The weekly pass opens every full description and employer link for £{PRICING[0].price} a week. It renews until you cancel through your account.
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
            : "Create a free account first. You can enter a coupon at checkout."}
        </p>
      </div>
    </Dialog>
  );
}
