# EzJobs marketing reels

Five vertical walkthroughs (1080 x 1920, 30 fps, 32 to 43 s) for Instagram Reels, TikTok,
YouTube Shorts, LinkedIn and X. Each one is a hook, the answer, a walk through one capability of
the real product, and the same end card. Pops and clicks only: no music (add it when posting).
Rendered files sit in `videos/launch/renders/` as `01-tracker.mp4` to `05-visa.mp4`.

| Reel | Hook | Answer | Walkthrough |
| --- | --- | --- | --- |
| 01 Tracker (web) | Losing track of your job applications? | EzJobs keeps every one in a tracker. | Roles you pick land here; stages at a glance; move one to Applied; plan next step, follow-up and notes; drag across the board |
| 02 Swipe (phone) | Too many roles. No shortlist? | On EzJobs, just swipe. | What a card shows; swipe right into the tracker; swipe left for later; the shortlist in priority order; manage it in the tracker |
| 03 Fresh roles (phone) | Applying to jobs that are already filled? | EzJobs only shows fresh roles. | Live and checked through the day; newest first; Filters; the last 24 hours; nothing over 21 days |
| 04 Map (web) | Want a role close to home? | EzJobs puts every role on a map. | Globe to city; every pin a company hiring; Traverse from a neighbourhood and a range; company to company; each stop's newest roles |
| 05 Visa (phone) | Need a UK employer who can sponsor your visa? | EzJobs shows licensed sponsors. | Licensed visa sponsors only; the filtered map; Visa sponsor badges; the licence from the Home Office register; a licence means they can sponsor, check each advert |

End card on all five: "Try it now on ezjobs.company", "From £3.99 a week", "Land your next role faster."
£3.99 is the weekly pass, so the card says "a week". The visa reel states what the register
shows (the licence, its rating and route) and never a likelihood of sponsorship: the product has
no such figure.

## How they are made

1. `tools/record.mjs` drives the running app through each scenario and records it with the
   product's clock slowed eight times (`tools/warp.mjs`), stamping every screenshot with that
   clock. Taps, sheets, swipes and map flights are the product's own motion at full device
   resolution (phone 390 x 844 at 3x, web 1240 x 800 at 2x). Nothing is redrawn. The scenario
   also writes the reel's timeline: captions, where the camera looks, where the finger lands.
2. `tools/assemble.mjs` turns each take into a 30 fps clip in `assets/takes/`.
3. `tools/build.mjs` writes `reels/<nn>-<name>.html`: the whole device on screen for the hook,
   then a close-up of each step and back out. Words stay where TikTok, Reels and Shorts keep
   clear (x 120 to 888, y 288 to 1248); the end card's lockup sits above y 840.

Edit hooks, captions and steps in `tools/record.mjs`. A caption or close-up can also be changed in
`assets/takes/<name>.json` without recording again; then run `build.mjs`.

## Recording with everything open

The reels sell the pass, so they show the product with every company open. That needs two
temporary, local-only edits which must never be committed (17 November 2026: applied, used, reverted):

- `api/catalogue.ts`: `const full = process.env.EZJOBS_FILM_FULL === "1" || (wantsFull && ...)`
- `src/lib/Access.tsx`: `const full = state.active || !backendConfigured || (import.meta.env.DEV && localStorage.getItem("ezjobs.film-full") === "1")`

Then, from the repository root:

```
EZJOBS_FILM_FULL=1 MAPBOX_TOKEN= npx vite --host 127.0.0.1 --port 5199 --strictPort
node videos/reels/tools/record.mjs            # or one name: tracker swipe fresh map visa
git checkout api/catalogue.ts src/lib/Access.tsx
node videos/reels/tools/assemble.mjs
node videos/reels/tools/build.mjs
cd videos/reels && cp reels/01-tracker.html index.html && hyperframes check
PRODUCER_ENABLE_CHUNKED_ENCODE=true hyperframes render --output ../launch/renders/01-tracker.mp4
```

`assets/` needs `sfx/` (pop, pop-b, pop-c, click from the HyperFrames bundled library),
`google-sans-flex-latin.woff2` and `ezjobs-mark.svg` (copy them from `videos/launch/assets`).
Saves and applications made while recording stay in a throwaway browser; nothing is written to
any account. Numbers on screen are the product's on the recording day; record again before
reusing a reel much later or after a price change. `tools/capture.mjs` (16 November) still makes
the stills behind the landing page's phone clip.

`assets/`, `takes/` and `index.html` stay out of git.
