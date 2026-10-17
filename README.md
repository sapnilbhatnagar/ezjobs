# EzJobs

[Open the live prototype](https://ezjobs-woad.vercel.app)

A full-screen job discovery map with floating glass controls, built from NextMove's geographic foundations and inspired by Apple's materials, Material UI and NextDoor.Company.

Explore 36 illustrative companies in five cities, switch between companies and individual roles, filter opportunities, open company and job details, and keep a browser-local shortlist. Search context survives refreshes, active filters can be removed individually, and save/remove actions offer Undo. Uses React, TypeScript, Material UI and Vite. The map is interactive and uses real geographic tiles.

Warm coral accents and restrained popout motion take inspiration from NomadTable. The phone companion previews search, filtering and role prioritisation, with Map, Jobs and Shortlist navigation. Top pick, Interested and Later priorities persist locally; an importable shortlist snapshot link supports continuing on another device. Native iOS/Android apps and account sync are later phases. See the [reference review](docs/nomadtable-review.md) and [platform contract](design.md#web-and-mobile-companion-contract).

**UI prototype:** company names are real; roles, salary ranges, hiring counts and office positions are sample data. Live hiring, accounts and backend storage await UI approval.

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

![EzJobs desktop prototype](docs/screenshots/explore-desktop.png)
