// The Map owns the legacy ?team= parameter. Job List links use ?department=.
export const jobTeams = ["Engineering", "Design", "Product", "Marketing", "Operations"] as const;
export function jobDepartment(value: string | null) {
  return jobTeams.find(team => team === value) ?? "";
}
