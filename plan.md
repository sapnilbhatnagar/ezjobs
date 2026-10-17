# EzJobs prototype plan

1. Inspect NextDoor.Company's public experience and NextMove's geo module. Record observed patterns and reuse boundaries.
2. Build a standalone frontend using React, TypeScript and Material UI. Reuse NextMove's pure geographic projection, tile configuration and screen-space clustering. Keep backend modules and credentials out of this project.
3. Create a map-first workspace: company pins, linked results, location and role search, filters, job details and local saved jobs. Start with a curated, explicitly fictional hiring dataset.
4. Apply Apple's clarity and hierarchy principles and Material's controls, focus states, dialogs and spacing. Verify desktop and small-screen behavior in a browser.
5. Run type, build and geographic checks; exercise the complete discovery flow. Push the prototype to the requested GitHub repository and verify its Vercel deployment.
6. Present the working prototype for UI review. Wait for the user's go-ahead before backend development.

## Review boundary

The deliverable at this stage is an interactive UI prototype. Live job ingestion, accounts, server persistence and application submission require approval after this review.

## Execution status

The initial prototype completed steps 1–5. The UI rework below supersedes its visual direction. Step 6 remains the review gate: the interactive prototype is available at https://ezjobs-woad.vercel.app. Backend development awaits the user's approval.

## UI rework requested by the user

The user rejected the first visual direction as generic and asked for a premium glass treatment grounded in Apple, Material UI and NextDoor.Company.

1. Replace the page-style shell with a full-screen map and floating navigation, search and filter controls.
2. Replace the opaque sage sidebar and serif hero with a compact glass results panel, clear system typography and stronger company identities.
3. Define actual translucent materials: backdrop blur, saturation, layered highlights, subtle borders and distinct elevation. Apply these consistently to panels, MUI menus, dialogs and map controls.
4. Preserve all working discovery and saved-job flows. Make company details a coherent glass inspector with clear job actions.
5. Inspect the redesigned screens at desktop, laptop and phone widths, verify interactions and accessibility, then push and deploy for another UI review.

Backend development remains out of scope until the revised prototype is approved.

## Discovery UX refinement

1. Enforce the user's explicit symbol rules across copy, controls, map affordances and library defaults.
2. Add a direct jobs view alongside companies. Make the saved collection show individual roles and help users find saves in another city.
3. Make active filters and map-area scope visible and removable. Keep search context in the URL across refreshes.
4. Add undo for save/remove actions and improve inspector focus, Escape dismissal and selection-to-list synchronization.
5. Verify the new workflows, symbol rules, accessibility and rendered desktop/phone screens. Deploy the refined prototype for review.

All five refinement steps are complete and verified locally and in production. The UI review gate remains open; backend development has not started.
