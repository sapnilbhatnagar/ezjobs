# About walkthroughs

Three 12-second silent videos show Job Maps, Job List and Job Tracker. The real public screens were captured on 20 December 2026. The plans in Tracker are examples in a temporary guest workspace. The application in the video is a free role. No private data or paid description was used. The player has a text alternative for each clip and requests video only on Play.

## Rebuild

Use a production build in an isolated guest session with analytics disabled and read-only snapshots of public responses. Record 1920 by 1080 PNGs at 1x. The shot coordinates in `build.mjs` are in source pixels. Check and adjust them when the UI, language or listing order changes.

| File | View |
| --- | --- |
| world.png | Job Maps at the worldwide view, showing Bengaluru |
| blr.png | Bengaluru city and the first employer counts, street detail loaded |
| list.png | Job List with the chosen free role in the second row |
| job-full.png | That role open, full dialog visible |
| chosen-full.png | That role with Top pick active |
| tracker.png | Guest List with the same role |
| board.png | Guest Board with the same role |

Put the seven PNGs and the official GSAP 3.14.2 distribution file named `gsap.min.js` in the local input directory. The December captures and editable projects are in ignored `test-results/latency/tours` and `test-results/latency/reels`. Keep captures and editor caches out of Git.

```sh
node videos/about/build.mjs test-results/latency/tours test-results/latency/reels
clip=map
project="test-results/latency/reels/$clip"
npx hyperframes check "$project" --json
npx hyperframes snapshot "$project" --at 1.96,5.96,9.96
npx hyperframes preview "$project"
npx hyperframes render "$project" --fps 30 --quality high --output "test-results/$clip.mp4"
ffmpeg -i "test-results/$clip.mp4" -an -vf 'scale=1600:900:flags=lanczos,format=yuv420p' -c:v libx264 -preset slow -crf 19 -movflags +faststart "public/media/about/$clip.mp4"
```

Repeat for `list` and `tracker`. Use the map, list and board captures for the landscape WebP posters. Keep map credits in the film. Confirm the captions, ring positions, dates, copy and schema against the final cuts. Run the performance and SEO checks and test playback in Safari.
