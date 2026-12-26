import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as wait } from 'node:timers/promises';
import { guidePaths } from '../../shared/analytics.ts';
import { site } from '../../shared/marketing.ts';
import { studyPath } from '../../shared/workPatterns.ts';
const run=promisify(execFile);
const answers=JSON.parse(await fs.readFile('content/guides/answers.json','utf8'));
const datasets=new Set([studyPath,...answers.filter(a=>a.dataset).map(a=>a.route)]);
const results=[];
for(const route of guidePaths){
  if(results.length)await wait(1500);
  const input=process.env.SEO_ORIGIN?`url=${process.env.SEO_ORIGIN.replace(/\/$/,'')+route}`:`html@dist${route}.html`;
  const {stdout}=await run('curl',['-fsS','--max-time','45','--data-urlencode',input,'https://validator.schema.org/validate'],{maxBuffer:4*1024*1024});
  const body=stdout.replace(/^\)\]\}'\s*/,'').trimStart();
  if(!body.startsWith('{'))throw Error('Schema.org returned no validation result for '+route+'. Stop and retry later.');
  const response=JSON.parse(body);
  const groups=response.tripleGroups??[], types=groups.map(g=>g.type);
  const expected=['Article','BreadcrumbList'];
  if(route!==studyPath)expected.push('FAQPage');
  if(datasets.has(route)){
    expected.push('Dataset');
    // Schema.org groups the referenced Article under its Dataset.
    const data=groups.find(g=>g.type==='Dataset');
    const parent=data?.nodes?.flatMap(n=>n.nodeProperties??[]).find(p=>p.pred==='isPartOf')?.target;
    if(parent?.typeGroup==='Article'&&parent.idProperty?.value===site+route+'#article'&&!types.includes('Article'))types.push('Article');
  }
  const result={route,errors:response.totalNumErrors,warnings:response.totalNumWarnings,types,fetchError:response.fetchError||null};
  if(result.fetchError||result.errors!==0||!expected.every(t=>types.includes(t)))throw Error(JSON.stringify(result));
  results.push(result);
}
await fs.mkdir('test-results/seo',{recursive:true});const label=process.env.SEO_ORIGIN?'production':'local';await fs.writeFile(`test-results/seo/${label}-schema-validator.json`,JSON.stringify({validator:'https://validator.schema.org/',at:new Date().toISOString(),results},null,2));console.log(JSON.stringify(results,null,2));
