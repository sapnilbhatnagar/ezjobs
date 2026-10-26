// Only the isolated mobile preview can update this local guest workspace.
const allowedOrigin='http://127.0.0.1:4188';
fetch('/__review/review-roles.json').then(r=>r.json()).then(roles=>{
 const ids=new Set(roles.map(r=>r.id));
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}};
 window.addEventListener('message',e=>{
  if(e.origin!==allowedOrigin||e.source!==parent||e.data?.type!=='ezjobs-review-handoff'||!Array.isArray(e.data.items))return;
  const updates=e.data.items.slice(0,50).filter(r=>ids.has(r.id)&&typeof r.saved==='boolean'&&['top','later','interested'].includes(r.priority));
  const saved=new Set(read('ezjobs.saved',[])),priorities=read('ezjobs.priorities',{}),applications=read('ezjobs.applications',[]);
  const now=new Date().toISOString();
  for(const r of updates){r.saved?saved.add(r.id):saved.delete(r.id);priorities[r.id]=r.priority;
   if(r.priority==='top'&&!applications.some(a=>a.jobId===r.id))applications.push({jobId:r.id,stage:'Prioritised',createdAt:now,updatedAt:now,appliedAt:null,nextStep:'Review the role and prepare my application on web',followUp:'',notes:'',events:[{at:now,text:'Prioritised from the mobile design review'}]});
  }
  try{localStorage.setItem('ezjobs.saved',JSON.stringify([...saved]));localStorage.setItem('ezjobs.priorities',JSON.stringify(priorities));localStorage.setItem('ezjobs.applications',JSON.stringify(applications));parent.postMessage({type:'ezjobs-review-saved',count:updates.length},allowedOrigin)}catch{parent.postMessage({type:'ezjobs-review-storage-error'},allowedOrigin)}
 });
 parent.postMessage({type:'ezjobs-review-ready'},allowedOrigin);
});
