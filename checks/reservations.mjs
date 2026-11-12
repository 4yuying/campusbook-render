import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {openStore} from '../server/store.mjs';
import {openPostgresStore} from '../server/store-postgres.mjs';
import {createApp} from '../server/app.mjs';
const rooms=JSON.parse(await readFile(new URL('../src/rooms.json',import.meta.url)));
const dir=await mkdtemp(join(tmpdir(),'campusbook-tests-')),path=join(dir,'shared.sqlite');
const cloud=process.env.CAMPUSBOOK_TEST_POSTGRES==='1';
const databaseUrl=cloud?await readFile(new URL('../.local/render-database-url.txt',import.meta.url),'utf8'):null;
const makeStore=()=>cloud?openPostgresStore(databaseUrl,rooms):openStore(path,rooms);
let store=await makeStore(),server,url;
const users={a:{username:'student-a',password:'SyntheticTestPass-A1!'},b:{username:'student-b',password:'SyntheticTestPass-B2!'},reviewer:{username:'test-reviewer',password:'SyntheticTestPass-R3!'}};
if(cloud)for(const u of Object.values(users))u.username+='-'+randomUUID().slice(0,8);
await store.createUser(users.reviewer.username,users.reviewer.password,'reviewer');
async function start(){server=createApp(store,{dist:new URL('../dist/',import.meta.url).pathname,origin:()=>url});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));url=`http://127.0.0.1:${server.address().port}`}
async function stop(){await new Promise(resolve=>server.close(resolve));await store.close()}
const jars={};async function call(who,path,method='GET',body,key,extra={}){
 const response=await fetch(url+'/api/'+path,{method,headers:{Origin:url,'Content-Type':'application/json','X-CampusBook-Request':'1',...(jars[who]?{Cookie:jars[who]}:{}),...(key?{'Idempotency-Key':key}:{}),...extra},...(body?{body:JSON.stringify(body)}:{})});
 if(response.headers.get('set-cookie'))jars[who]=response.headers.get('set-cookie').split(';')[0];return {status:response.status,data:await response.json(),headers:response.headers};
}
const tomorrow=new Date(Date.now()+86400e3).toISOString().slice(0,10);
const payload={room:'101 M',date:tomorrow,start:'14:00',end:'15:00',size:4,purpose:'Synthetic cross-user test'};
try{
 await start();assert.equal((await call('none','requests')).status,401);
 for(const who of ['a','b'])assert.equal((await call(who,'register','POST',{...users[who],role:'reviewer'})).data.user.role,'student');
 assert.equal((await call('reviewer','login','POST',users.reviewer)).status,200);
 assert.match(jars.a,/campusbook_session=/);
 const freshLogin=await call('a','login','POST',users.a);assert.match(freshLogin.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);
 assert.equal((await call('a','requests','POST',payload,randomUUID(),{Origin:'https://other.example'})).status,403);
 assert.equal((await call('a','requests','POST',payload,randomUUID(),{'X-CampusBook-Request':'0'})).status,403);
 for(const invalid of [{end:'13:00'},{date:'2026-02-30'},{date:'2020-01-01'},{size:0},{size:101},{size:1.5},{purpose:''},{room:rooms.find(r=>!r.requestable).id}])assert.ok((await call('a','requests','POST',{...payload,...invalid},randomUUID())).status>=400);
 const key=randomUUID();const results=await Promise.all(Array.from({length:12},()=>call('a','requests','POST',payload,key)));
 assert.ok(results.every(r=>r.status===201));const a=results[0].data.request;assert.equal(new Set(results.map(r=>r.data.request.id)).size,1);
 assert.equal((await call('a','requests')).data.requests.length,1);assert.equal((await call('b','requests')).data.requests.length,0);
 assert.equal((await call('b','requests/'+a.id,'PATCH',{action:'approve',version:1})).status,404);
 assert.equal((await call('a','requests/'+a.id,'PATCH',{action:'approve',version:1})).status,403);
 assert.equal((await call('a','requests','POST',{...payload,purpose:'Changed details'},key)).status,409);
 const b=(await call('b','requests','POST',payload,randomUUID())).data.request;
 const decisions=await Promise.all([a,b].map(r=>call('reviewer','requests/'+r.id,'PATCH',{action:'approve',version:1})));
 assert.deepEqual(decisions.map(r=>r.status).sort(),[200,409]);
 const approved=decisions.find(r=>r.status===200).data.request;
 const pending=approved.id===a.id?b:a,owner=approved.id===a.id?'a':'b';
 assert.equal((await call('a','requests','POST',payload,randomUUID())).status,409);
 assert.equal((await call('reviewer','requests/'+pending.id,'PATCH',{action:'decline',version:1,reason:''})).status,400);
 assert.equal((await call(owner,'requests/'+approved.id,'PATCH',{action:'cancel',version:1})).status,409);
 assert.equal((await call(owner,'requests/'+approved.id,'PATCH',{action:'cancel',version:2})).status,200);
 assert.equal((await call('reviewer','requests/'+pending.id,'PATCH',{action:'approve',version:1})).status,200);
 const previouslyEnabled=rooms.find(r=>r.id===pending.room);previouslyEnabled.requestable=false;
 const withdrawn=(await call('a','requests','POST',{...payload,start:'16:00',end:'17:00'},randomUUID()));assert.equal(withdrawn.status,403);previouslyEnabled.requestable=true;
 const later=(await call('a','requests','POST',{...payload,start:'15:00',end:'16:00'},randomUUID())).data.request;
 assert.equal((await call('reviewer','requests/'+later.id,'PATCH',{action:'decline',version:1,reason:'Synthetic scheduling reason'})).status,200);
 const expected=(await call('reviewer','requests')).data.requests;
 assert.ok(expected.find(r=>r.id===later.id).reason);assert.equal(expected.filter(r=>r.status==='approved').length,1);
 const privateResponse=await call('a','requests');assert.equal(privateResponse.headers.get('cache-control'),'no-store');assert.ok(privateResponse.data.requests.every(r=>!('user_id' in r)&&!('retry_key' in r)));
 await stop();store=await makeStore();await start();
 assert.equal((await call('reviewer','requests')).data.requests.length,expected.length,'Records and roles survive process restart');
 assert.equal((await call('a','requests','POST',payload,key)).data.request.id,a.id,'Retry returns original durable record');
 await call('a','logout','POST',{});assert.equal((await call('a','requests')).status,401);
 for(const path of ['/.local/reviewer-credentials.txt','/server/store.mjs','/../src/rooms.json'])assert.equal((await fetch(url+path)).status,404);
 console.log('PASS separate users and roles; private records; real sessions/logout; CSRF and direct-API denial; invalid/restricted requests; 12 concurrent idempotent retries; concurrent approval conflict; stale review; cancellation; decline reason; adjacent slots; persistence after restart; no private/static path exposure');
}finally{if(server?.listening)await stop();await rm(dir,{recursive:true,force:true})}
