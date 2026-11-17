import {OAuth2Client} from 'google-auth-library';
import {randomBytes} from 'node:crypto';
import {AppError} from './store.mjs';
export const schoolDomain='pacificamerican.org';
export function schoolIdentity(payload,nonce){
 if(!payload||payload.nonce!==nonce||payload.email_verified!==true||payload.hd!==schoolDomain||typeof payload.sub!=='string'||! /^[a-zA-Z0-9_-]{1,255}$/.test(payload.sub)||typeof payload.email!=='string'||! /^[^@\s]+@pacificamerican\.org$/i.test(payload.email))throw new AppError(403,'Use your verified @pacificamerican.org school Google account.');
 return{sub:payload.sub,email:payload.email.toLowerCase()};
}
export function createGoogleAuth(clientId,{verify}={}){
 const attempts=new Map(),client=new OAuth2Client(clientId);
 const verifyToken=verify??(async credential=>(await client.verifyIdToken({idToken:credential,audience:clientId})).getPayload());
 return{ready:Boolean(clientId),start(){
  if(!clientId)throw new AppError(503,'School Google sign-in is awaiting setup. Please try again later.');
  const now=Date.now();for(const[k,v]of attempts)if(v.expires<now)attempts.delete(k);
  if(attempts.size>=1000)throw new AppError(429,'Sign-in is busy. Try again shortly.');
  const csrf=randomBytes(32).toString('base64url'),nonce=randomBytes(32).toString('base64url');attempts.set(csrf,{nonce,expires:now+300000});return{csrf,nonce,clientId};
 },async finish(csrf,credential){
  const attempt=attempts.get(csrf);attempts.delete(csrf);
  if(!attempt||attempt.expires<Date.now()||typeof credential!=='string'||credential.length>12000)throw new AppError(403,'Sign-in expired. Please start again.');
  let payload;try{payload=await verifyToken(credential)}catch{throw new AppError(403,'Google sign-in could not be verified. Please try again.')}
  return schoolIdentity(payload,attempt.nonce);
 }};
}
