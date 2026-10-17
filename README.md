# EzJobs

[Open the live prototype](https://ezjobs-woad.vercel.app)

London-first job discovery and application planning with white glass surfaces, blue actions, coral branding, bright lime/violet accents and interactive spatial motion. Built with React, TypeScript, Material UI and Vite, using NextMove’s geographic foundations and interaction patterns from NomadTable and NextDoor.Company.

| Route | What to review |
| --- | --- |
| `/` | Public landing page, drifting company marks, rotating role popouts, interactive product previews and London launch story |
| `/login` | Account design with guest access; no authentication or email delivery |
| `/map` | Company/job discovery, filters, saved roles, priorities and job descriptions |
| `/tracker` | Prioritised applications in list or board view, stages, next steps, notes, follow-up dates and CSV export |
| `/tracker?example=1` | Optional example applications, added without overwriting existing application plans |

Choose **Top pick** or **Prioritise for application** on a role to create one tracker entry. Open its employer posting to apply, then explicitly mark it applied. Opening a posting never changes application stage. Saved roles, priorities and application plans persist in this browser. A shortlist snapshot supports explicit import on another device; account sync and native iOS/Android apps remain later phases.

**Frontend prototype:** London has 54 roles across 12 company examples. Six Monzo/Deliveroo roles are dated source snapshots with actual job-level posting links and authored JD summaries. Other roles, salaries and office positions are illustrative. Other cities remain unavailable in the launch picker. Authentication, live ingestion and server persistence await UI approval. The [production direction](docs/journey-and-scale.md) explains the separate catalogue/private-workflow architecture and capacity validation needed for the million-user goal.

## Run

```sh
npm ci
npm run dev
```

Open the local URL shown by Vite. No environment variables or backend credentials are required.

```sh
npm run build
npm test
npm run test:ui
```

The browser check expects the dev server at `http://localhost:5173`. Set `PREVIEW_URL` to check a deployed URL. Screenshots and accessibility results go to ignored `test-results/`; `SCREENSHOT_DIR` can change the output directory.

## Documentation

- [Plan](plan.md): implementation sequence and review gate.
- [Design](design.md): design rationale, interactions, sources and reuse.
- [Progress](progress.md): current status, verification and outstanding work.
- [Third-party sources](docs/THIRD_PARTY.md): maps, marks, fonts and libraries.

Vercel is configured through `vercel.json` to build the frontend and serve `dist/`. No migrations or production data operations run on deployment.

![EzJobs landing page](docs/screenshots/landing-desktop.png)
