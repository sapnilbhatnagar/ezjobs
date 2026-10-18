# EzJobs project rules

- Product UI and copy must contain no arrows, chevrons, tick/checkmark symbols or em dashes. This includes library-default icons. Use words, selected fills, borders, circles, close, plus or ellipsis controls instead.
- If a company mark is itself an arrow, use its readable initial rather than rendering that mark.
- Keep the glass material hierarchy, system typography and Material UI interaction behavior documented in design.md. Across every route, including map controls, menus, login and tracker, use warm white, charcoal, clear glass and NomadTable-inspired pink coral (#fa526f decorative, #c23855 accessible actions). No blue product controls or pastel blue/violet/green feature cards. The user explicitly rejected generic blue and the pastel blue/violet/green feature cards. Do not reintroduce them or a uniformly blush interface.
- Preserve keyboard navigation, clear focus, readable contrast and reduced-transparency/motion support when changing the interface.
- Keep plan.md, design.md and progress.md current. Push completed work to the requested GitHub repository and verify its connected Vercel deployment.
- Backend work remains behind the user's explicit UI approval. The current request authorizes further frontend and UX work.
- The mobile companion scope is search, filtering, saving and prioritising jobs. Deeper company research and application management belong on the web. Native iOS/Android builds and account sync are future phases; the responsive prototype must not claim they exist.

- Marketing motion must be useful and controllable: company drift and rotating role popouts require a visible pause control, reduced-motion support and offscreen pausing. Keep geographically positioned product pins accurate rather than decoratively drifting.
- London launches first. A Top pick creates one application record; changing priority or removing a save does not delete application work. Employer visits never imply submission.

- The map and tracker share warm workspace palette tokens in `workspacePalettes.ts` through `useWorkspaceAppearance`. Coral is the default; Papaya and Mulberry are authorised colour experiments. Keep brand identity colours intact and retain the no-blue rule.
- Company selection opens roles first in `CompanyPanel`, with the full company's catalogue roles and a separate About tab. Whole-card JD targets must keep Save and Top pick independently operable. A priority change must preserve application records and keyboard focus when filtered results disappear.
- Interface pop sounds are quiet, finite and gesture-triggered only. Retain the visible persistent mute control. Spatial effects respect reduced motion, and navigation/reading materials respect reduced transparency.
- Product fixed typography was increased by 1px and the Material UI base scale is 15. Preserve readable text and the visible first priority action in the phone shortlist.
