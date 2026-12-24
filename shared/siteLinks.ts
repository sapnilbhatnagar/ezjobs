// The homepage footer. Kept apart from other shared lists so it loads after the jobs.
// The lists people search for most, linked from the homepage in groups. Each held at least 80 roles when
// it was added, so none should empty. Lists are chosen by what people type, not by size alone.
const uk = "/jobs/united-kingdom", us = "/jobs/united-states";
export const searchGroups: [title: string, links: [path: string, label: string][]][] = [
  ["Tech jobs", [
    ["/jobs/tech", "Tech jobs"], [us + "/tech", "Tech jobs in the US"], [uk + "/tech", "Tech jobs in the UK"], ["/jobs/europe/tech", "Tech jobs in Europe"], ["/jobs/germany/tech", "Tech jobs in Germany"],
    [us + "/san-francisco/tech", "Tech jobs in San Francisco"], [us + "/new-york/tech", "Tech jobs in New York"], [uk + "/london/tech", "Tech jobs in London"], ["/jobs/germany/berlin/tech", "Tech jobs in Berlin"], ["/jobs/netherlands/amsterdam/tech", "Tech jobs in Amsterdam"], ["/jobs/ireland/dublin/tech", "Tech jobs in Dublin"],
    ["/jobs/remote/tech", "Remote tech jobs"], ["/jobs/internships/tech", "Tech internships"], ["/jobs/graduate-jobs/tech", "Entry level tech jobs"], ["/jobs/visa-sponsorship/tech", "Tech jobs with visa sponsorship"],
  ]],
  ["Remote jobs", [
    ["/jobs/remote", "Remote jobs"], [us + "/remote", "Remote jobs in the US"], [uk + "/remote", "Remote jobs in the UK"], ["/jobs/europe/remote", "Remote jobs in Europe"], ["/jobs/germany/remote", "Remote jobs in Germany"],
    ["/jobs/canada/remote", "Remote jobs in Canada"], ["/jobs/india/remote", "Remote jobs in India"], ["/jobs/remote/posted-today", "Remote jobs posted today"], ["/jobs/remote/role/software-engineer", "Remote software engineer jobs"],
    ["/jobs/remote/role/sales-representative", "Remote sales jobs"], ["/jobs/remote/role/customer-service", "Remote customer service jobs"], ["/jobs/remote/role/product-manager", "Remote product manager jobs"],
    ["/jobs/remote/role/project-manager", "Remote project manager jobs"], ["/jobs/remote/role/marketing-manager", "Remote marketing manager jobs"], ["/jobs/remote/role/recruiter", "Remote recruiter jobs"],
  ]],
  ["Jobs by role", [
    ["/jobs/role/software-engineer", "Software engineer jobs"], ["/jobs/role/project-manager", "Project manager jobs"], ["/jobs/role/product-manager", "Product manager jobs"], ["/jobs/role/data-analyst", "Data analyst jobs"], ["/jobs/role/data-engineer", "Data engineer jobs"],
    ["/jobs/role/ai-engineer", "AI engineer jobs"], ["/jobs/role/security-engineer", "Cyber security jobs"], ["/jobs/role/business-analyst", "Business analyst jobs"], ["/jobs/role/accountant", "Accountant jobs"], ["/jobs/role/financial-analyst", "Financial analyst jobs"],
    ["/jobs/role/marketing-manager", "Marketing manager jobs"], ["/jobs/role/hr-manager", "Human resources jobs"], ["/jobs/role/customer-service", "Customer service jobs"], ["/jobs/role/mechanical-engineer", "Mechanical engineer jobs"], ["/jobs/role/lawyer", "Lawyer jobs"],
  ]],
  ["Jobs by city", [
    [us + "/new-york", "Jobs in New York"], [uk + "/london", "Jobs in London"], [us + "/san-francisco", "Jobs in San Francisco"], ["/jobs/france/paris", "Jobs in Paris"], [us + "/chicago", "Jobs in Chicago"], [us + "/austin", "Jobs in Austin"], ["/jobs/germany/berlin", "Jobs in Berlin"],
    [us + "/boston", "Jobs in Boston"], ["/jobs/germany/munich", "Jobs in Munich"], ["/jobs/netherlands/amsterdam", "Jobs in Amsterdam"], ["/jobs/ireland/dublin", "Jobs in Dublin"], ["/jobs/spain/madrid", "Jobs in Madrid"], ["/jobs/portugal/lisbon", "Jobs in Lisbon"],
    [uk + "/manchester", "Jobs in Manchester"], ["/jobs/spain/barcelona/engineering", "Engineering jobs in Barcelona"],
  ]],
  ["Jobs by country", [
    [us, "Jobs in the US"], [uk, "Jobs in the UK"], ["/jobs/germany", "Jobs in Germany"], ["/jobs/netherlands", "Jobs in the Netherlands"], ["/jobs/ireland", "Jobs in Ireland"], ["/jobs/france", "Jobs in France"], ["/jobs/spain", "Jobs in Spain"], ["/jobs/poland", "Jobs in Poland"],
    ["/jobs/sweden", "Jobs in Sweden"], ["/jobs/italy", "Jobs in Italy"], ["/jobs/switzerland", "Jobs in Switzerland"], ["/jobs/canada", "Jobs in Canada"], ["/jobs/india", "Jobs in India"], ["/jobs/europe", "Jobs in Europe"],
  ]],
  ["Internships and first jobs", [
    ["/jobs/internships", "Internships"], ["/jobs/internships/2027", "2027 internships"], ["/jobs/internships/summer-2027", "Summer 2027 internships"], [us + "/internships", "Internships in the US"], [uk + "/internships", "Internships in the UK"], ["/jobs/germany/internships", "Internships in Germany"],
    ["/jobs/internships/software-engineering", "Software engineering internships"], ["/jobs/internships/marketing", "Marketing internships"], ["/jobs/internships/finance", "Finance internships"], ["/jobs/internships/data-science", "Data science and AI internships"],
    ["/jobs/graduate-jobs", "Graduate jobs"], [uk + "/graduate-jobs", "Graduate jobs in the UK"], [us + "/graduate-jobs", "Entry level jobs in the US"], ["/jobs/germany/working-student-jobs", "Working student jobs in Germany"],
  ]],
  ["Visa support and English", [
    ["/jobs/visa-sponsorship", "Jobs with visa sponsorship"], [us + "/visa-sponsorship", "Visa sponsorship jobs in the US"], ["/jobs/relocation-support", "Jobs with relocation support"], ["/jobs/europe/english-speaking", "English-speaking jobs in Europe"],
    ["/jobs/germany/english-speaking", "English-speaking jobs in Germany"], ["/jobs/germany/berlin/english-speaking", "English-speaking jobs in Berlin"], ["/jobs/netherlands/english-speaking", "English-speaking jobs in the Netherlands"],
    ["/jobs/france/paris/english-speaking", "English-speaking jobs in Paris"], ["/jobs/spain/english-speaking", "English-speaking jobs in Spain"],
  ]],
  ["Salaries from live adverts", [
    ["/jobs/salaries", "Salaries by job"], ["/jobs/salaries/united-states", "Salaries in the US"], ["/jobs/salaries/united-kingdom", "Salaries in the UK"], ["/jobs/salaries/united-states/software-engineer", "Software engineer salary"],
    ["/jobs/salaries/united-states/product-manager", "Product manager salary"], ["/jobs/salaries/united-states/project-manager", "Project manager salary"], ["/jobs/salaries/united-states/data-scientist", "Data scientist salary"],
    ["/jobs/salaries/united-states/data-analyst", "Data analyst salary"], ["/jobs/salaries/united-states/security-engineer", "Cyber security salary"], ["/jobs/salaries/united-states/accountant", "Accountant salary"], ["/jobs/salaries/united-states/new-york", "Salaries in New York"],
    ["/jobs/salaries/united-kingdom/london", "Salaries in London"],
  ]],
  ["More lists", [
    ["/jobs/posted-today", "Jobs posted today"], ["/jobs/part-time", "Part-time jobs"], [us + "/part-time", "Part-time jobs in the US"], [us + "/over-100k", "US jobs paying over $100,000"], ["/jobs/companies", "All employers"], ["/jobs/hiring-report", "Weekly hiring report"], ["/jobs/statistics/tech-jobs", "Tech jobs by country"], ["/jobs/statistics", "Job market statistics"], ["/mcp", "Search jobs from ChatGPT and Claude"],
  ]],
  ["Guides", [
    ["/guides", "All guides"], ["/guides/companies-that-sponsor-work-visas", "Companies that sponsor work visas"], ["/guides/work-visa-salary-thresholds", "Work visa salary thresholds"], ["/guides/find-jobs-on-company-career-pages", "Find jobs on company career pages"],
    ["/guides/job-search-sites-compared", "Job search sites compared"], ["/guides/hiringcafe-alternatives", "HiringCafe alternatives"], ["/guides/is-ezjobs-legit", "Is EzJobs legit?"],
  ]],
];

/** Launch sites that list EzJobs free only while the homepage links to them, agreed with the founder on 24 December 2026.
 *  They check again, so keep each link. A site joins listedOn once its EzJobs page is public. */
export const launchLinks: [name: string, url: string][] = [
  ["Nick Launches", "https://nicklaunches.com/products/ezjobs/"],
  ["FoundrList", "https://foundrlist.com/product/ezjobs"],
];
