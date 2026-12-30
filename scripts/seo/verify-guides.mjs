import { checkSearchRules } from "./searchAccess.ts";
import guideJobs from "../../cloudflare/jobIndex/guideJobs.json" with { type: "json" };
import { searchGroups } from "../../shared/siteLinks.ts";
import { featuredMarkets } from "../../shared/searchPilot.ts";
import { studyPath, studyTitle, studyDate, studyModified, studyCounts } from "../../shared/workPatterns.ts";
import { DomUtils, parseDocument } from "htmlparser2";
import assert from 'node:assert/strict';
import { productMeta } from '../../src/lib/productMeta.ts';
import { LIFETIME, PRICING } from '../../src/lib/accessRules.ts';
import { landingPage } from '../../shared/analytics.ts';
import { aboutIntro, aboutSchema, aboutTitle, aboutTours } from '../../src/lib/about.ts';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
const origin = (process.env.SEO_ORIGIN || 'http://127.0.0.1:4176').replace(/\/$/,'');
const canonicalOrigin='https://www.ezjobs.company';
const manifest=JSON.parse(await fs.readFile('content/guides/manifest.json','utf8'));
const answers = JSON.parse(await fs.readFile('content/guides/answers.json', 'utf8'));
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39|#x27|nbsp);/g,e=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'",'&#x27;':"'",'&nbsp;':' '})[e]);
const text=s=>decode(s.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
const report={origin,at:new Date().toISOString(),pages:[],checks:[],images:[],internalLinks:[]};
const documents=new Map(),titles=new Set(),resources=new Set(),links=new Set();
async function get(route){const response=await fetch(origin+route,{signal:AbortSignal.timeout(30000)});assert.equal(response.status,200,`HTTP ${route}`);return {response,body:await response.text()}}
function meta(html,name,property='name'){const re=new RegExp(`<meta\\s+${property}="${name}"\\s+content="([^"]*)"`,'i');return decode(html.match(re)?.[1]||'')}
function validateSchema(html,g){const script=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];assert.ok(script,'JSON-LD present');const data=JSON.parse(script);assert.equal(data['@context'],'https://schema.org');const graph=data['@graph'];const find=t=>graph.find(x=>x['@type']===t);const article=find('Article'),faq=find('FAQPage'),crumb=find('BreadcrumbList'),org=find('Organization');assert.ok(article&&faq&&crumb&&org);assert.equal(article.headline,g.title);assert.equal(article.description,g.description);assert.equal(article.author.name,'EzJobs');assert.equal(article.author['@type'],'Organization');assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(article.datePublished));assert.ok(Date.parse(article.dateModified)>=Date.parse(article.datePublished));assert.equal(article.dateModified,g.modified ?? manifest.modified);assert.equal(meta(html,'article:modified_time','property'),article.dateModified);assert.equal(article.mainEntityOfPage,canonicalOrigin+g.route);assert.equal(article.image.url,canonicalOrigin+g.image.src);assert.equal(article.publisher['@id'],org['@id']);assert.equal(org.address.addressLocality,'London');assert.equal(org.url,canonicalOrigin+'/');assert.equal(faq.mainEntity.length,g.faq.length);const prose=html.match(/<div class="guide-prose">([\s\S]*?)<\/div><div class="guide-cta">/)?.[1]||'';const details=[...prose.matchAll(/<details[^>]*>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)];assert.equal(details.length,g.faq.length);for(let i=0;i<g.faq.length;i++){assert.equal(faq.mainEntity[i]['@type'],'Question');assert.equal(faq.mainEntity[i].name,g.faq[i].question);assert.equal(faq.mainEntity[i].acceptedAnswer['@type'],'Answer');assert.equal(faq.mainEntity[i].acceptedAnswer.text,g.faq[i].answer);assert.equal(text(details[i][1]),g.faq[i].question);assert.equal(text(details[i][2]),g.faq[i].answer)}assert.deepEqual(crumb.itemListElement.map(x=>[x.position,x.name,x.item]),[[1,'Home',canonicalOrigin+'/'],[2,'Guides',canonicalOrigin+'/guides'],[3,g.title,canonicalOrigin+g.route]]);return ['Article','FAQPage','BreadcrumbList','Organization']}
for(const g of manifest.guides){const {response,body}=await get(g.route);assert.match(response.headers.get('content-type')||'',/text\/html/);assert.equal(text(body.match(/<title>([\s\S]*?)<\/title>/)?.[1]||''),g.titleTag);assert.equal([...body.matchAll(/<h1(?:\s[^>]*)?>/g)].length,1);assert.equal(text(body.match(/<h1>([\s\S]*?)<\/h1>/)?.[1]||''),g.title);assert.equal(meta(body,'description'),g.description);assert.ok(body.includes(`<link rel="canonical" href="${canonicalOrigin+g.route}">`));assert.equal(meta(body,'og:title','property'),g.titleTag);assert.equal(meta(body,'og:description','property'),g.description);assert.equal(meta(body,'og:image','property'),canonicalOrigin+g.image.src);assert.equal(meta(body,'twitter:card'),'summary_large_image');assert.equal(meta(body,'twitter:title'),g.titleTag);assert.equal(meta(body,'twitter:description'),g.description);assert.equal(meta(body,'twitter:image'),canonicalOrigin+g.image.src);assert.ok(!titles.has(g.titleTag),'Unique title');titles.add(g.titleTag);
 const prose=body.match(/<div class="guide-prose">([\s\S]*?)<\/div><div class="guide-cta">/)?.[1];assert.ok(prose);const digest=createHash('sha256').update(text(prose)).digest('hex');assert.equal(digest,g.bodyTextSha256,`Complete pack text retained: ${g.route}`);assert.ok(text(body).includes(g.image.caption));assert.ok(body.includes(`alt="${g.image.alt.replace(/&/g,'&amp;').replace(/'/g,'&#39;').replace(/"/g,'&quot;')}"`));assert.ok(body.includes(`width="${g.image.width}" height="${g.image.height}"`));
 const article=body.match(/<article id="article">([\s\S]*)<\/article><\/main>/)?.[1];
 assert.ok(article?.includes('href="/jobs/united-kingdom/london"'), `London Directory link: ${g.route}`);
 assert.ok(!article.includes('href="/map"'), `No worldwide map buttons in London articles: ${g.route}`);
 const cta=article.match(/<div class="guide-cta"><a class="guide-button" href="([^"]+)"[^>]*>([^<]+)<\/a>/);
 assert.ok(cta, `Missing search action: ${g.route}`);
 assert.equal(decode(cta[2]), g.cta);
 const visa=g.route==='/guides/visa-sponsorship-jobs-london';
 const graduate=g.route==='/guides/graduate-jobs-london';
 assert.equal(decode(cta[1]), visa ? '/?city=london&visa=1&industry=all' : graduate ? '/?city=london&q=graduate&industry=all' : '/map?focus=london', g.route);
 if(visa) {
   assert.match(g.cta, /licensed employers/i);
   assert.ok(article.includes('href="/jobs/united-kingdom/london/visa-sponsorship"'));
   assert.ok(article.includes('A sponsor licence does not guarantee sponsorship for a role.'));
   assert.ok(article.includes('href="https://www.gov.uk/skilled-worker-visa/your-job"'));
 }
 const schemas=validateSchema(body,g);const hrefs=[...body.matchAll(/href="([^"]+)"/g)].map(m=>decode(m[1]));assert.ok(hrefs.includes('/map'));assert.ok(hrefs.includes('/guides'));assert.ok(new Set(hrefs.filter(x=>x.startsWith('/guides/')&&x!==g.route)).size>=2);for(const href of hrefs){assert.ok(href && href!=='#','No empty link targets');if(href.startsWith('#'))assert.ok(body.includes(`id="${href.slice(1)}"`),`Anchor ${href}`);else if(href.startsWith('/')&&!href.startsWith('//'))links.add(href)}for(const image of [g.image,...(g.inlineImages||[])]){resources.add(image.src);resources.add(image.thumbnail);assert.ok(body.includes(`src="${image.src}"`),`Source photo retained: ${image.src}`);const tag=[...body.matchAll(/<img\b[^>]*>/g)].map(m=>m[0]).find(tag=>tag.includes(`src="${image.src}"`));assert.ok(tag.includes(`width="${image.width}"`)&&tag.includes(`height="${image.height}"`),`Image dimensions: ${image.src}`);}for(const match of body.matchAll(/<img[^>]*src="([^"]+)"/g))resources.add(match[1]);documents.set(g.route,body);report.pages.push({url:origin+g.route,status:200,title:g.titleTag,titleCharacters:g.titleTag.length,descriptionCharacters:g.description.length,h1:g.title,completePackText:true,canonical:canonicalOrigin+g.route,schemas});}
