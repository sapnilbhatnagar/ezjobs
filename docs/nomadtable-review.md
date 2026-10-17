# NomadTable reference review

Reviewed 2026-10-17 through web search, Safari computer use, public website styles and three official Google Play screenshots. Sources: [website](https://nomadtable.app/), [Google Play](https://play.google.com/store/apps/details?id=jayraavi.SoloMatch), [App Store](https://apps.apple.com/us/app/nomadtable-travel-friends/id6736921913).

## Observed

- The website uses coral `#fa526f`, pale blush `#fff0f3`, warm cream `#fffbf7` and dark ink `#2d2d3a`. Rounded white cards and pill controls carry the colour rather than tinting every content surface.
- The public phone screenshots show a map as the primary canvas, colourful identity markers, a horizontal category strip, a list/map control and an elevated sheet for nearby people. These are store screenshots, not a live inspection of the native app.
- Clicking the website's activity card opens a compact rounded popout over a blurred, dimmed backdrop. Public CSS specifies a scale from 0.9 plus a 20px lift, a 300ms spring-like cubic curve and a 250ms backdrop fade. The opening and expanded state were observed in Safari.
- The website's introductory content uses staggered scale/lift entrances. These are website observations; native animation timing has not been verified.

## Application to EzJobs

- Use a deeper coral for accessible action text and buttons, with blush highlights and warm glass. Keep the underlying map and company identity colours clear.
- Use a brief spring for an opened inspector or role card, a small pin lift on selection and one-shot save feedback. Keep map panning immediate. Disable spatial motion under reduced-motion preferences.
- Keep search and filters available over the map, and make Map, Jobs and Shortlist accessible from the phone's thumb area.
- Add Top pick, Interested and Later priorities. The labels explain the state without forbidden ticks or arrows.
- The phone companion discovers, filters, saves and prioritises jobs. The web experience supports deeper company research and will own application management in the subsequent development phase.
- This frontend prototype can transfer a snapshot through a URL fragment containing catalogue role IDs and priority values. Import requires an explicit product action and merges with existing saves. It is not account sync. Real iOS/Android builds, authentication, durable cross-device sync, applications and follow-up management are pending the later phase.

No NomadTable branding, photos, user profiles, source code or community data is included in EzJobs. The original Apple material hierarchy, Material UI controls and explicit symbol rules remain in force.
