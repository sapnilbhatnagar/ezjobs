// Writes web-theme/review-roles.json from the mobile fixtures, so every sample role the phone can
// prioritise also resolves in the existing web tracker. Run from the repository root:
//   node design-prototypes/2026-10-24/tools/build-review-roles.mjs
// then restart web-theme/server.mjs, which reads the file at startup.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { allRoles, readingFor } from '../js/data.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const now = Date.now();
const iso = (ms) => new Date(ms).toISOString();

const roles = allRoles.map((r) => {
  const c = r.company, reading = readingFor(r);
  return {
    id: `greenhouse-ezreview-${r.id}`,
    title: r.title,
    team: r.team,
    department: 'Design review role',
    workplace: r.workplace,
    seniority: r.seniority,
    salary_min: r.pay ? r.pay[0] * 1000 : null,
    salary_max: r.pay ? r.pay[1] * 1000 : null,
    currency: r.pay ? 'GBP' : null,
    published_at: iso(now - r.hours * 3600e3),
    source_url: '',
    fetched_at: iso(now),
    status: 'open',
    location_label: `${c.area}, London · Illustrative design review`,
    excerpt: 'Illustrative role for the mobile-to-web design review. Nothing is sent to the employer. Use the tracker to try notes, next steps and stages.',
    description: `<p><strong>Illustrative role.</strong> Pay, posting time and office position are sample content for reviewing the mobile-to-web workflow.</p><p>${reading.intro}</p><ul>${reading.items.map((x) => `<li>${x}</li>`).join('')}</ul><p>No employer application link is invented.</p>`,
    company: {
      id: `review-${c.id}`,
      name: c.name,
      website: `https://${c.domain}`,
      industry: c.sector,
      stage: '',
      size: '',
      description: 'Illustrative design review.',
      brand_color: '#fff',
      brand_ink: '#232326',
      mark: c.name[0],
    },
    offices: [{ id: `review-london-${c.id}`, city_id: 'london', area: c.area, lat: c.coords[1], lng: c.coords[0], location_precision: 'city' }],
  };
});

await fs.writeFile(path.join(here, '../web-theme/review-roles.json'), `${JSON.stringify(roles, null, 2)}\n`);
console.log(`Wrote ${roles.length} illustrative roles.`);
