import {createServer} from 'node:http';
import {readFile,stat,realpath} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {createGoogleAuth,schoolDomain} from './google-auth.mjs';
import {AppError} from './store.mjs';
export function createApp(store,{dist,origin:configuredOrigin,schoolOnly=false,googleClientId,googleVerify,googleVerifyAccess}){
 const google=createGoogleAuth(googleClientId,{verify:googleVerify,verifyAccess:googleVerifyAccess});
 const attempts=new Map(),authWindow=[];
 const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.csv':'text/csv; charset=utf-8'};
 function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value))}
 async function body(req){const chunks=[];let size=0;for await(const part of req){size+=part.length;if(size>8192)throw new AppError(413,'Request is too large.');chunks.push(part)}try{const value=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!value||typeof value!=='object'||Array.isArray(value))throw new Error();return value}catch{throw new AppError(400,'Send valid JSON.')}}
 return createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' https://accounts.google.com; frame-src https://accounts.google.com; style-src 'self' 'unsafe-inline' https://accounts.google.com; img-src 'self' data: blob: https://*.gstatic.com https://accounts.google.com; connect-src 'self' https://accounts.google.com; worker-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'");
  try{
   const origin=typeof configuredOrigin==='function'?configuredOrigin():configuredOrigin;
   if(req.url==='/healthz'&&req.method==='GET'){await (store.health?.()??store.db.prepare('SELECT 1').get());return json(res,200,{ok:true})}
   if(origin.startsWith('https:'))res.setHeader('Strict-Transport-Security','max-age=31536000');
   if(req.headers.host!==new URL(origin).host)throw new AppError(403,'Unexpected host.');
   const url=new URL(req.url,origin);
   if(url.pathname.startsWith('/api/')){
    if(req.method!=='GET'&&(req.headers.origin!==origin||req.headers['x-campusbook-request']!=='1'||!req.headers['content-type']?.startsWith('application/json')))throw new AppError(403,'This request must come from CampusBook.');
    const token=(req.headers.cookie??'').split(';').map(x=>x.trim()).find(x=>x.startsWith('campusbook_session='))?.slice(19);
    const storedUser=await store.me(token);
    const user=schoolOnly&&!(storedUser?.provider==='google'&&storedUser.email?.endsWith('@'+schoolDomain))?null:storedUser;
    const cookie=value=>res.setHeader('Set-Cookie',`campusbook_session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${value?28800:0}${origin.startsWith('https:')?'; Secure':''}`);
    if(req.method==='GET'&&url.pathname==='/api/auth/config')return json(res,200,{schoolOnly,googleReady:google.ready,domain:schoolDomain});
    if(req.method==='POST'&&url.pathname==='/api/auth/google/start'){
     const {csrf,...config}=google.start();res.setHeader('Set-Cookie',`campusbook_google=${csrf}; HttpOnly; SameSite=Strict; Path=/api/auth/google; Max-Age=300${origin.startsWith('https:')?'; Secure':''}`);return json(res,200,config);
    }
    if(req.method==='POST'&&url.pathname==='/api/auth/google'){
     const csrf=(req.headers.cookie??'').split(';').map(x=>x.trim()).find(x=>x.startsWith('campusbook_google='))?.slice(18);
     const input=await body(req),identity=await google.finish(csrf,input.credential,input.accessToken),account=await store.googleUser(identity);
     if(token)await store.logout(token);res.setHeader('Set-Cookie',[`campusbook_google=; HttpOnly; SameSite=Strict; Path=/api/auth/google; Max-Age=0${origin.startsWith('https:')?'; Secure':''}`,`campusbook_session=${await store.session(account)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${origin.startsWith('https:')?'; Secure':''}`]);return json(res,200,{user:account});
    }
    if(req.method==='GET'&&url.pathname==='/api/availability')return json(res,200,{reservations:await store.availability(user),checkedAt:new Date().toISOString()});
    if(req.method==='GET'&&url.pathname==='/api/me')return json(res,200,{user,mode:origin.startsWith('https:')?'hosted-prototype':'local-prototype'});
    if(req.method==='POST'&&['/api/login','/api/register'].includes(url.pathname)){
     while(authWindow.length&&Date.now()-authWindow[0]>60000)authWindow.shift();
     if(authWindow.length>=60)throw new AppError(429,'Sign-in is busy. Wait a minute and try again.');authWindow.push(Date.now());
     if(attempts.size>1000)attempts.delete(attempts.keys().next().value);
     if(schoolOnly)throw new AppError(403,'Use your school Google account to sign in.');
     const input=await body(req),key=`${req.socket.remoteAddress}:${String(input.username).toLowerCase()}`;
     const recent=(attempts.get(key)??[]).filter(t=>Date.now()-t<15*60e3);attempts.set(key,[...recent,Date.now()]);if(recent.length>=15)throw new AppError(429,'Too many sign-in attempts. Try again in 15 minutes.');
     const account=url.pathname==='/api/register'?await store.createUser(input.username,input.password,'student'):await store.login(input.username,input.password);
     if(token)await store.logout(token);cookie(await store.session(account));return json(res,200,{user:account});
    }
    if(req.method==='POST'&&url.pathname==='/api/logout'){if(token)await store.logout(token);cookie('');return json(res,200,{ok:true})}
    if(req.method==='GET'&&url.pathname==='/api/requests')return json(res,200,{user,requests:await store.list(user),checkedAt:new Date().toISOString()});
    if(req.method==='POST'&&url.pathname==='/api/requests')return json(res,201,await store.submit(user,await body(req),req.headers['idempotency-key']));
    const match=url.pathname.match(/^\/api\/requests\/([a-zA-Z0-9-]+)$/);
    if(req.method==='PATCH'&&match)return json(res,200,{request:await store.change(user,match[1],await body(req))});
    throw new AppError(404,'Not found.');
   }
   if(req.method!=='GET'&&req.method!=='HEAD')throw new AppError(405,'Method not allowed.');
   const path=resolve(dist,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
   if(!path.startsWith(resolve(dist)+sep))throw new AppError(404,'Not found.');
   let target;try{target=await realpath(path);if(!target.startsWith(resolve(dist)+sep)||!(await stat(target)).isFile())throw 0}catch{throw new AppError(404,'Not found.')}
   const headers={'Content-Type':mime[extname(target)]??'application/octet-stream','Cache-Control':'no-cache','Vary':'Accept-Encoding'};
   if(extname(target)==='.glb')headers['X-File-Size']=String((await stat(target)).size);
   let payload=target;
   if(extname(target)==='.glb'&&/(?:^|,)\s*br(?:\s*;q=(?!0(?:\.0*)?(?:,|$))[0-9.]+)?\s*(?:,|$)/.test(req.headers['accept-encoding']??'')){
    try{if((await stat(target+'.br')).isFile()){payload=target+'.br';headers['Content-Encoding']='br'}}catch{}
   }
   res.writeHead(200,headers);
   res.end(req.method==='HEAD'?undefined:await readFile(payload));
  }catch(error){json(res,error.status??500,{error:error.status?error.message:'The server could not verify the outcome. Refresh before retrying.'})}
 });
}
