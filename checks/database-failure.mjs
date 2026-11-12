import assert from 'node:assert/strict';import {createApp} from '../server/app.mjs';
let origin;const unavailable=()=>Promise.reject(new Error('synthetic_database_unavailable'));
const server=createApp({health:unavailable,me:async()=>({id:'synthetic-user',username:'synthetic',role:'student'}),submit:unavailable},{dist:new URL('../dist/',import.meta.url).pathname,origin:()=>origin});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin=`http://127.0.0.1:${server.address().port}`;
try{
 const health=await fetch(origin+'/healthz');assert.equal(health.status,500);assert.deepEqual(await health.json(),{error:'The server could not verify the outcome. Refresh before retrying.'});
 const result=await fetch(origin+'/api/requests',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-CampusBook-Request':'1'},body:'{}'});
 assert.equal(result.status,500);const body=await result.json();assert.ok(!body.request);assert.ok(!JSON.stringify(body).includes('synthetic_database_unavailable'));
 console.log('PASS unavailable database: unhealthy endpoint, no false saved request, no internal error or secret disclosure.');
}finally{await new Promise(r=>server.close(r))}
