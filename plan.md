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

Steps 1–5 are complete and verified locally and on Vercel. Step 6 is the current review gate: the interactive prototype is available at https://ezjobs-woad.vercel.app. Backend development awaits the user's approval.
