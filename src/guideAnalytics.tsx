import { createRoot } from "react-dom/client";
import CookieConsent from "./components/CookieConsent";
import { initialiseAnalytics } from "./lib/analytics";

// Static guides share the same consent and SDK as the React application.
initialiseAnalytics();
const banner = document.createElement("div");
document.body.append(banner);
createRoot(banner).render(<CookieConsent />);
