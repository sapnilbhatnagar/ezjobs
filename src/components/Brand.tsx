import { AppLink } from "../lib/navigation";
export default function Brand() {
  return (
    <AppLink href="/" className="site-brand" aria-label="EzJobs home">
      <img src="/ezjobs-mark.svg?v=lagoon-e" alt="" />
      <span>
        ezjobs<span>.</span>
      </span>
    </AppLink>
  );
}
