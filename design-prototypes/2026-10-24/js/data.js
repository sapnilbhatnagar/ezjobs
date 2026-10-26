// Design-review fixtures. Company names, logos and brand colours (used only as a soft glow behind
// a company's own logo) are real (fetched through EzJobs' /api/logo
// service, provenance in assets/logos/SOURCES.md). Every role, salary, posting time and office
// position here is illustrative sample content, never a live vacancy.

export const sampleSpot = { name: 'Farringdon', coords: [-0.1049, 51.5203] };

const role = (id, title, team, seniority, workplace, pay, hours) => ({ id, title, team, seniority, workplace, pay, hours });

export const companies = [
  {
    id: 'monzo', brand: '#ff4f40', name: 'Monzo', domain: 'monzo.com', area: 'Liverpool Street', coords: [-0.0812, 51.5186],
    sector: 'Digital banking',
    roles: [
      role('m1', 'Senior Product Designer', 'Design', 'Senior', 'Hybrid', [75, 95], 26),
      role('m2', 'Software Engineer, Payments', 'Engineering', 'Mid-level', 'Remote', [85, 110], 50),
      role('m3', 'Data Analyst', 'Data', 'Mid-level', 'Hybrid', [55, 70], 5),
    ],
  },
  {
    id: 'deliveroo', brand: '#00ccbc', name: 'Deliveroo', domain: 'deliveroo.co.uk', area: 'Cannon Street', coords: [-0.0905, 51.5113],
    sector: 'Food delivery',
    roles: [
      role('d1', 'Product Designer', 'Design', 'Mid-level', 'Hybrid', [60, 80], 22),
      role('d2', 'Operations Manager', 'Operations', 'Senior', 'On site', null, 74),
    ],
  },
  {
    id: 'notion', brand: '#8a8a8f', name: 'Notion', domain: 'notion.so', area: 'Soho', coords: [-0.1352, 51.5136],
    sector: 'Connected workspace software',
    roles: [
      role('n1', 'Product Designer', 'Design', 'Mid-level', 'Hybrid', [70, 90], 70),
      role('n2', 'Customer Success Manager', 'Customer', 'Mid-level', 'Remote', null, 118),
    ],
  },
  {
    id: 'stripe', brand: '#635bff', name: 'Stripe', domain: 'stripe.com', area: 'Fitzrovia', coords: [-0.1338, 51.5208],
    sector: 'Payments infrastructure',
    roles: [
      role('s1', 'Frontend Engineer', 'Engineering', 'Senior', 'Remote', [90, 120], 46),
      role('s2', 'Product Manager, Billing', 'Product', 'Senior', 'Hybrid', null, 140),
    ],
  },
  {
    id: 'figma', brand: '#a259ff', name: 'Figma', domain: 'figma.com', area: 'Clerkenwell', coords: [-0.1042, 51.5236],
    sector: 'Collaborative design tools',
    roles: [
      role('f1', 'Design Advocate', 'Design', 'Senior', 'Hybrid', null, 96),
      role('f2', 'Account Executive', 'Sales & marketing', 'Mid-level', 'Hybrid', [65, 85], 190),
    ],
  },
  {
    id: 'spotify', brand: '#1db954', name: 'Spotify', domain: 'spotify.com', area: 'Adelphi', coords: [-0.1221, 51.5091],
    sector: 'Audio streaming',
    roles: [
      role('sp1', 'Data Scientist', 'Data', 'Mid-level', 'Remote', [70, 95], 66),
      role('sp2', 'Backend Engineer', 'Engineering', 'Mid-level', 'Hybrid', null, 236),
    ],
  },
  {
    id: 'revolut', brand: '#8a8a8f', name: 'Revolut', domain: 'revolut.com', area: 'Canary Wharf', coords: [-0.0196, 51.5048],
    sector: 'Global financial app',
    roles: [
      role('r1', 'Product Owner, Cards', 'Product', 'Mid-level', 'Hybrid', [70, 95], 2),
      role('r2', 'Fraud Analyst', 'Operations', 'Entry level', 'Hybrid', [45, 55], 98),
    ],
  },
  {
    id: 'airbnb', brand: '#ff5a5f', name: 'Airbnb', domain: 'airbnb.com', area: 'King’s Cross', coords: [-0.1236, 51.5333],
    sector: 'Travel and stays',
    roles: [
      role('a1', 'UX Researcher', 'Design', 'Senior', 'Hybrid', [80, 100], 140),
      role('a2', 'Community Support Lead', 'Customer', 'Mid-level', 'Remote', null, 286),
    ],
  },
  {
    id: 'sumup', brand: '#8a8a8f', name: 'SumUp', domain: 'sumup.com', area: 'Old Street', coords: [-0.0878, 51.5257],
    sector: 'Payments for small businesses',
    roles: [
      role('su1', 'iOS Engineer', 'Engineering', 'Mid-level', 'Hybrid', [75, 95], 20),
      role('su2', 'Product Marketing Manager', 'Sales & marketing', 'Mid-level', 'Hybrid', [60, 75], 160),
    ],
  },
  {
    id: 'gocardless', brand: '#e3e43a', name: 'GoCardless', domain: 'gocardless.com', area: 'Angel', coords: [-0.1018, 51.5302],
    sector: 'Bank payments',
    roles: [
      role('g1', 'Staff Engineer', 'Engineering', 'Staff', 'Hybrid', [120, 145], 3),
      role('g2', 'Content Designer', 'Design', 'Mid-level', 'Remote', [55, 68], 212),
    ],
  },
  {
    id: 'octopus', brand: '#f050f8', name: 'Octopus Energy', domain: 'octopus.energy', area: 'Southwark', coords: [-0.0988, 51.5049],
    sector: 'Energy supply and technology',
    roles: [
      role('o1', 'Energy Data Analyst', 'Data', 'Entry level', 'Hybrid', [45, 58], 44),
      role('o2', 'Product Designer, Tariffs', 'Design', 'Mid-level', 'Hybrid', [58, 72], 330),
    ],
  },
];

