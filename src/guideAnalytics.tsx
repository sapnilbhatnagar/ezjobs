import { initialiseAnalytics } from "./lib/analytics";
import { mountCookieBanner } from "./lib/cookieBanner";
import { mountGuideHeader } from "./guideHeader";
import "./privacy.css";

mountGuideHeader();
initialiseAnalytics();
mountCookieBanner();
