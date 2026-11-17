import assert from 'node:assert/strict';
import {verifyGoogleAccess,createGoogleAuth} from '../server/google-auth.mjs';
const payload={sub:'school123',email:'student@pacificamerican.org',email_verified:true,hd:'pacificamerican.org'};
let fetched=0;const read=async()=>{fetched++;return{ok:true,json:async()=>payload}};
for(const info of [{aud:'other',expiry_date:Date.now()+60000},{aud:'app',expiry_date:0},{aud:'app'}])await assert.rejects(()=>verifyGoogleAccess({getTokenInfo:async()=>info},'app','token',read));
assert.equal(fetched,0);assert.deepEqual(await verifyGoogleAccess({getTokenInfo:async()=>({aud:'app',expiry_date:Date.now()+60000})},'app','token',read),payload);
const auth=createGoogleAuth('app',{verifyAccess:async()=>payload}),attempt=auth.start();assert.equal((await auth.finish(attempt.csrf,undefined,'token')).email,payload.email);await assert.rejects(()=>auth.finish(attempt.csrf,undefined,'token'));
for(const bad of [{...payload,hd:'gmail.com'},{...payload,email_verified:false},{...payload,email:'student@evilpacificamerican.org'}]){const a=createGoogleAuth('app',{verifyAccess:async()=>bad});await assert.rejects(()=>a.finish(a.start().csrf,undefined,'token'))}
console.log('PASS custom Google entry: audience and expiry rejected before userinfo; verified school identity only; single-use CSRF; replay denied');
