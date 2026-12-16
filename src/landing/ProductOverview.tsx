import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { useInView } from "../components/LandingArt";

/* Product overview (17 November 2026, founder request): the five walkthroughs made for social
   feeds, playable on the page. Each is the real product, recorded from the running app
   (videos/reels). Nothing loads or plays until the visitor asks; one plays at a time, with the
   browser's own controls, and it stops when the section leaves the screen. */
const VERSION = "2026-11-17";
const WALKS = [
  {
    file: "01-tracker",
    title: "Track every application",
    text: "Stages, follow-ups and notes in one tracker.",
    length: "0:36",
    label: "Walkthrough of the tracker: roles in a list, the stage overview, moving a role to Applied, setting a follow-up and dragging a card across the board",
  },
  {
    file: "02-swipe",
    title: "Shortlist with a swipe",
    text: "Right for your tracker, left for later.",
    length: "0:32",
    label: "Walkthrough on a phone: a role card, a swipe right into the tracker, a swipe left for later and the saved shortlist",
  },
  {
    file: "03-fresh",
    title: "Only fresh roles",
    text: "Nothing older than 21 days, newest first.",
    length: "0:37",
    label: "Walkthrough on a phone: the live count, newest companies first, and the Posted within filter set to 24 hours",
  },
  {
    file: "04-map",
    title: "Roles near you, on a map",
    text: "Traverse walks you from company to company.",
    length: "0:43",
    label: "Walkthrough of the map: the globe flying down to London, company pins, and Traverse visiting companies near Shoreditch",
  },
  {
    file: "05-visa",
    title: "Licensed visa sponsors",
    text: "Badged from the Home Office register.",
    length: "0:39",
    label: "Walkthrough on a phone: the Licensed visa sponsors only filter, Visa sponsor badges and one company's licence from the Home Office register",
  },
];
const media = (file: string, ext: "mp4" | "jpg") => `/media/overview/${file}.${ext}?v=${VERSION}`;

export default function ProductOverview({ muted }: { muted: boolean }) {
  const [active, setActive] = useState(0);
  const [started, setStarted] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const [section, inView] = useInView<HTMLElement>("0px");
  const walk = WALKS[active]!;

  useEffect(() => {
    if (!inView) video.current?.pause();
  }, [inView]);

  // The source is set and played inside the click itself, so browsers allow it with sound.
  function play(index: number) {
    const v = video.current;
    setActive(index);
    setStarted(true);
    if (!v) return;
    v.poster = media(WALKS[index]!.file, "jpg");
    v.src = media(WALKS[index]!.file, "mp4");
    v.muted = muted;
    void v.play().catch(() => undefined);
  }

  return (
    <section ref={section} className="dlx-overview" id="overview" aria-labelledby="overview-title">
      <div className="dlx-head">
        <span className="dl-label dl-ink2">Product overview</span>
        <h2 id="overview-title" className="dlx-rv">
          See it for yourself.
        </h2>
        <p className="dlx-overview-sub dlx-rv">Five short walkthroughs, recorded from the live product.</p>
      </div>
      <div className="dlx-overview-body dlx-rv">
        <ol className="dlx-walks">
          {WALKS.map((w, i) => (
            <li key={w.file}>
              <button type="button" aria-pressed={started && active === i} data-current={active === i || undefined} onClick={() => play(i)}>
                <span className="dl-label">{String(i + 1).padStart(2, "0")}</span>
                <span className="dlx-walk-copy">
                  <strong>{w.title}</strong>
                  <span>{w.text}</span>
                </span>
                <em>{w.length}</em>
              </button>
            </li>
          ))}
        </ol>
        <div className="dlx-player">
          <video ref={video} poster={media(walk.file, "jpg")} controls={started} playsInline preload="none" aria-label={walk.label} />
          {!started && (
            <button type="button" className="dlx-player-start" aria-label={`Play: ${walk.title}`} onClick={() => play(active)}>
              <Play size={24} fill="currentColor" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <p className="dlx-overview-note">Recorded with a pass. Free includes all previews and selected application links.</p>
    </section>
  );
}
