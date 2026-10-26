// Isolated guest preview. Original compiled product modules and interaction logic are unchanged.
// Only public catalogue/logo GETs are proxied; live account writes are not part of a design review.
const originalFetch=window.fetch.bind(window);
window.fetch=(input,init={})=>{
 const method=(init.method||(input instanceof Request?input.method:'GET')).toUpperCase();
 if(!['GET','HEAD'].includes(method))return Promise.resolve(new Response(JSON.stringify({error:'Account actions are not connected in this theme preview.',message:'Account actions are not connected in this theme preview.'}),{status:403,headers:{'Content-Type':'application/json'}}));
 return originalFetch(input,init);
};
try{sessionStorage.setItem('ezjobs.globe-intro','1')}catch{}
// Review palette, chosen in the 4188 review shell and remembered for this preview origin only.
const reviewParent='http://127.0.0.1:4188',reviewPalettes=['rose','nomad','ink','iris','lagoon','fern','terracotta','plum','saffron'];
function setReviewPalette(id){if(!reviewPalettes.includes(id))return;document.documentElement.dataset.rvPalette=id;try{localStorage.setItem('ezjobs.review.palette',id)}catch{}}
try{setReviewPalette(new URLSearchParams(location.search).get('rv')||localStorage.getItem('ezjobs.review.palette')||'lagoon')}catch{document.documentElement.dataset.rvPalette='lagoon'}
window.addEventListener('message',e=>{if(e.origin===reviewParent&&e.source===window.parent&&e.data?.type==='ezjobs-review-palette')setReviewPalette(e.data.id)});
function syncPalette(){const id=document.querySelector('.workspace-playful[data-palette]')?.getAttribute('data-palette');if(id&&document.documentElement.dataset.previewPalette!==id)document.documentElement.dataset.previewPalette=id}
function polish(root){
 if(root.nodeType!==1)return;
 // Replacing only text preserves React's event handlers and the existing data contracts.
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){const n=walker.currentNode;if(/SCRIPT|STYLE/.test(n.parentElement?.tagName||''))continue;if(/Top pick|top pick/.test(n.nodeValue))n.nodeValue=n.nodeValue.replace(/Make Top pick/g,'Star').replace(/Top picks/g,'Starred').replace(/Top pick/g,'Star').replace(/top picks/g,'starred roles').replace(/top pick/g,'starred role')}
 for(const el of root.querySelectorAll('[aria-label]')){const s=el.getAttribute('aria-label');if(/Top pick/i.test(s))el.setAttribute('aria-label',s.replace(/Make Top pick:/g,'Star').replace(/Remove Top pick from/g,'Unstar').replace(/Top pick/g,'Star'))}
}
window.addEventListener('DOMContentLoaded',()=>{
 polish(document.body);syncPalette();
 const observer=new MutationObserver(records=>{observer.disconnect();syncPalette();for(const r of records){if(r.type==='characterData'){if(r.target.parentElement)polish(r.target.parentElement)}else for(const n of r.addedNodes)polish(n)}observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-palette']})});
 observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-palette']});
});
