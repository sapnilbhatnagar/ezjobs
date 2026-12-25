# Editorial opportunities for EzJobs

Checked 25 December 2026. Six independent university careers pages linked to other job boards. **Zero of the six linked to EzJobs. No outreach has been sent.**

Following the prospecting method in [Thibault Besson-Magdelain’s article](https://x.com/thibaultbessonm/status/2135096768232886504), we searched for independent editors already citing similar job boards and matched each reference with a resource their students could use. Direct GET requests returned HTTP 200 for each source and each proposed EzJobs guide. The board links below reproduce the destinations in the source HTML. Each editor decides whether to cite a resource. No payments, exchanges or endorsements are proposed.

## 1. University of Cambridge Careers Service

[External vacancy sources](https://www.careers.cam.ac.uk/finding-jobs-work-experience/external-vacancy-sources) links to [Student Circus](https://studentcircus.com/) under “Work across the world”. The description uses Tier 2. [GOV.UK explains the replacement of Tier 2 (General)](https://www.gov.uk/skilled-worker-visa). Students can use the [official register](https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers) and a [short employer check](https://www.ezjobs.company/guides/companies-that-sponsor-work-visas#use) to distinguish a licensed organisation from a vacancy offering sponsorship.

## 2. London School of Economics Careers

[Careers in tech](https://info.lse.ac.uk/current-students/careers/information-and-resources/employment-sectors/tech) groups [Wellfound](https://wellfound.com/) and [Work in Startups](https://workinstartups.com/) together in “Jobs and opportunities”. After finding a startup vacancy, students need to decide whether the founder’s hiring post invites questions or accepts applications. The [contact table](https://www.ezjobs.company/guides/finding-founder-emails#math) gives a next step for each case.

## 3. Illinois Tech Career Services

[Remote Work Resources](https://elevate.iit.edu/channels/remote-work-resources/) lists [Remote OK](https://remoteok.com/) in “The Boards That Earn Their Reputation”. A short exercise can show what a tag leaves out. The [EzJobs UK study](https://www.ezjobs.company/guides/uk-job-work-patterns#section-2) distinguishes the pattern recorded in a feed from the terms a hiring team will agree to.

## 4. University of Montana Career Center

[Job & Internship Boards for Data & Technology](https://careerhub.umt.edu/resources/job-internship-boards-data-technology/) lists [Remote OK](https://remoteok.com/) for filtered tech searches and describes several data specialisms under DataJobs.com. Students choosing filter terms can try the [same checkout problem in three roles](https://www.ezjobs.company/guides/data-analyst-engineer-scientist#example) before selecting a job title.

## 5. Duke University Career Center

[Global Job Search Websites](https://careerhub.students.duke.edu/global-job-search-websites/) lists [Wellfound](https://wellfound.com/jobs) and [Remote OK](https://remoteok.com/) under “Remote Work” and has a separate UK section. An [example using UK listings](https://www.ezjobs.company/guides/uk-job-work-patterns#denominator) gives students a way to question a percentage before they narrow an international search.

## 6. University of Edinburgh Careers Service

[Finding graduate jobs](https://careers.ed.ac.uk/jobs-and-internships/finding-graduate-jobs) links to [Gradcracker’s STEM listings](https://www.gradcracker.com/search/all-disciplines/engineering-graduate-jobs) before its graduate scheme directories. A student weighing a London rotation against a direct hire can use the [offer and commute comparison](https://www.ezjobs.company/guides/graduate-jobs-london#section-3) before accepting.

## Checking outcomes

Run `npm run check:backlinks` with Node 24 and the project dependencies installed. The read-only check uses an explicit list in `scripts/seo/backlinks.ts` and writes reports under `test-results/seo/`. If an editor publishes a reference, check the actual destination, anchor, surrounding text and link attributes that day. Recheck after the next editorial update. Count a placement only after verifying a link to EzJobs. If a page becomes inaccessible, mark the result as unverified.