export const teams = ['Design', 'Engineering', 'Product', 'Data', 'Operations', 'Customer', 'Sales & marketing'];

// Sample reading copy, chosen by team. Clearly marked as illustrative wherever it is shown.
const copy = {
  Design: {
    intro: 'Shape thoughtful products from first sketch to final interaction, working closely with product and engineering to make everyday tasks simpler.',
    items: ['Explore ideas through prototypes and research.', 'Bring clarity and craft to every detail.', 'Work with engineers through launch and iteration.'],
  },
  Engineering: {
    intro: 'Build reliable product experiences with a team that cares about the details, and help turn new ideas into maintainable software.',
    items: ['Design and ship features with your product team.', 'Improve performance, reliability and accessibility.', 'Review changes and share what you learn.'],
  },
  Product: {
    intro: 'Decide what to build next with research, data and a clear sense of the customer, then guide it through to launch.',
    items: ['Own a roadmap for a focused product area.', 'Turn customer feedback into practical improvements.', 'Work closely with design, engineering and data.'],
  },
  Data: {
    intro: 'Help the team make better decisions by turning messy questions into clear answers people can act on.',
    items: ['Build dashboards and analyses that teams trust.', 'Partner with product teams on experiments.', 'Explain findings in plain language.'],
  },
  default: {
    intro: 'Help a growing team deliver a thoughtful experience for its customers, with room to own meaningful work.',
    items: ['Own meaningful work with a supportive team.', 'Turn feedback into practical improvements.', 'Collaborate across the business.'],
  },
};
export const readingFor = (r) => copy[r.team] || copy.default;

export const allRoles = companies.flatMap((c) => c.roles.map((r) => ({ ...r, company: c })));
export const findRole = (id) => allRoles.find((r) => r.id === id);
export const findCompany = (id) => companies.find((c) => c.id === id);

export const payLabel = (r) => (r.pay ? `£${r.pay[0]}k to £${r.pay[1]}k` : 'Pay not listed');
export const payShort = (r) => (r.pay ? `£${r.pay[0]}k–£${r.pay[1]}k` : 'Pay not listed');

export function ageLabel(hours, long = false) {
  if (hours < 1) return long ? 'Posted just now' : 'Just now';
  if (hours < 24) return long ? `Posted ${hours} ${hours === 1 ? 'hour' : 'hours'} ago` : `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (long) return `Posted ${days} ${days === 1 ? 'day' : 'days'} ago`;
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

export function distanceKm([lng1, lat1], [lng2, lat2]) {
  const rad = Math.PI / 180, dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
export const distanceLabel = (c) => {
  const km = distanceKm(sampleSpot.coords, c.coords);
  return km < 1 ? `${Math.round(km * 1000 / 50) * 50} m` : `${km.toFixed(1)} km`;
};
