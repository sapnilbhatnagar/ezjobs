import { useState } from "react";
import { ThemeProvider, useTheme } from "@mui/material";
import { Lock, MapPin, Shield, Sparkles } from "lucide-react";
import Brand from "../components/Brand";
import PricingTiles from "../components/PricingTiles";
import ProductControls from "../components/ProductControls";
import { useAccess } from "../lib/Access";
import { useWorkspaceAppearance } from "../lib/useWorkspaceAppearance";
import { tealTheme, tealVars } from "../lib/marketingTheme";
import "../pricing-page.css";
import "../surfaces.css";

export default function Pricing() {
  const parent = useTheme();
  const [theme] = useState(() => tealTheme(parent));
  const access = useAccess();
  const appearance = useWorkspaceAppearance();
  const cancelled =
    new URLSearchParams(location.search).get("checkout") === "cancelled";
  return (
    <ThemeProvider theme={theme}>
      <div className="lp pricing-page" data-palette="cyan" style={tealVars}>
        <header className="pricing-header" style={appearance.style}>
          <div className="product-brand">
            <Brand />
          </div>
          <ProductControls
            current="pricing"
            palette={appearance.paletteId}
            onPalette={appearance.choosePalette}
          />
        </header>
        <main className="pricing-main">
          <section className="lp-pricing" aria-labelledby="pricing-title">
            <div className="lp-section-head">
              <span className="lp-eyebrow">Pricing</span>
              <h1 id="pricing-title">Choose your job search pass</h1>
              <p>
                Preview every job and apply to thousands of roles for free.
                A pass opens every employer link. Read each full description here or on the employer’s page.
                Use the application link to submit on the employer’s site. Weekly, monthly and quarterly passes renew until you cancel through Manage billing in your account.
              </p>
            </div>
            {cancelled && (
              <p className="pricing-banner" role="status">
                Checkout was cancelled. Nothing was charged.
              </p>
            )}
            {access.active && (
              <p className="pricing-banner positive" role="status">
                {access.admin && !access.plan
                  ? "You have administrator access to every role."
                  : "Your pass is active. Every company and role is open."}
              </p>
            )}
            <PricingTiles showFree />
            {access.error && (
              <p className="paywall-error" role="alert">
                {access.error}
              </p>
            )}
            <ul className="pricing-points">
              <li>
                <MapPin size={18} /> Explore hiring locations on the map
              </li>
              <li>
                <Sparkles size={18} /> Map tour, tracker and sync included
              </li>
              <li>
                <Shield size={18} /> Secure checkout by Stripe, coupons welcome
              </li>
              <li>
                <Lock size={18} /> Cancel any time from your account
              </li>
            </ul>
          </section>
        </main>
      </div>
    </ThemeProvider>
  );
}
