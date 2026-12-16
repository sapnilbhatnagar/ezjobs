import { AppLink } from "../lib/navigation";
export default function Brand() {
  return (
    <AppLink href="/" className="site-brand" aria-label="EzJobs home">
      <img src="/ezjobs-mark.svg?v=signal-e-1" alt="" />
      <span>EzJobs</span>
    </AppLink>
  );
}