const index=await get('/guides');assert.ok(index.body.includes('<h1>Job search guides</h1>'));for(const g of manifest.guides){assert.ok(index.body.includes(`href="${g.route}"`));assert.ok(text(index.body).includes(g.summary));}report.checks.push(`Index returns 200 with all ${manifest.guides.length} guide links, summaries and photos in HTML.`);
for (const path of ['/jobs/united-kingdom/london','/jobs/united-kingdom','/map?focus=london'])
  assert.ok(index.body.includes(`href="${path}"`), `Missing guide index link: ${path}`);
report.checks.push('London map links, Directory paths, graduate search and sponsor licence caveat pass.');
for (const { route } of manifest.guides) assert.equal(landingPage(route), route);
const { body: about } = await get('/about');
assert.ok(about.includes(`<title>${aboutTitle}</title>`));
assert.equal(meta(about,'description'),aboutIntro);
assert.equal(meta(about,'og:url','property'),canonicalOrigin+'/about');
assert.ok(about.includes(`rel="canonical" href="${canonicalOrigin}/about"`));
assert.ok(about.includes('What does Spotted mean?'));
const schema = [...about.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map(([, json]) => JSON.parse(json)).find(obj => obj['@type'] === 'AboutPage');
assert.deepEqual(schema, aboutSchema);
for (const { id } of aboutTours) {
  for (const extension of ['mp4','webp']) {
    const url = '/media/about/' + id + '.' + extension;
    assert.ok(about.includes(url));
    const res = await fetch(origin+url, { method: 'HEAD', signal: AbortSignal.timeout(15000) });
    assert.equal(res.status, 200, url);
    assert.equal(res.headers.get('content-type')?.split(';')[0], extension === 'mp4' ? 'video/mp4' : 'image/webp');
  }
}
report.checks.push('About serves a canonical article, source answers, three VideoObjects and six accessible media files.');
for (const [route, {title,description}] of Object.entries(productMeta)) {
  const body = route === '/about' ? about : (await get(route)).body;
  assert.equal(text(body.match(/<title>([^<]+)<\/title>/)?.[1] || ''),title,route);
  assert.ok(!titles.has(title), 'Unique title for '+route);
  titles.add(title);
  assert.equal(meta(body,'description'),description);
  assert.equal(meta(body,'og:title','property'),title);
  assert.equal(meta(body,'og:description','property'),description);
  assert.equal(meta(body,'og:url','property'),canonicalOrigin+route);
  assert.equal(meta(body,'twitter:title'),title);
  assert.equal(meta(body,'twitter:description'),description);
  assert.equal(meta(body,'twitter:card'),'summary_large_image');
  assert.ok(body.includes(`rel="canonical" href="${canonicalOrigin+route}"`));
  assert.equal((body.match(/<h1(?:\s|>)/g)||[]).length,1,route);
  if (route === '/about') continue;
  const brief = body.match(/<main class="product-brief">([\s\S]*?)<\/main>/)?.[1];
  assert.ok(brief,'Public first response for '+route);
  const type = route === '/' ? 'WebSite' : 'WebPage';
  const page = [...body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(([,data]) => JSON.parse(data)).find(data => data['@type'] === type);
  assert.equal(page.url, canonicalOrigin + route);
  assert.equal(page.publisher['@id'], canonicalOrigin + '/#organization');
  assert.equal(page.description, description);
  if (route !== '/pricing') {
    for (const [href] of featuredMarkets) {
      assert.ok(brief.includes(`href="${href}"`), route + ' links to ' + href);
      assert.equal(landingPage(href), href);
    }
  }
  for (const path of ['/jobs','/jobs/remote','/about'])
    assert.ok(brief.includes(`href="${path}"`),route+' links to '+path);
  const copy = text(brief);
  if (route === '/') {
    assert.ok(brief.includes('href="/guides/job-search-alerts"'));
    for (const area of ['canada', 'india', 'worldwide']) assert.ok(brief.includes('href="/jobs/remote/' + area + '"'));
  }
  if (route === '/map') assert.ok(brief.includes('href="/guides/remote-job-checklist"'));
  if (route === '/auto-apply') {
    assert.ok(brief.includes('href="/guides/cv-keywords"'));
    assert.match(copy, /Recruitee/);
    assert.match(copy, /does not store a copy/);
    assert.equal(landingPage(route), route);
  }
  if (route === '/pricing') assert.ok(copy.includes('£'+LIFETIME.price+' lifetime pass is one payment'));
  for (const word of ['Posted','Spotted','21 days','45 days','until you cancel'])
    assert.ok(copy.includes(word),route+' explains '+word);
  for (const plan of route === '/pricing' ? PRICING : [PRICING[0]])
    assert.ok(copy.includes('£'+plan.price.toFixed(2)),route+' price '+plan.label);
}
report.checks.push('Homepage, Map, Auto Apply, Pricing and About have unique source titles, canonical links, matching descriptions and social tags. Job search routes explain dates and pricing without JavaScript.');
const sitemap=await get('/sitemap.xml');assert.match(sitemap.response.headers.get('content-type')||'',/(application|text)\/xml/);assert.match(sitemap.body,/^<\?xml/);assert.equal((sitemap.body.match(/<url>/g)||[]).length,manifest.guides.length+9+answers.length);for(const route of ['/','/about','/auto-apply','/pricing','/map','/jobs','/guides',...manifest.guides.map(g=>g.route)])assert.ok(sitemap.body.includes(`<loc>${canonicalOrigin+route}</loc>`));assert.equal((sitemap.body.match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g)||[]).length,manifest.guides.length+7+answers.length);
assert.ok(sitemap.body.includes(`<loc>${canonicalOrigin}/</loc><lastmod>2026-12-26</lastmod>`));
assert.ok(sitemap.body.includes(`<loc>${canonicalOrigin}/about</loc><lastmod>2026-12-30</lastmod>`));
assert.ok(sitemap.body.includes(`<loc>${canonicalOrigin}/map</loc><lastmod>2026-12-26</lastmod>`));
report.checks.push(`Sitemap is XML with all ${manifest.guides.length+9+answers.length} URLs and guide lastmod dates.`);
const {body: study} = await get(studyPath);
assert.ok(index.body.includes(`href="${studyPath}"`));
assert.ok(study.includes(`<h1>${studyTitle}</h1>`));
assert.ok(study.includes(`rel="canonical" href="${canonicalOrigin+studyPath}"`));
assert.equal(landingPage(studyPath), studyPath);
assert.ok(sitemap.body.includes(`<loc>${canonicalOrigin+studyPath}</loc><lastmod>${studyModified}</lastmod>`));
for (const [label,count] of studyCounts) assert.ok(study.includes(`<td>${label}</td><td>${count}</td>`));
const article = JSON.parse(study.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])["@graph"].find(item=>item["@type"]==="Article");
assert.equal(article.mainEntityOfPage, canonicalOrigin+studyPath);
assert.equal(article.headline, studyTitle);
assert.equal(article.image, canonicalOrigin + "/guide-assets/uk-work-patterns.png");
assert.equal(meta(study, "og:image", "property"), article.image);
resources.add("/guide-assets/uk-work-patterns.png");
assert.equal(article.datePublished, studyDate);
assert.equal(article.dateModified, studyModified);
documents.set(studyPath, study);
const { body: assistantGuide } = await get('/llms.txt');
const { body: home } = await get('/');
const { body: lists } = await get('/lists.json');
const footer = JSON.parse((await get('/browse-links.json')).body);
assert.deepEqual(footer.searchGroups, searchGroups);
assert.deepEqual(footer.more, JSON.parse(lists));
for (const [, group] of footer.searchGroups)
  for (const [path] of group) assert.ok(home.includes('href="' + path + '"'), path);
