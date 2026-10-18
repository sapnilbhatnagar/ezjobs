import { backendConfigured } from "./backend";
import type { Company, Job } from "../data/companies";
/** Illustrative marketing cards lead to current results in the live product. */
export function previewRoleLink(company: Company, job: Job) {
  return backendConfigured
    ? `/map?view=jobs&q=${encodeURIComponent(company.name)}`
    : `/map?view=jobs&job=${job.id}`;
}
