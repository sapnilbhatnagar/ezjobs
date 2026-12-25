import postcss from 'postcss';
import { guideHeader, guideHeaderState } from './guideHeader.ts';
import { nightTheme } from '../nightTheme.ts';
import { nightColour } from '../../src/lib/nightColours.ts';
import { themeScript } from '../../shared/theme.ts';
import { studyCounts, studyPath, studyTitle, studyDate } from '../../shared/workPatterns.ts';
import { buildAbout } from "./build-about.mjs";
import { organization } from "../../src/lib/about.ts";
import { frame } from "../../server/discovery.ts";
import { defaultPalette, workspacePalettes } from '../../src/lib/workspacePalettes.ts';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const source = path.join(root, 'content/guides');
const output = path.join(root, 'dist');
const origin = 'https://www.ezjobs.company';
const brand = workspacePalettes.find(p => p.id === defaultPalette);
const brandStyle = `<style>:root{--workspace-fill:${brand.fill};--workspace-soft:${brand.soft};--workspace-ink:${brand.ink};--workspace-on:${brand.on}}:root[data-theme=night]{--workspace-soft:${nightColour(brand.soft, 'surface')};--workspace-ink:${nightColour(brand.ink, 'text')}}</style>`;
const manifest = JSON.parse(await fs.readFile(path.join(source, 'manifest.json'), 'utf8'));
const guides = manifest.guides;
const londonJobs = '/jobs/united-kingdom/london';
const londonMap = '/map?focus=london';
let analyticsAssets = '<script type="module" src="/src/guideAnalytics.tsx"></script>';
if (!process.argv.includes('--dev')) {
  const build = JSON.parse(await fs.readFile(path.join(output, '.vite/manifest.json'), 'utf8'));
  await buildAbout(output, build, escape);
  const entry = build['src/guideAnalytics.tsx'];
  if (!entry) throw new Error('Missing guide analytics entry');
  const styles = new Set();
  const modules = new Set();
  function visit(chunk) {
    if (modules.has(chunk.file)) return;
    modules.add(chunk.file);
    for (const name of chunk.imports ?? []) visit(build[name]);
    for (const css of chunk.css ?? []) styles.add(css);
  }
  // Start the shared header and its styles together on server-rendered job pages.
  const app = build['index.html'];
  visit(app);
  const initialStyles = new Set(styles);
  const list = build['src/pages/JobList.tsx'];
  visit(list);
  // The app shell also serves Admin and Tracker. Start the largest list
  // chunks early only on / and leave stylesheet ordering to Vite.
  const early = [list, ...list.imports.map(key => build[key])
    .filter(chunk => ['ProductControls', 'icons', 'queryIntent'].includes(chunk.name))];
  const hints = [
    ...early.map(chunk => `<link rel="modulepreload" crossorigin href="/${chunk.file}">`),
    ...[...styles].filter(file => !initialStyles.has(file))
      .map(file => `<link rel="preload" as="style" crossorigin href="/${file}">`),
  ].join('');
  const home = path.join(output, 'index.html');
  const document = await fs.readFile(home, 'utf8');
  await fs.writeFile(home, document.replace('<!-- job-list-hints -->',
    `<script>if(location.pathname==="/")document.head.insertAdjacentHTML("beforeend",'${hints}')</script>`));
  await fs.appendFile(path.join(output,'directory.css'),`\n:root{--workspace-fill:${brand.fill};--workspace-on:${brand.on};--workspace-ink:${brand.ink}}\n`);
  const links = (files,rel) => [...files].map(file =>
    `document.head.append(Object.assign(document.createElement('link'),{rel:'${rel}',href:'/${file}'}));`
  ).join('\n');
  await fs.writeFile(path.join(output,'directory-app.js'),
    [links(initialStyles,'stylesheet'),links(modules,'modulepreload'),`import('/${app.file}');`].join('\n'));
  styles.clear();
  modules.clear();
  visit(entry);
  analyticsAssets = [...styles].map(file => `<link rel="stylesheet" href="/${file}">`).join('') + `<script type="module" src="/${entry.file}"></script>`;
}
// These two sheets are served as they are, so they get their night values here.
if (!process.argv.includes('--dev')) for (const file of ['directory.css', 'guide-assets/guides.css']) {
  const sheet = path.join(output, file), css = await fs.readFile(sheet, 'utf8');
  await fs.writeFile(sheet, (await postcss([nightTheme]).process(css, { from: sheet })).css);
}
const jsonLd = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
const absolute = (route) => new URL(route, origin).href;
function head({title, description, route, image}) {
  const imageUrl = absolute(image.src);
  return `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#ffffff">${themeScript}${guideHeaderState}<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}"><link rel="canonical" href="${absolute(route)}">
<meta property="og:type" content="${route === '/guides' ? 'website' : 'article'}"><meta property="og:site_name" content="EzJobs"><meta property="og:locale" content="en_GB"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${absolute(route)}"><meta property="og:image" content="${imageUrl}"><meta property="og:image:alt" content="${escape(image.alt)}"><meta property="og:image:width" content="${image.width}"><meta property="og:image:height" content="${image.height}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escape(title)}"><meta name="twitter:description" content="${escape(description)}"><meta name="twitter:image" content="${imageUrl}"><meta name="twitter:image:alt" content="${escape(image.alt)}">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=gold-2"><link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png?v=gold-2"><link rel="icon" sizes="any" href="/ezjobs-mark.svg?v=gold-2" type="image/svg+xml"><link rel="preload" href="/fonts/admin/geist.woff2" as="font" type="font/woff2" crossorigin>${brandStyle}<link rel="stylesheet" href="/guide-assets/guides.css?v=gold-2">${analyticsAssets}`;
}
const navigation = () => `<a class="guide-skip" href="#main">Skip to content</a>${guideHeader}`;
function footer() { return `<footer class="guide-footer"><a class="guide-brand" href="/" aria-label="EzJobs home"><img src="/ezjobs-mark.svg?v=gold-2" width="30" height="30" alt="" style="display:inline-block;vertical-align:-8px;margin-right:9px;border-radius:8px">EzJobs</a><nav aria-label="Footer navigation"><a href="/guides">All guides</a><a href="/">Job List</a><a href="/map">Job Maps</a><a href="/tracker">Job Tracker</a><a href="/auto-apply">Auto Apply</a><a href="/jobs">Directory</a><a href="/pricing">Pricing</a><a href="/login">Your account</a><a href="/privacy">Privacy and cookies</a></nav></footer>`; }
function breadcrumbs(items) { return `<nav class="guide-breadcrumbs" aria-label="Breadcrumb"><ol>${items.map(([name,url],i)=>`<li>${i?'<span aria-hidden="true">/</span>':''}${url?`<a href="${escape(url)}">${escape(name)}</a>`:`<span aria-current="page">${escape(name)}</span>`}</li>`).join('')}</ol></nav>`; }
function breadcrumbSchema(items) { return { '@type':'BreadcrumbList', itemListElement: items.map(([name,url],i)=>({ '@type':'ListItem', position:i+1, name, item:absolute(url) })) }; }
function imageTag(image, {hero=false, index=false}={}) { return `<img src="${image.src}" srcset="${image.thumbnail} 640w, ${image.src} ${image.width}w" sizes="${index?'(max-width:700px) calc(100vw - 40px), (max-width:1000px) 45vw, 370px':'(max-width:700px) calc(100vw - 40px), 1120px'}" width="${image.width}" height="${image.height}" alt="${escape(image.alt)}" decoding="async" ${hero?'fetchpriority="high"':'loading="lazy"'}>`; }
function card(g, featured=false) { return `<article class="guide-card ${featured?'guide-card-featured':''}"><a class="guide-card-image" href="${g.route}" tabindex="-1" aria-hidden="true">${imageTag(g.image,{index:true,hero:featured})}</a><div class="guide-card-copy"><span class="guide-eyebrow">${featured?'Visa sponsorship':'London guide'}</span><h2><a href="${g.route}">${escape(g.indexTitle)}</a></h2><p>${escape(g.summary)}</p><a class="guide-read" href="${g.route}">Read guide<span class="guide-sr-only">: ${escape(g.indexTitle)}</span></a></div></article>`; }
if (!guides.length || new Set(guides.map(g=>g.route)).size !== guides.length) throw Error('Each guide must have a distinct route.');
await fs.mkdir(path.join(output, 'guides'), {recursive:true});
for (const g of guides) {
  for (const key of ['title','titleTag','description','standfirst','bodyFile','image','cta','faq','related']) if (!g[key]) throw Error(`Missing ${key}: ${g.route}`);
  if (!/^\/guides\/[a-z0-9-]+$/.test(g.route) || g.faq.length < 1 || g.related.length < 2) throw Error(`Incomplete guide: ${g.route}`);
  await fs.access(path.join(root,'public',g.image.src));
  let body = await fs.readFile(path.join(source,g.bodyFile),'utf8');
  // Localise the supplied articles’ inline map links without changing their prose.
  body = body.replaceAll('href="/map"', `href="${londonMap}"`);
  const destination = g.ctaHref ?? londonMap;
  const note = g.route === '/guides/visa-sponsorship-jobs-london'
    ? '<p class="guide-standfirst" id="sponsor-note"><strong>A sponsor licence does not guarantee sponsorship for a role.</strong> Check the employer’s posting and the <a href="https://www.gov.uk/skilled-worker-visa/your-job">current Skilled Worker requirements on GOV.UK</a>.</p>'
    : destination === londonMap
      ? '<p>The map opens across London. Some pins are approximate, so check the employer’s posting for the exact location.</p>'
      : '';
  let heading=0; const sections=[];
  body=body.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g,(_,attrs,label)=>{const existing=attrs.match(/id="([^"]+)"/)?.[1];const id=existing||`section-${++heading}`;sections.push({id,label});return `<h2${attrs}${existing?'':` id="${id}"`}>${label}</h2>`});
  const articleSchema = { '@type':'Article', '@id':absolute(g.route)+'#article', mainEntityOfPage:absolute(g.route), headline:g.title, description:g.description, image:{'@type':'ImageObject',url:absolute(g.image.src),width:g.image.width,height:g.image.height,caption:g.image.caption}, author:{'@type':'Organization',name:'EzJobs',url:origin+'/'}, publisher:{'@id':organization['@id']}, datePublished:g.published||manifest.published, dateModified:g.modified||manifest.modified, inLanguage:'en-GB' };
  const faqSchema = { '@type':'FAQPage', '@id':absolute(g.route)+'#faq', mainEntity:g.faq.map(f=>({'@type':'Question',name:f.question,acceptedAnswer:{'@type':'Answer',text:f.answer}})) };
  const schema = { '@context':'https://schema.org', '@graph':[organization,articleSchema,faqSchema,breadcrumbSchema([['Home','/'],['Guides','/guides'],[g.title,g.route]])] };
  const toc=`<aside class="guide-toc"><details open><summary>In this guide</summary><ol>${sections.map(s=>`<li><a href="#${s.id}">${s.label}</a></li>`).join('')}</ol></details><a class="guide-button" href="${londonJobs}">Browse London jobs</a></aside>`;
  const published = g.published || manifest.published;
  const modified = g.modified || manifest.modified;
  const bylineDate = date => `<time datetime="${date}">${new Date(date).toLocaleDateString('en-GB', {dateStyle:'long',timeZone:'UTC'})}</time>`;
  const html=`<!doctype html><html lang="en-GB"><head>${head({title:g.titleTag,description:g.description,route:g.route,image:g.image})}<meta property="article:published_time" content="${g.published||manifest.published}"><meta property="article:modified_time" content="${g.modified||manifest.modified}"><script type="application/ld+json">${jsonLd(schema)}</script></head><body>${navigation()}<main id="main" class="guide-page">${breadcrumbs([['Home','/'],['Guides','/guides'],[g.title,null]])}<article><header class="guide-hero"><p class="guide-eyebrow">The EzJobs guides</p><h1>${escape(g.title)}</h1><p class="guide-standfirst">${escape(g.standfirst)}</p><div class="guide-byline"><span>By EzJobs</span>${bylineDate(published)}${modified!==published?`<span>Updated ${bylineDate(modified)}</span>`:''}</div></header><figure class="guide-photo">${imageTag(g.image,{hero:true})}<figcaption>${escape(g.image.caption)}</figcaption></figure><div class="guide-reading-layout"><div>${note}<div class="guide-prose">${body}</div><div class="guide-cta"><a class="guide-button" href="${escape(destination)}"${g.route === '/guides/visa-sponsorship-jobs-london' ? ' aria-describedby="sponsor-note"' : ''}>${escape(g.cta)}</a><a class="guide-text-link" href="${londonJobs}">All London jobs</a></div><section class="guide-related" aria-labelledby="related-title"><h2 id="related-title">Read next</h2><ul>${g.related.map(r=>`<li><a href="${r.route}">${escape(r.title)}</a></li>`).join('')}</ul></section></div>${toc}</div></article></main>${footer()}${g.sourceFolder?'<script src="/guide-assets/guide-tools.js" defer></script>':''}</body></html>`;
  await fs.writeFile(path.join(output,g.route+'.html'),html);
}
const answers = JSON.parse(await fs.readFile(path.join(source, 'answers.json'), 'utf8'));
const indexDescription=`Compare job titles, find open roles and check work visa requirements. Explore ${guides.length + answers.length + 1} guides to job hunting, career choices and London employers.`;
const description = "EzJobs reviewed 1,448 UK listings from 620 employers. See how many had a remote, hybrid or on-site label and how to check the 663 roles without one.";
const total = studyCounts.reduce((sum, [, count]) => sum + count, 0);
if (total !== 1448) throw Error("Review the UK study sample");
const rows = studyCounts.map(([label, count]) => {
  const share = (100 * count / total).toFixed(1);
  return `<tr><td>${label}</td><td>${count}</td><td>${share}%<span class="study-bar" style="width:${share}%" aria-hidden="true"></span></td></tr>`;
}).join("");
const study = (await fs.readFile(path.join(source, "uk-job-work-patterns.html"), "utf8")).replace("{{rows}}", rows);
const chart = { src: "/guide-assets/uk-work-patterns.png", width: 1200, height: 630,
  alt: "Of 1,448 UK jobs, 663 had no work pattern label, 455 were hybrid, 175 remote and 155 on-site." };
