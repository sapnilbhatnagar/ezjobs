// Dated public ATS snapshots for reviewing real, job-level outbound links.
// Descriptions below are EzJobs-authored summaries, not a live ingestion feed.
export interface Posting {
  fullDescription?: string;
  title: string;
  url: string;
  location: string;
  checkedAt: string;
  summary: string;
  responsibilities: string[];
  requirements: string[];
  salaryMin?: number;
  salaryMax?: number;
  team: "Engineering" | "Design" | "Product" | "Marketing" | "Operations";
}
export const postingSnapshots: Record<string, Posting[]> = {
  Monzo: [
    {
      title: "Backend Engineer III",
      url: "https://job-boards.greenhouse.io/monzo/jobs/6635595",
      location: "London or UK Remote",
      checkedAt: "2026-10-17",
      team: "Engineering",
      salaryMin: 85,
      salaryMax: 110,
      summary:
        "Build banking services in a multidisciplinary engineering organisation. The posting covers customer-facing products and the infrastructure, payments and operational systems behind them.",
      responsibilities: [
        "Design and maintain backend services for banking products.",
        "Collaborate with colleagues across engineering, product and specialist teams.",
        "Help operate reliable services and improve engineering quality.",
      ],
      requirements: [
        "Relevant backend software engineering experience.",
        "Ability to explain technical decisions and work across disciplines.",
        "Review the employer posting for the complete requirements and hiring process.",
      ],
    },
    {
      title: "Lead Product Designer",
      url: "https://job-boards.greenhouse.io/monzo/jobs/6758088",
      location: "London Hybrid / UK Remote",
      checkedAt: "2026-10-17",
      team: "Design",
      salaryMin: 90,
      salaryMax: 120,
      summary:
        "Work with product, engineering and research to improve a consumer banking experience. The role combines design craft, customer understanding and collaboration within product squads.",
      responsibilities: [
        "Shape product experiences around customer needs.",
        "Partner with researchers, product managers and engineers.",
        "Bring design direction and craft to a cross-functional team.",
      ],
      requirements: [
        "Product design experience relevant to a lead role.",
        "A portfolio that explains decisions and outcomes.",
        "The employer posting contains the full scope and assessment process.",
      ],
    },
    {
      title: "Engineering Manager",
      url: "https://job-boards.greenhouse.io/monzo/jobs/5018066",
      location: "London or Remote (UK)",
      checkedAt: "2026-10-17",
      team: "Engineering",
      salaryMin: 112,
      salaryMax: 145,
      summary:
        "Support engineers within autonomous, cross-functional teams. The posting describes teams organised around missions, with engineering management working alongside product and other disciplines.",
      responsibilities: [
        "Support the development and effectiveness of engineers.",
        "Collaborate across product and technical disciplines.",
        "Help teams own decisions and deliver against their mission.",
      ],
      requirements: [
        "Engineering leadership experience.",
        "Experience supporting people and cross-functional delivery.",
        "Read the source posting for the complete management expectations.",
      ],
    },
  ],
  Deliveroo: [
    {
      title: "Analytics Engineer, BI Platform",
      url: "https://job-boards.greenhouse.io/deliveroo/jobs/8206461",
      location: "London, hybrid, typically 3 office days",
      checkedAt: "2026-10-17",
      team: "Engineering",
      summary:
        "Join the Core BI team supporting analytics platforms across Deliveroo, DoorDash and Wolt. This London role combines software engineering, platform ownership and making trusted data easier to use.",
      responsibilities: [
        "Build and operate BI services, integrations and automation.",
        "Improve reliability and usability for data and business teams.",
        "Collaborate across a global engineering organisation.",
      ],
      requirements: [
        "Engineering experience relevant to analytics platforms.",
        "Interest in reliable tooling and internal user experience.",
        "Consult the employer posting for the full technical requirements.",
      ],
    },
    {
      title: "Golang Backend Engineer, Financial Product Fraud",
      url: "https://job-boards.greenhouse.io/deliveroo/jobs/8269001",
      location: "London, United Kingdom",
      checkedAt: "2026-10-17",
      team: "Engineering",
      summary:
        "Build protection for financial products and payout flows across a marketplace. The role focuses on backend detection and enforcement systems supporting money movement.",
      responsibilities: [
        "Design backend fraud detection and enforcement services.",
        "Work on low-latency systems supporting financial product flows.",
        "Partner with a team responsible for risks around money movement.",
      ],
      requirements: [
        "Backend engineering experience relevant to Go services.",
        "Interest in reliable, high-throughput financial systems.",
        "Read the employer posting for all requirements and working arrangements.",
      ],
    },
    {
      title: "Machine Learning Engineer II, Growth & Personalisation",
      url: "https://job-boards.greenhouse.io/deliveroo/jobs/8202399",
      location: "London, hybrid, 3 office days",
      checkedAt: "2026-10-17",
      team: "Engineering",
      summary:
        "Work on personalisation and ranking for experiences beyond restaurant ordering. The London role supports grocery, retail and related discovery surfaces in a global engineering organisation.",
      responsibilities: [
        "Improve ranking and personalisation models for discovery surfaces.",
        "Collaborate with colleagues across Deliveroo, DoorDash and Wolt.",
        "Connect modelling work to growth and product outcomes.",
      ],
      requirements: [
        "Machine learning engineering experience.",
        "Interest in recommendation and ranking systems.",
        "The source posting provides the complete requirements and hiring process.",
      ],
    },
  ],
};
