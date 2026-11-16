# EzJobs marketing reels

Five vertical clips (1080 x 1920, 30 fps, 14 to 18 s) for Instagram Reels, TikTok, YouTube Shorts,
LinkedIn and X. Rendered files sit beside the launch film: `videos/launch/renders/ezjobs-reel-*.mp4`.

| File | Says | Length |
| --- | --- | --- |
| `ezjobs-reel-1-map.mp4` | Stop scrolling job boards: see who is hiring on a map | 17.7 s |
| `ezjobs-reel-2-swipe.mp4` | Swipe right to apply, left for later, all in one tracker | 14.3 s |
| `ezjobs-reel-3-visa.mp4` | Licensed visa sponsors hiring now, from the Home Office register | 16.0 s |
| `ezjobs-reel-4-fresh.mp4` | Only roles from the last 21 days, newest first | 14.3 s |
| `ezjobs-reel-5-plans.mp4` | Free shows 1 in 4 companies; a pass opens all from £3.99 a week | 14.3 s |

## What is on screen

The real phone companion, captured as a guest on the Free plan on 16 November 2026
(`tools/capture.mjs`): stills at three device pixels per CSS pixel, and drags recorded one frame
per pointer position, so the pulled-up list and both swipes are the product's own motion. The
globe-to-London flight in reel 1 is the launch film's recording. Nothing is redrawn.

Numbers are the product's at capture time: 1,643 roles at 328 companies; 618 roles at 116 licensed
sponsors with the visa filter on (London, last 21 days); prices Weekly £3.99, Monthly £11.99,
Quarterly £27.99. Capture again before reusing a reel much later, and after any price change.
The visa reel keeps the sentence "A licence does not mean every role is sponsored." Do not cut it.

## Layout rules

Words sit where every platform keeps clear (x 120 to 888, y 288 to 1248 on 1080 x 1920; the
checker's TikTok, Reels and Shorts bands). The end card's lockup sits above y 840. Product may run
to the bottom edge, where apps draw their captions. No italics, no arrows, ticks or em dashes.

## Rebuild

From the repository root, with the dev server on 5199 and an empty `MAPBOX_TOKEN`:

1. `node videos/reels/tools/capture.mjs` (captures; needs the launch project's assets for sound)
2. `cd videos/reels && sh tools/prepare.sh` (stills, drag clips, music cuts)
3. `node videos/reels/tools/build.mjs` from the root (writes `reels/<name>.html`; edit copy and timing there)
4. In `videos/reels`: `cp reels/map.html index.html`, `hyperframes check`, then
   `PRODUCER_ENABLE_CHUNKED_ENCODE=true hyperframes render --output ../launch/renders/ezjobs-reel-1-map.mp4`

Cuts sit on the bars of the launch music (139 BPM, 1.724 s) and the mark lands on its final hit.
Sound was measured, not listened to. Music: Move Heaven and Earth (Soara), Epidemic Sound; effects:
HyperFrames bundled library (Pixabay licence). `assets/` and `index.html` stay out of git.
