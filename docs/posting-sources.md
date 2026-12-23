# Where the jobs come from

Updated 23 December 2026.

Live catalogue, in Supabase: about 2,900 reviewed employers on Greenhouse, Ashby, Lever, SmartRecruiters, Workable, Recruitee, Personio and Teamtailor, read several times a day.

Job index, in Cloudflare: the same eight systems for all other approved employers, and Oracle, SuccessFactors, Rippling, BambooHR, Pinpoint, Workday, Phenom, Paylocity, ADP, JazzHR, softgarden, Breezy, Eightfold, Jobvite, Gem and Homerun. Free GitHub runners read them at 21:37 and 02:53 UTC through the employers' own public feeds and career sites. A site that does not finish in its time goes first the next night. BambooHR has 10,888 sites and needs about 150 minutes.

What qualifies: professional work at an approved employer, with a place or a region the advert names. Up to 21 days old, the advert alone is enough. From 22 to 180 days it needs an exact date, a description and an employer list that named it in the last 36 hours. Job List opens on 45 days and offers six months. Workday gives no date beyond 30 days, so its older adverts stay out.

Employers' names: scripts/index/approved.txt has 30,774 approved boards, one "system:address" a line, with "= Name" where the board's own name is unclear, and 1,020 boards left out for good at the end, each starting with "-". scripts/index/tech.txt corrects which employers count as technology.

Left out: Zoho and UKG (their robots.txt), Dayforce (refuses readers), Comeet, Manatal and Paycom. Possible later: onlyfy (577 employers) and join.com (25,584, few professional roles). NHS Jobs stays excluded.

# London posting snapshots

Checked 17 October 2026 through the employers’ public Greenhouse feeds. These are review snapshots, not a continuously refreshed hiring feed. EzJobs includes authored summaries and source links, not a copy of each full job description. Users must review the source for full requirements, availability and submission.

| Company | Role | Original posting |
| --- | --- | --- |
| Monzo | Backend Engineer III | https://job-boards.greenhouse.io/monzo/jobs/6635595 |
| Monzo | Lead Product Designer | https://job-boards.greenhouse.io/monzo/jobs/6758088 |
| Monzo | Engineering Manager | https://job-boards.greenhouse.io/monzo/jobs/5018066 |
| Deliveroo | Analytics Engineer, BI Platform | https://job-boards.greenhouse.io/deliveroo/jobs/8206461 |
| Deliveroo | Golang Backend Engineer, Financial Product Fraud | https://job-boards.greenhouse.io/deliveroo/jobs/8269001 |
| Deliveroo | Machine Learning Engineer II, Growth & Personalisation | https://job-boards.greenhouse.io/deliveroo/jobs/8202399 |

Feeds: https://boards-api.greenhouse.io/v1/boards/monzo/jobs?content=true and https://boards-api.greenhouse.io/v1/boards/deliveroo/jobs?content=true. Full transient feed responses are not committed.

Source roles use their published Monzo salary ranges where available; Deliveroo salary is Not listed. Map pins are illustrative office locations, not confirmed reporting locations for those jobs. Other catalogue roles remain fictional examples without apply links. Future ingestion must retain source identity, revision, location, freshness, closure state and the exact employer apply URL.
