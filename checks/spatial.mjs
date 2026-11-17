import assert from'node:assert/strict';import{readFile,stat}from'node:fs/promises';import{chromium}from'../../campus-prototype/node_modules/playwright/index.mjs';
const root=new URL('../',import.meta.url),rooms=JSON.parse(await readFile(new URL('src/rooms.json',root))),assets=JSON.parse(await readFile(new URL('src/blender-assets.json',root)));
assert.equal(Object.keys(assets.rooms).length,116);
for(const r of rooms){const a=assets.rooms[r.id];assert.ok(a);const data=await readFile(new URL('public/'+a.file.slice(2),root));assert.equal(data.toString('utf8',0,4),'glTF');const len=data.readUInt32LE(12);const gltf=JSON.parse(data.toString('utf8',20,20+len));assert.match(gltf.asset.generator,/Blender/);assert.ok(gltf.meshes.length);assert.ok(a.bytes<2*1024*1024)}
for(const f of Object.values(assets.floors)){assert.ok(f.bytes<6*1024*1024);assert.ok((await stat(new URL(f.source,root))).size>1000)}
const code=await readFile(new URL('src/environment.js',root),'utf8');assert.ok(!/BoxGeometry|CylinderGeometry|SphereGeometry|furnishRoom\(/.test(code));
const browser=await chromium.launch();
try{for(const width of[320,390,1280]){
 const context=await browser.newContext({viewport:{width,height:width===1280?900:844},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const start=Date.now();await page.goto('http://127.0.0.1:4183/#map');await page.waitForFunction(()=>navigator.serviceWorker.controller);await page.reload();await page.waitForFunction(()=>document.querySelector('#floor-1').dataset.building==='ready');const load=Date.now()-start;
 assert.equal(await page.locator('#floor-1 .plan-room').count(),56);assert.equal(await page.locator('#floor-2 .plan-room').count(),60);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.screenshot({path:`/tmp/campusbook-spatial-map-${width}.png`});
 await page.locator('#floor-1 .plan-stair').nth(1).click();await page.locator('#floor-2').waitFor();await page.waitForFunction(()=>document.querySelector('#floor-2').dataset.building==='ready');
 await page.mouse.wheel(0,1000);assert.equal(await page.locator('#floor-1').isVisible(),false);
 await page.locator('#floor-2 .plan-stair').nth(1).click();await page.locator('#floor-1').waitFor();
 await page.getByRole('link',{name:'Lecture Room, 101 M, Floor 1',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#room-preview-content').dataset.modelState==='ready').catch(async error=>{console.log(JSON.stringify(await page.evaluate(()=>({hash:location.hash,screen:document.body.dataset.screen,preview:document.querySelector('#booking-screen').dataset.preview,state:document.querySelector('#room-preview-content').dataset.modelState,feedback:document.querySelector('#room-asset-feedback').textContent}))));await page.screenshot({path:'/tmp/campusbook-map-failure.png'});throw error});await page.locator('.interior-canvas').waitFor();
 await page.screenshot({path:`/tmp/campusbook-spatial-room-${width}.png`});
 assert.match(await page.locator('.interior-canvas').getAttribute('data-model-source'),/models\/spatial\/room-/);
 await page.locator('.interior-canvas').focus();await page.keyboard.press('ArrowRight');
 await page.locator('.booking-handle').click();await page.locator('.rule-details summary').waitFor();
 await page.locator('#room-context-back').click();await page.getByRole('link',{name:'Robotics Workshop, 120 C, Floor 1',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#room-preview-content').dataset.modelState==='ready');assert.equal(await page.locator('.interior-canvas').getAttribute('data-window-side'),'right');
 await page.waitForFunction(()=>navigator.serviceWorker.controller);await context.setOffline(true);await page.reload();await page.waitForFunction(()=>document.querySelector('#room-preview-content').dataset.modelState==='ready');await context.setOffline(false);
 assert.deepEqual(errors,[]);console.log(`PASS ${width}px:118 Blender assets verified;56/60 clickable rooms; stairs-only floors; GLB interior and C120 policy; look control; readable request entry; visited interior offline; no overflow/errors. Floor1 local load ${load}ms.`);
 await context.close();
}}finally{await browser.close()}
