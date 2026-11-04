import { AppLink } from "../lib/navigation";
export default function Brand() {
  return (
    <AppLink href="/" className="site-brand" aria-label="EzJobs home">
      <img src="/ezjobs-mark-animated.svg?v=eyes-1" alt="" />
      <span>
        ezjobs<span>.</span>
      </span>
    </AppLink>
  );
}
