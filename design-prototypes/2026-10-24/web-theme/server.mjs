import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const project=path.resolve(here,'../../..');
const dist=path.join(project,'dist');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.mp4':'video/mp4','.webm':'video/webm','.json':'application/json','.ico':'image/x-icon'};
const cache=new Map();
const reviewRoles=JSON.parse(await fs.readFile(path.join(here,'review-roles.json'),'utf8'));

http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost');
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'This theme preview does not change live accounts.'}));return}
 if(u.pathname==='/api/map-config'){res.writeHead(200,{'Content-Type':'application/json'});res.end('{"engine":"maplibre"}');return}
 if(u.pathname==='/api/catalogue'&&(u.searchParams.has('id')||u.searchParams.has('ids'))){
  const raw=u.searchParams.get('ids');let ids=[];try{ids=raw?JSON.parse(raw):[u.searchParams.get('id')]}catch{}
  if(Array.isArray(ids)&&ids.some(id=>String(id).startsWith('greenhouse-ezreview-'))){
   const fixtures=reviewRoles.filter(r=>ids.includes(r.id));const real=ids.filter(id=>!String(id).startsWith('greenhouse-ezreview-'));
   let data=fixtures;if(real.length){const q=new URLSearchParams({ids:JSON.stringify(real)});const upstream=await fetch('https://www.ezjobs.company/api/catalogue?'+q,{signal:AbortSignal.timeout(20000)});if(upstream.ok)data=[...data,...await upstream.json()]}
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(raw?data:(data[0]||null)));return
  }
 }
 if(['/api/catalogue','/api/logo'].includes(u.pathname)){
  const key=u.pathname+u.search;let item=cache.get(key);
  if(!item||Date.now()-item.at>120000){const r=await fetch('https://www.ezjobs.company'+key,{signal:AbortSignal.timeout(20000)});item={status:r.status,type:r.headers.get('content-type'),data:Buffer.from(await r.arrayBuffer()),at:Date.now()};if(r.ok){if(cache.size>300)cache.delete(cache.keys().next().value);cache.set(key,item)}}
  res.writeHead(item.status,{'Content-Type':item.type||'application/json','Cache-Control':'private,max-age=60'});res.end(item.data);return
 }
 if(u.pathname.startsWith('/api/')){res.writeHead(403,{'Content-Type':'application/json'});res.end('{"error":"Account operations are not connected in this design preview."}');return}
 let root=dist,route=decodeURIComponent(u.pathname);
 if(route.startsWith('/__review/')){root=here;route=route.slice(9)}
 if(['/ezjobs-mark.svg','/favicon-mascot.svg','/favicon.svg'].includes(route)){root=path.resolve(here,'../assets');route='/ezjobs-e.svg'}
 const file=path.resolve(root,'.'+route);if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return}
 let data,type;
 try{data=await fs.readFile(file);type=mime[path.extname(file)]||'application/octet-stream'}catch{data=await fs.readFile(path.join(dist,'index.html'));type='text/html'}
 if(type==='text/html')data=String(data).replace('<head>','<head><meta name="robots" content="noindex,nofollow"><script src="/__review/bootstrap.js"></script>').replace('</head>','<link rel="stylesheet" href="/__review/theme.css"></head>');
 res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});res.end(data)
 }catch(e){res.writeHead(502,{'Content-Type':'text/plain'});res.end('The local theme preview could not load. Please retry.')}}).listen(4189,'127.0.0.1',()=>console.log('Existing EzJobs web, theme preview: http://127.0.0.1:4189/map'));
