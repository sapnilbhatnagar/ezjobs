import { AppLink } from "../lib/navigation";
export default function Brand() {
  return (
    <AppLink href="/" className="site-brand" aria-label="EzJobs home">
      <img src="/favicon-coral.svg" alt="" />
      <span>
        ezjobs<span>.</span>
      </span>
    </AppLink>
  );
}
