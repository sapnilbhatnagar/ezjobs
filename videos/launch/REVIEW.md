# REVIEW: EzJobs launch film

## What was built

Storyline A, "Walk the map" (STORYLINES.md): the real product, recorded from the running app with a
disposable administrator account (removed afterwards), cut on the 116 BPM grid of the music, with
the EzJobs guide character (the mark's white tile and searching eyes, given legs) causing each step.
42 s, 1920 x 1080, 30 fps. Not built: B "40 tabs" (would need invented screens of other job sites)
and C "One role's journey" (clearest thread, but hides the map).

## Shots (film seconds)

0 globe and hook; 3.8 dive to London; 8.3 the city arrives; 9.5 the guide walks in, opens a group
(12.5) and taps Wise (14.57, the lift); 14.6 the camera comes down to Wise and its roles fan out;
20.73 the guide bumps Top pick from below; 23.2 it taps Tracker; 27.15 it carries the card from
Prioritised to Applied on its head; 28.45 the card grows into the early users' world (four real,
consented quotes, shortened with an ellipsis); 34.8 whip to the city menu, Manchester; 38.0 the
guide lands as the face of the mark on the music's final hit; 39.5 call to action, held to 42.

## Measured and looked at

- `hyperframes check`: lint, runtime, layout, motion, contrast and craft all pass with no findings.
- Frames at every beat were looked at (two passes). Fixed after the first: a blank stretch in the
  dive (tiles were still loading; the capture now warms the tile cache first), the guide standing on
  the tracker title and on the next role card, the hook touching the globe, small type for phones.
- The roles, counts, companies and cities on screen are the live product at recording time
  (11 November 2026): 1,674 roles at 336 London companies, Manchester 106 roles at 26 companies.
- Not heard: the music was measured (sections, peak at 38.0) but nobody listened to the mix.
  There are no sound effects: the Epidemic Sound account cannot download effects (permission refused).

## Weakest shot and what I would change

- 9.4 to 9.5: the live counter in the results header changes by one (1,673 to 1,674) at the cut
  between the separately recorded dive and the rest. Too small to read at speed; re-record all scenes
  in one run to remove it.
- 14.6 to 18.7: the camera flight to Wise is the recording's own camera at normal speed; a slightly
  faster cut would tighten the middle.
- The film is 16:9 only. A square or vertical cut for feeds would need the product re-framed.

## Rebuild

From the repository root, with the dev server on 5199 (MAPBOX_TOKEN empty):
`node --env-file=.env.local videos/launch/tools/capture.mjs` (records), `node videos/launch/tools/encode.mjs`
(cuts), `node videos/launch/tools/place.mjs` (positions), then in videos/launch
`PRODUCER_ENABLE_CHUNKED_ENCODE=true npx hyperframes@0.8.189 render --output renders/ezjobs-launch.mp4`.

## Second cut, 16 November 2026 (35 s, `renders/ezjobs-launch-v2.mp4`)

- Asked for: faster (1.2x), richer motion graphics and editing, no italics, the real product on screen.
- Done: the film plays 1.2x faster end to end (clips re-cut from the same recording, music at 1.2x tempo,
  scenes at `timeScale(1.2)`); the dive's empty stretch now carries the live count; every tap opens a ring
  on the real control; the licence card on the company sheet gets a spotlight; sound on every visible action.
- Measured and looked at: `hyperframes check` passes with no findings (after one fix: the spotlight line
  was on screen 1.0 s, now 1.4 s with three words). 28 frames across the render were looked at; one fault
  found and fixed before rendering (tap rings showing before their moment). Mix -14.4 LUFS, -1.9 dBTP.
- Not heard: the mix and the 1.2x music were measured, not listened to. Listen once before publishing;
  if the faster music sounds strained, the fix is a fresh edit of the track at the new length.
- Weakest shot: the spotlight (17.6 to 19.0) is brief because the Top pick has to land first. The dive's
  count is the product's header at recording time; re-record if the film is reused much later.
- Sound effects: HyperFrames bundled library (Pixabay licence, no attribution required).
