import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run=promisify(execFile);
const {guides}=JSON.parse(await fs.readFile('content/guides/manifest.json','utf8'));
const results=[];
for(let at=0;at<guides.length;at+=3){
 const batch=await Promise.all(guides.slice(at,at+3).map(async g=>{
  const input=process.env.SEO_ORIGIN?`url=${process.env.SEO_ORIGIN.replace(/\/$/,'')+g.route}`:`html@dist${g.route}.html`;
  const {stdout}=await run('curl',['-fsS','--max-time','45','--data-urlencode',input,'https://validator.schema.org/validate'],{maxBuffer:4*1024*1024});
  const response=JSON.parse(stdout.replace(/^\)\]\}'\s*/,''));
  const result={route:g.route,errors:response.totalNumErrors,warnings:response.totalNumWarnings,types:response.tripleGroups?.map(g=>g.type),fetchError:response.fetchError||null};
  if(result.fetchError||result.errors!==0||!['Article','FAQPage','BreadcrumbList'].every(t=>result.types?.includes(t)))throw Error(JSON.stringify(result));
  return result;
 }));results.push(...batch);
}
await fs.mkdir('test-results/seo',{recursive:true});const label=process.env.SEO_ORIGIN?'production':'local';await fs.writeFile(`test-results/seo/${label}-schema-validator.json`,JSON.stringify({validator:'https://validator.schema.org/',at:new Date().toISOString(),results},null,2));console.log(JSON.stringify(results,null,2));
