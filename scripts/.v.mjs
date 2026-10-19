import puppeteer from "puppeteer"; import assert from "node:assert/strict";
const b=await puppeteer.launch({headless:true,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]}); const p=await b.newPage(); await p.setViewport({width:1440,height:860});
const errs=[];p.on("pageerror",e=>errs.push(e.message));p.on("console",m=>m.type()==="error"&&errs.push(m.text().slice(0,160)));
await p.evaluateOnNewDocument(()=>sessionStorage.setItem("ezjobs.globe-intro","1"));
await p.goto("http://localhost:5181/map",{waitUntil:"networkidle2"});
await p.waitForSelector(".map-engine.ready",{timeout:30000}); await new Promise(r=>setTimeout(r,5000));
const cam=()=>p.evaluate(()=>{const m=window.__ezjobsMap;return {lng:+m.getCenter().lng.toFixed(3),z:+(m.getZoom()+1).toFixed(2),pitch:Math.round(m.getPitch())}});
console.log("city", await cam(), await p.$$eval(".company-pin",n=>n.length), await p.$$eval(".pin-pulse",n=>n.length));
await p.screenshot({path:"/private/tmp/claude-501/-Users-sapnilbhatnagar-Documents-Product-Stack-7--EzJobs/553f4cb5-8fb9-48dc-9099-bf9c8c36349d/scratchpad/nd/v-city.png"});
// list cards
console.log("cards", await p.$$eval(".company-card-hiring",n=>n.slice(0,3).map(x=>x.textContent)), await p.$$eval(".company-card-facts",n=>n.length));
// pulse toggle
await p.click('[aria-label="Hiring pulse for roles posted in the last three days"]'); await new Promise(r=>setTimeout(r,300));
const pulses=await p.$$eval(".pin-pulse",n=>n.length); await p.click('[aria-label="Hiring pulse for roles posted in the last three days"]');
console.log("pulse off count",pulses);
// 3D
await p.click('[aria-label="3D buildings"]'); await new Promise(r=>setTimeout(r,2500)); console.log("3d",await cam()); await p.screenshot({path:"/private/tmp/claude-501/-Users-sapnilbhatnagar-Documents-Product-Stack-7--EzJobs/553f4cb5-8fb9-48dc-9099-bf9c8c36349d/scratchpad/nd/v-3d.png"});
await p.click('[aria-label="3D buildings"]'); await new Promise(r=>setTimeout(r,1800));
// save view
await p.click('[aria-label="Save this view as your start"]'); await new Promise(r=>setTimeout(r,300));
const saved=await p.evaluate(()=>localStorage.getItem("ezjobs.saved-view")); assert.ok(saved); console.log("saved",saved);
// globe spin
await p.click('[aria-label="Turn the globe"]'); await new Promise(r=>setTimeout(r,4500)); const g1=await cam(); await new Promise(r=>setTimeout(r,2000)); const g2=await cam();
console.log("spin",g1,g2, await p.$eval(".map-canvas",e=>e.dataset.globe)); await p.screenshot({path:"/private/tmp/claude-501/-Users-sapnilbhatnagar-Documents-Product-Stack-7--EzJobs/553f4cb5-8fb9-48dc-9099-bf9c8c36349d/scratchpad/nd/v-spin.png"});
assert.ok(g2.lng!==g1.lng && g2.z<5);
await p.click('[aria-label="Turn the globe"]');
// reset goes to saved view
await p.click('[aria-label="Go to your saved view"]'); await new Promise(r=>setTimeout(r,2500)); console.log("reset", await cam());
// layers satellite
await p.click('[aria-label="Map layers"]'); await new Promise(r=>setTimeout(r,300)); await p.evaluate(()=>[...document.querySelectorAll('.MuiMenuItem-root')].find(x=>x.textContent==="Satellite").click()); await new Promise(r=>setTimeout(r,3500)); await p.screenshot({path:"/private/tmp/claude-501/-Users-sapnilbhatnagar-Documents-Product-Stack-7--EzJobs/553f4cb5-8fb9-48dc-9099-bf9c8c36349d/scratchpad/nd/v-sat.png"});
await p.click('[aria-label="Map layers"]'); await new Promise(r=>setTimeout(r,300)); await p.evaluate(()=>[...document.querySelectorAll('.MuiMenuItem-root')].find(x=>x.textContent==="Light map").click()); await new Promise(r=>setTimeout(r,3000));
// transition to tracker
const vt=await p.evaluate(()=>typeof document.startViewTransition);
await p.click('.workspace-nav a[href="/tracker"]'); await new Promise(r=>setTimeout(r,150)); await p.screenshot({path:"/private/tmp/claude-501/-Users-sapnilbhatnagar-Documents-Product-Stack-7--EzJobs/553f4cb5-8fb9-48dc-9099-bf9c8c36349d/scratchpad/nd/v-vt-mid.png"}); await new Promise(r=>setTimeout(r,1200));
console.log("vt",vt,await p.evaluate(()=>location.pathname), await p.evaluate(()=>document.documentElement.dataset.moduleTransition||"none"));
await p.click('.workspace-nav a[href="/map"]'); await new Promise(r=>setTimeout(r,1500)); console.log("back", await p.evaluate(()=>location.pathname), !!(await p.$(".map-canvas")));
// mobile
await p.setViewport({width:390,height:844}); await new Promise(r=>setTimeout(r,1500)); await p.screenshot({path:"/private/tmp/claude-501/-Users-sapnilbhatnagar-Documents-Product-Stack-7--EzJobs/553f4cb5-8fb9-48dc-9099-bf9c8c36349d/scratchpad/nd/v-mobile.png"});
console.log("errors",errs.slice(0,6)); await b.close();
