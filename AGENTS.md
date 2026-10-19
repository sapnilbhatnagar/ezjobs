# EzJobs project rules

- Primary product domain: https://www.ezjobs.company. The user purchased it and confirmed it is added to Vercel on 19 October 2026. Use it for future public links and production configuration. The user deleted ezjobs-woad.vercel.app from Vercel on 19 October 2026. Never recommend it as a fallback or use it in current configuration; historical evidence and immutable migrations may retain it.

- Product UI and copy must contain no arrows, chevrons, tick/checkmark symbols or em dashes. This includes library-default icons. Use words, selected fills, borders, circles, close, plus or ellipsis controls instead.
- If a company mark is itself an arrow, use its readable initial rather than rendering that mark.
- Keep the glass material hierarchy, system body typography, Google Sans Flex display/control labels and Material UI interaction behavior documented in design.md. Across every route, including map controls, menus, login and tracker, use warm white, charcoal, clear glass and Iris primary actions (#62458b), lilac functional selections and charcoal text. No blue product controls or pastel blue/violet/green feature cards. The user explicitly rejected generic blue and the pastel blue/violet/green feature cards. Do not reintroduce them or a uniformly blush interface.
- Preserve keyboard navigation, clear focus, readable contrast and reduced-transparency/motion support when changing the interface.
- Keep plan.md, design.md, progress.md and handover.md current. Push completed work to the requested GitHub repository and verify its connected Vercel deployment.
- The user explicitly approved product development on 18 October 2026. That approval supersedes the earlier backend gate. Deliver the currently requested prototype revision for review and maintain the approved production roadmap in handover.md; do not request the same authorization again.
- The mobile companion scope is search, filtering, saving and prioritising jobs. Deeper company research and application management belong on the web. Native iOS/Android builds are a future phase. Account sync is now implemented for signed-in users; guest state remains local. Do not claim native apps exist.

- Marketing motion must be useful and controllable: company drift and rotating role popouts require a visible pause control, reduced-motion support and offscreen pausing. Keep geographically positioned product pins accurate rather than decoratively drifting.
- London launches first. A Top pick creates one application record; changing priority or removing a save does not delete application work. Employer visits never imply submission.

- The map and tracker share warm workspace palette tokens in `workspacePalettes.ts` through `useWorkspaceAppearance`. Iris is the default, based on the supplied Material recording; Graphite, Forest, Olive, Sand and Orchid are user-selectable alternatives. The shared preview panel is available on map and tracker; persist the browser preference and keep reading surfaces white. Legacy Coral/Papaya/Mulberry preferences migrate to Iris. Keep brand identity colours intact and retain the no-blue rule.
- Company selection opens roles first in `CompanyPanel`, with the full company's catalogue roles and a separate About tab. Whole-card JD targets must keep Save and Top pick independently operable. A priority change must preserve application records and keyboard focus when filtered results disappear.
- Interface pop sounds are audible and punchy (user request 19 October 2026), finite and gesture-triggered only. Retain the visible persistent mute control. Spatial effects respect reduced motion, and navigation/reading materials respect reduced transparency.
- Product fixed typography was increased by 1px and the Material UI base scale is 15. Preserve readable text and the visible first priority action in the phone shortlist.

- Latest surface direction supersedes earlier blush materials: canvas and reading surfaces must be white or warm white. Tile outlines and selection borders are neutral, never red. Keep accent colour primarily in controls, icons and small status details.
- Expressive animation is encouraged and explicitly requested. Use Apple-style tactile press/release and Material 3 spring/group/toolbar motion. Do not impose a blanket restriction on animation. Keep reduced-motion/transparency support, interruptible controls and bounded rendering cost.
- Scalability is an engineering requirement: measure bundle/interaction costs, bound catalogue rendering and network queries, preserve service boundaries and maintain the production/load-test plan. A million-user target is not a verified capacity claim.

- Latest user colour correction: no red buttons and no red product text, including headings, links, labels, previews, portals and alternate palettes. Use Iris deep-violet primary actions, pearl/lilac glass secondary controls and neutral readable text. This supersedes all earlier coral action/text guidance. Company logos keep their identity colours. Preserve the glossy press/spring feedback.

- The user’s 18 October Material 3 screen recording supersedes the intermediate graphite-only trial. Use its lilac/deep-violet functional theme with charcoal text and expressive rounded controls, while retaining white canvas/reading cards and neutral tile outlines. The earlier ban on generic pastel feature cards must not be misread as prohibiting this explicitly requested lilac control theme. Favicon and EzJobs mark match the Iris theme.

- Latest scale target is 100,000 users by the end of next year, superseding earlier million-user estimates. User explicitly approved the real product build after the Iris review. London first; expand through configurable countries/cities. Keep a durable authenticated backend and measured capacity gates in scope.
- The tracker has no marketing headline/intro block. Stage overview and working tracker start directly below navigation, with an accessible sr-only h1.
- Add richer finite click/action sounds and clear visible hover states. Preserve existing sound preferences and a visible persistent mute; sound must never be needed to understand an action.

- Latest geographic plotting direction: city-only employers receive stable approximate city-wide display positions, inspired by NextMove. Keep city precision and original area/address metadata; preserve source-located coordinates. Explicit area search must set located_only so display layout cannot imply exact proximity. Pin placement must be stable across filters and shared by catalogue clients. London layout must never be reused for other cities.

- Company marks show the real logo through `/api/logo` (site icon, or the job board's own logo for board-hosted employers); the initial is only a fallback. Crowded map places are count circles that expand in place to show their companies and roles.
