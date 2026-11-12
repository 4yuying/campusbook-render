import {request} from 'node:http';
import assert from 'node:assert/strict';import{runtimeConfig}from'../server/config.mjs';
import{openStore}from'../server/store.mjs';import{createApp}from'../server/app.mjs';
import{mkdtemp,rm,readFile}from'node:fs/promises';import{tmpdir}from'node:os';import{join}from'node:path';
const root=new URL('../',import.meta.url).pathname;
const local=runtimeConfig(root,{});assert.equal(local.host,'127.0.0.1');assert.equal(local.port,4183);
assert.throws(()=>runtimeConfig(root,{NODE_ENV:'production'}),/HTTPS/);
assert.throws(()=>runtimeConfig(root,{RENDER:'true',RENDER_EXTERNAL_URL:'https://example.onrender.com'}),/PostgreSQL/);
const external=runtimeConfig(root,{RENDER:'true',RENDER_EXTERNAL_URL:'https://example.onrender.com',DATABASE_URL:'postgresql://private.example/postgres'});assert.equal(external.host,'0.0.0.0');assert.ok(external.databaseUrl);
const config=runtimeConfig(root,{NODE_ENV:'production',PORT:'10000',RENDER_EXTERNAL_URL:'https://example.onrender.com',CAMPUSBOOK_DATA_DIR:'/var/data'});
assert.equal(config.host,'0.0.0.0');assert.equal(config.database,'/var/data/campusbook.sqlite');assert.equal(config.port,10000);
assert.throws(()=>runtimeConfig(root,{APP_ORIGIN:'https://example.onrender.com/path'}),/without a path/);
const dir=await mkdtemp(join(tmpdir(),'campusbook-render-'));const store=openStore(join(dir,'test.sqlite'),JSON.parse(await readFile(new URL('../src/rooms.json',import.meta.url))));
const server=createApp(store,{dist:root+'dist',origin:config.origin});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.address().port}`;
try{
 const headers={Host:'example.onrender.com',Origin:config.origin,'Content-Type':'application/json','X-CampusBook-Request':'1'};
 const health=await fetch(url+'/healthz');assert.equal(health.status,200);assert.deepEqual(await health.json(),{ok:true});
 const register=await new Promise((resolve,reject)=>{const req=request(url+'/api/register',{method:'POST',headers},res=>{res.resume();res.on('end',()=>resolve(res))});req.on('error',reject);req.end(JSON.stringify({username:'render-synthetic',password:'SyntheticRenderPass!9'}))});assert.equal(register.statusCode,200);assert.match(register.headers['set-cookie'][0],/; Secure/);assert.match(register.headers['set-cookie'][0],/HttpOnly; SameSite=Strict/);assert.match(register.headers['strict-transport-security'],/max-age/);
 assert.equal((await fetch(url+'/api/me',{headers:{Host:'wrong.example','X-Forwarded-Host':'example.onrender.com'}})).status,403);
 assert.equal((await fetch(url+'/api/login',{method:'POST',headers:{...headers,Origin:'https://other.example'},body:'{}'})).status,403);
 console.log('PASS Render host/port, mandatory durable path, HTTPS canonical origin, Secure cookies/HSTS, minimal health check, host spoof and cross-origin denial');
}finally{await new Promise(r=>server.close(r));store.close();await rm(dir,{recursive:true,force:true})}
