# Landing restoration, 26 October 2026

The user rejected the split editorial landing layout, walking-professional logo and changed videos. Those visual directions are superseded.

## Current result

- `src/pages/Landing.tsx` restores the centred, rotating-company headline, original search, listing badges, full-width film beneath the copy, original walkthrough layout, pricing, testimonials and FAQ from `2d15072`. Only the current palette scope and visible phone mute are retained.
- The original mascot is restored from `logo-options/7-mascot-violet.svg`, including favicon, app/touch icons and mark references; only the tile follows the requested cyan. Cache key: `mascot-cyan-1`.
- Hero MP4/WebM, poster, four walkthrough MP4s/JPGs and film source/assets are restored byte-for-byte from `2d15072`. Fresh media query keys invalidate the rejected versions.
- Shared film, walkthrough and pricing components are restored to their prior implementation, apart from media cache keys.
- The latest cyan theme request supersedes Pink throughout the app and guides. Guides read the same palette during their static build. No account/backend behavior or pricing amounts changed.

The earlier free references (Radix, Open Props and Material motion) were consulted for the now-rejected layout; the restored landing does not depend on those libraries. Do not use that proposal as the current design specification.