const studySchema = {
  "@context": "https://schema.org",
  "@graph": [organization, {
    "@type": "Article", headline: studyTitle, image: absolute(chart.src), description, datePublished: studyDate,
    author: { "@id": organization["@id"] }, mainEntityOfPage: absolute(studyPath),
  }, breadcrumbSchema([["Home", "/"], ["Guides", "/guides"], [studyTitle, studyPath]])],
};
await fs.writeFile(path.join(output, studyPath + ".html"), `<!doctype html><html lang="en-GB"><head>
${head({title: studyTitle + " | EzJobs", description, route: studyPath, image: chart})}
<script type="application/ld+json">${jsonLd(studySchema)}</script></head><body>${navigation()}
<main class="guide-page" id="main">${breadcrumbs([["Home", "/"], ["Guides", "/guides"], ["UK work patterns", null]])}
<article>${study}</article></main>${footer()}</body></html>`);
// Pages that answer one question for any reader, not only in London.
for (const a of answers) {
  let body = await fs.readFile(path.join(source, a.bodyFile), 'utf8');
  for (const [name, value] of Object.entries(a.values)) if (!value) throw Error(`Missing ${name}: ${a.route}`); else body = body.replaceAll(`{{${name}}}`, escape(value));
  if (body.includes('{{')) throw Error(`Unfilled value: ${a.route}`);
  const image = a.image ?? { src: '/og-image.jpg', width: 1200, height: 630, alt: 'EzJobs' };
  const faq = a.faq.map(([question, answer]) => `<h3>${escape(question)}</h3><p>${escape(answer)}</p>`).join('');
  const schema = { '@context': 'https://schema.org', '@graph': [organization,
    { '@type': 'Article', '@id': absolute(a.route) + '#article', headline: a.title, description: a.description, image: absolute(image.src), inLanguage: "en-GB", datePublished: a.date, dateModified: a.modified ?? a.date, author: { '@id': organization['@id'] }, publisher: { '@id': organization['@id'] }, mainEntityOfPage: absolute(a.route) },
    { '@type': 'FAQPage', '@id': absolute(a.route) + '#faq', mainEntity: a.faq.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) },
    breadcrumbSchema([['Home', '/'], ['Guides', '/guides'], [a.title, a.route]])] };
  await fs.writeFile(path.join(output, a.route + '.html'), `<!doctype html><html lang="en-GB"><head>
${head({ title: a.titleTag, description: a.description, route: a.route, image })}
<meta property="article:published_time" content="${a.date}"><meta property="article:modified_time" content="${a.modified ?? a.date}">
<script type="application/ld+json">${jsonLd(schema)}</script></head><body>${navigation()}
<main class="guide-page" id="main">${breadcrumbs([['Home', '/'], ['Guides', '/guides'], [a.indexTitle, null]])}
<article><header class="guide-hero"><p class="guide-eyebrow">${escape(a.eyebrow)}</p><h1>${escape(a.title)}</h1><p class="guide-standfirst">${escape(a.standfirst)}</p>
<div class="guide-byline"><span>By EzJobs</span><time datetime="${a.modified ?? a.date}">${new Date(a.modified ?? a.date).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' })}</time></div></header>
<div class="guide-reading-layout"><div class="guide-prose">${body}<h2 id="questions">Common questions</h2>${faq}</div>
<aside class="guide-toc"><a class="guide-button" href="${a.cta[1]}">${escape(a.cta[0])}</a>${a.links.map(([label, to]) => `<p><a href="${to}">${escape(label)}</a></p>`).join('')}</aside></div></article></main>${footer()}</body></html>`);
}
const indexSchema={'@context':'https://schema.org','@graph':[organization,breadcrumbSchema([['Home','/'],['Guides','/guides']]),{'@type':'CollectionPage',name:'Job search guides',url:origin+'/guides',description:indexDescription,hasPart:[...guides,{title:studyTitle,route:studyPath},...answers].map(g=>({'@type':'Article',headline:g.title,url:absolute(g.route)}))}]};
const comparisons = answers.filter(a => a.eyebrow === 'Job titles');
const searchGuides = answers.filter(a => !comparisons.includes(a));
const indexLink = a => `<li><a href="${a.route}">${escape(a.indexTitle)}</a></li>`;
await fs.writeFile(path.join(output,'guides.html'),`<!doctype html><html lang="en-GB"><head>
${head({title:'Job search guides, job titles and work visas | EzJobs',description:indexDescription,route:'/guides',image:guides[0].image})}
<script type="application/ld+json">${jsonLd(indexSchema)}</script></head><body>${navigation()}
<main id="main" class="guide-page">${breadcrumbs([['Home','/'],['Guides',null]])}
<header class="guide-index-hero"><h1>Job search guides</h1><p>${escape(indexDescription)}</p></header>
<div class="guide-topics">
<section><h2>Compare job titles</h2><ul>${comparisons.map(indexLink).join('')}</ul></section>
<section><h2>Job search and visas</h2><ul>${searchGuides.map(indexLink).join('')}</ul></section>
<section><h2>Working in the UK</h2><ul>
<li><a href="${studyPath}">${studyTitle}</a></li>
<li><a href="/jobs/united-kingdom">Jobs across the UK</a></li>
<li><a href="${londonJobs}">Current jobs in London</a></li>
<li><a href="${londonMap}">London employers on Job Maps</a></li></ul></section></div>
<section class="guide-card-grid" aria-label="London and startup guides">${guides.map((g,i)=>card(g,i===0)).join('')}</section></main>${footer()}</body></html>`);
const urls=['/','/map','/about','/pricing','/auto-apply','/mcp','/jobs','/guides',studyPath,...answers.map(a=>a.route),...guides.map(g=>g.route)];
const modifiedByPath = new Map(guides.map(g => [g.route, g.modified ?? manifest.modified]));
modifiedByPath.set(studyPath, studyDate);
for (const a of answers) modifiedByPath.set(a.route, a.modified ?? a.date);
modifiedByPath.set("/guides", [...modifiedByPath.values()].sort().at(-1));
// Last substantive edits to these documents, independent of the build clock.
modifiedByPath.set("/", "2026-12-25");
modifiedByPath.set("/auto-apply", "2026-12-25");
modifiedByPath.set("/pricing", "2026-12-25");
modifiedByPath.set("/about", "2026-12-25");
modifiedByPath.set("/map", "2026-12-21");
const sourceUrls = urls.map(route => {
  const date = modifiedByPath.get(route);
  return `  <url><loc>${absolute(route)}</loc>${date ? "<lastmod>" + date + "</lastmod>" : ""}</url>`;
});
await fs.writeFile(path.join(output, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  sourceUrls.join("\n") + '\n</urlset>\n');
// Search engines and the crawlers behind ChatGPT, Claude and Perplexity answers follow the first group, which leaves every
// public page open. A crawler named below reads only its own group, so that group repeats the private paths. /role/ holds
// previews that no search engine should list. Job pages close within weeks: crawlers that train models read the lists and
// guides instead, and a link database reads the main pages. vercel.json sends the older ones here from the rest. Crawlers that
// fetch the whole site in a night also skip the numbered pages of a list, which once used up the free daily allowance.
const privatePaths=['/api/','/admin','/account','/tracker',...['city','country','job','q','employer'].map(k=>'/?*'+k+'=')];
const group=(agents,allow,disallow,delay)=>[...agents.map(a=>'User-agent: '+a),...allow.map(p=>'Allow: '+p),...disallow.map(p=>'Disallow: '+p),...(delay?['Crawl-delay: '+delay]:[])].join('\n'), numbered='/jobs/*/page/';
await fs.writeFile(path.join(output,'robots.txt'),[
  group(['*'],['/','/guides','/guides/'],['/role/',...privatePaths]),
  group(['GPTBot','ClaudeBot','meta-externalagent'],['/','/guides','/guides/'],['/job/','/role/',numbered,...privatePaths],30),
  group(['meta-webindexer','ShapBot'],['/','/guides','/guides/'],['/role/',numbered,...privatePaths]),
  group(['AhrefsBot'],['/$','/about$','/guides','/jobs$'],['/']),
  `Sitemap: ${origin}/sitemap.xml\nSitemap: ${origin}/jobs-sitemap.xml\n`,
].join('\n\n'));
console.log(`Built /guides, ${guides.length} London guides, the UK study, ${answers.length} answers, sitemap.xml and robots.txt.`);
// Vercel serves this with status 404 for every address nothing else answers, so a made-up address
// never reads as another copy of the homepage.
const lost = "This page does not exist, or it has moved. Search current jobs or start from one of these pages.";
await fs.writeFile(path.join(output, '404.html'), frame('/', 'Page not found', lost,
  `<article><h1>Page not found</h1><p>${lost}</p><div class="links"><a href="/">Search jobs</a><a href="/auto-apply">Auto Apply</a><a href="/jobs">Directory</a><a href="/map">Job Maps</a><a href="/guides">Guides</a></div></article>`,
  { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Page not found' }, false)
  .replace(/<link rel="canonical"[^>]*>|<meta property="og:url"[^>]*>|<script type="module"[^>]*><\/script>/g, ''));
