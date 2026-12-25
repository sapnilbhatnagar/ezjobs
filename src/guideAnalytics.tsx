import { initialiseAnalytics } from "./lib/analytics";
import { mountCookieBanner } from "./lib/cookieBanner";
import { mountGuideHeader } from "./guideHeader";
import "./privacy.css";

mountGuideHeader();
// A shared FAQ link should reveal the answer as well as its heading.
const revealAnswer = () => {
  const target = document.getElementById(location.hash.slice(1));
  if (target instanceof HTMLDetailsElement) target.open = true;
};
revealAnswer();
window.addEventListener("hashchange", revealAnswer);
initialiseAnalytics();
mountCookieBanner();