const titlePaths = JSON.parse(lists).flatMap(([, links]) => links.map(([href]) => href)).filter(p => /^\/jobs\/role\/[^/]+$/.test(p));
const byField = assistantGuide.split('## Job titles by field')[1] ?? '';
const titleLinks = [...byField.matchAll(/^- [^:\n]+: (.+)$/gm)].flatMap(([, line]) => line.split(', ').map(slug => '/jobs/role/' + slug));
assert.deepEqual(titleLinks.sort(), titlePaths.sort(), 'Role titles match the homepage snapshot');
report.checks.push(`Assistant guide matches all ${titlePaths.length} job title lists linked from the homepage.`);
for (const a of answers) {
  const { body } = await get(a.route), page = text(body);
  documents.set(a.route, body);
  assert.ok(body.includes(`<title>${a.titleTag}</title>`) && body.includes(`rel="canonical" href="${canonicalOrigin + a.route}"`), a.route);
  assert.equal((body.match(/<h1/g) ?? []).length, 1, a.route);
  assert.ok(page.includes(a.title) && page.includes(a.standfirst) && !body.includes('{{'), a.route);
  const graph = JSON.parse(body.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])['@graph'];
  const article = graph.find(item => item['@type'] === 'Article');
  assert.equal(article.mainEntityOfPage, canonicalOrigin + a.route);
  assert.equal(meta(body, 'article:published_time', 'property'), article.datePublished);
  assert.equal(meta(body, 'article:modified_time', 'property'), article.dateModified);
  assert.equal(meta(body, 'og:image', 'property'), article.image);
  if (a.dataset) {
    const dataset = graph.find(node => node["@type"] === "Dataset");
    assert.equal(dataset.isPartOf["@id"], article["@id"]);
    assert.equal(dataset.creator["@id"], article.publisher["@id"]);
    assert.equal(dataset.distribution.contentUrl, canonicalOrigin + a.dataset.csv);
    assert.ok(body.includes(`href="${a.dataset.csv}" type="text/csv" download`));
    const file = await get(a.dataset.csv);
    assert.match(file.response.headers.get("content-type") ?? "", /^text\/csv/);
    assert.equal(file.body, await fs.readFile("public" + a.dataset.csv, "utf8"));
    report.checks.push(`Verified the public CSV and Dataset for ${a.route}.`);
  }
  for (const dimension of ['width','height']) assert.match(meta(body, 'og:image:' + dimension, 'property'), /^[1-9]\d*$/, a.route);
  if (a.eyebrow === 'Job titles') {
    assert.ok(home.includes(`href="${a.route}"`) && assistantGuide.includes(canonicalOrigin + a.route), a.route);
    const jobs = [...body.matchAll(/href="(\/jobs\/role\/[a-z-]+)"/g)].map(m => m[1]);
    assert.ok(new Set(jobs).size >= 3, a.route + ' compares at least three roles');
    assert.match(body, /<a href="https:\/\/(?!www\.ezjobs\.company)/, a.route + ' includes an external reference');
  }
  const faq = graph.find((item) => item['@type'] === 'FAQPage');
  for (const { name, acceptedAnswer } of faq.mainEntity) assert.ok(page.includes(name) && page.includes(acceptedAnswer.text), name);
  assert.ok(index.body.includes(`href="${a.route}"`) && sitemap.body.includes(`<loc>${canonicalOrigin + a.route}</loc><lastmod>${a.modified ?? a.date}</lastmod>`), a.route);
  assert.equal(landingPage(a.route), a.route);
  for (const [, href] of body.matchAll(/href="(\/[^"#?]*)/g)) if (href.startsWith('/guides/')) links.add(href);
}
report.checks.push(`${answers.length} answer pages match their visible questions, schema, sitemap dates and tracking.`);
const examples = [...documents.get('/guides/job-search-alerts').matchAll(/href="(\/\?q=[^"]+)" rel="nofollow"/g)]
  .map(([, href]) => Object.fromEntries(new URL(href.replaceAll('&amp;', '&'), canonicalOrigin).searchParams));
const firstSearch = {q: 'data analyst', work: 'Remote', posted: '7'};
assert.deepEqual(examples, [firstSearch, {...firstSearch, industry: 'all'}, {...firstSearch, industry: 'all', q: '"data analyst" -senior'}]);
assert.ok(documents.get('/guides/cv-keywords').includes('href="/auto-apply"'));
report.checks.push('Three public searches keep a seven-day window and do not subscribe visitors. The CV guide links to Auto Apply.');
const checklistPath = '/guides/remote-job-checklist', checklist = documents.get(checklistPath);
const worksheet = '/guide-assets/remote-job-worksheet.pdf';
assert.ok(study.includes(`href="${checklistPath}"`) && home.includes(`href="${checklistPath}"`));
assert.ok(checklist.includes(`href="${worksheet}" type="application/pdf" download`));
assert.equal((checklist.match(/class="remote-row" data-question=/g) ?? []).length, 4);
const pdf = await fetch(origin + worksheet, {signal: AbortSignal.timeout(20000)});
assert.equal(pdf.status, 200);
assert.match(pdf.headers.get('content-type') ?? '', /^application\/pdf/);
assert.deepEqual(Buffer.from(await pdf.arrayBuffer()), await fs.readFile('public' + worksheet));
report.checks.push('The remote job checklist links to the published fillable worksheet and includes all four checks without JavaScript.');
for (const guide of manifest.guides) {
  const date = guide.modified ?? manifest.modified;
  assert.ok(sitemap.body.includes(`<loc>${canonicalOrigin+guide.route}</loc><lastmod>${date}</lastmod>`), 'Last modification for '+guide.route);
}
// Check the response itself. Crawlers and readers with scripts disabled get the
// same sections, references, questions and publication dates as the JSON-LD.
const graphOf = html => JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])['@graph'];
const collection = graphOf(index.body).find(item => item['@type'] === 'CollectionPage');
const indexPaths = [...new Set([...index.body.matchAll(/href="(\/guides\/[^"]+)"/g)].map(match => match[1]))];
assert.equal(collection['@id'], canonicalOrigin + '/guides');
assert.equal(collection.mainEntity.numberOfItems, documents.size);
assert.equal(indexPaths.length, documents.size);
assert.deepEqual(collection.hasPart.map(item => item.url), indexPaths.map(path => canonicalOrigin + path));
assert.deepEqual(collection.mainEntity.itemListElement.map(item => [item.position, item.url]),
  indexPaths.map((path, i) => [i + 1, canonicalOrigin + path]));
const roleGuides = answers.filter(a => a.eyebrow === 'Job titles');
// Compare every JSON-LD block, including anything added by the host. This
// avoids submitting an identical release to the external validator twice.
if (process.argv.includes('--compare-build')) {
  const markup = body => Array.from(body.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi), m => m[1]);
  for (const [route, html] of documents) {
    const source = markup(await fs.readFile('dist' + route + '.html', 'utf8'));
    assert.ok(source.length, 'Missing build JSON-LD for ' + route);
    assert.deepEqual(markup(html), source, 'Published JSON-LD differs from build for ' + route);
  }
  report.checks.push(`All ${documents.size} guides match the build's JSON-LD byte for byte.`);
}
for (const [route, html] of documents) {
  const graph = graphOf(html), url = canonicalOrigin + route;
  const article = graph.find(item => item['@type'] === 'Article');
  const entry = collection.hasPart.find(item => item.url === url);
  assert.equal(entry['@id'], article['@id']);
  assert.equal(entry.headline, article.headline);
  assert.equal(article.url, url);
  assert.equal(article.isPartOf['@id'], collection['@id']);
  assert.equal(article.isAccessibleForFree, true);
  assert.equal(article.datePublished, meta(html, 'article:published_time', 'property'));
  assert.equal(article.dateModified, meta(html, 'article:modified_time', 'property'));
  const nodes = parseDocument(html).children;
  const ids = DomUtils.findAll(node => Boolean(node.attribs.id), nodes).map(node => node.attribs.id);
  assert.equal(ids.length, new Set(ids).size, 'Unique HTML IDs on ' + route);
  const byClass = name => DomUtils.getElementsByClassName(name, nodes)[0];
  assert.equal(article.abstract, DomUtils.textContent(byClass('guide-standfirst')).trim(), route);
  const times = DomUtils.getElementsByTagName('time', byClass('guide-byline').children);
  for (const date of [article.datePublished, article.dateModified])
    assert.ok(times.some(t => t.attribs.datetime === date), route + ' byline ' + date);
  const links = DomUtils.getElementsByTagName('a', byClass('guide-prose').children).map(a => a.attribs.href);
  for (const href of article.citation ?? []) assert.ok(links.includes(href), route + ' source ' + href);
  const toc = DomUtils.getElementsByTagName('a', byClass('guide-toc').children);
  const faq = graph.find(item => item['@type'] === 'FAQPage');
  if (faq) assert.ok(ids.includes(new URL(faq.url).hash.slice(1)), 'Missing FAQ target ' + route);
  assert.deepEqual(article.articleSection, article.hasPart.map(item => item.name));
  for (const part of [...article.hasPart, ...(faq?.mainEntity ?? [])]) {
    const hash = new URL(part.url).hash;
    assert.equal(part.url, url + hash);
    assert.ok(toc.some(link => link.attribs.href === hash && DomUtils.textContent(link) === part.name), part.name);
    const node = DomUtils.getElementById(hash.slice(1), nodes);
    assert.ok(node && DomUtils.textContent(node).includes(part.name), part.url);
    if (part.acceptedAnswer) assert.equal(part.acceptedAnswer.url, part.url);
  }
  if (roleGuides.some(g => g.route === route)) {
    assert.ok(article.citation.length && article.mentions.length >= 3);
    for (const item of article.mentions) assert.ok(links.includes(new URL(item.url).pathname), item.url);
    for (const other of roleGuides) if (route !== other.route) assert.ok(html.includes(`href="${other.route}"`));
  }
  if (!report.pages.some(page => page.url === origin + route)) {
    const title = DomUtils.textContent(DomUtils.getElementsByTagName('title', nodes)[0]);
    report.pages.push({ url: origin + route, status: 200, title, titleCharacters: title.length,
      descriptionCharacters: article.description.length, h1: article.headline, canonical: article.url,
      schemas: graph.map(item => item['@type']) });
  }
}
report.checks.push(`All ${documents.size} guides match the index order, accessible sections, dates, FAQ links and cited documents.`);
const robots=await get('/robots.txt');assert.match(robots.response.headers.get('content-type')||'',/text\/plain/);checkSearchRules(robots.body);
report.checks.push('Both sitemaps, public search access, private routes and separate training rules checked.');
for(const resource of resources){const r=await fetch(origin+resource,{signal:AbortSignal.timeout(20000)});assert.equal(r.status,200,resource);assert.match(r.headers.get('content-type')||'',/^image\//);report.images.push({path:resource,status:r.status});await r.arrayBuffer()}
for (const body of [index.body, ...documents.values()]) {
  for (const [, href] of body.matchAll(/href="(\/jobs[^"?#]*)"/g))
    assert.ok(guideJobs.includes(href), "Add the linked job list to guideJobs.json " + href);
}
for(const route of links){if(documents.has(route))continue;const r=await fetch(origin+route,{method:'HEAD',signal:AbortSignal.timeout(20000)});assert.equal(r.status,200,route);report.internalLinks.push({path:route,status:r.status})}
for(const route of ['/map','/login','/tracker','/pricing']){const {body}=await get(route);assert.ok(body.includes('id="root"'));assert.ok(!body.includes('<div class="guide-prose">'));}report.checks.push('Map, login, tracker and pricing still return their app shell. Browser/account/checkout checks are recorded separately.');
await fs.mkdir('test-results/seo',{recursive:true});const file=`test-results/seo/${origin.includes('127.0.0.1')||origin.includes('localhost')?'local':'production'}-source-verification.json`;await fs.writeFile(file,JSON.stringify(report,null,2));console.log(JSON.stringify({origin,pages:report.pages.length,checks:report.checks,images:report.images.length,brokenLinks:0,report:file},null,2));
