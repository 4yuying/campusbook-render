import pg from 'pg';
import {readFileSync} from 'node:fs';
import {randomBytes,randomUUID,scryptSync,timingSafeEqual} from 'node:crypto';
import {AppError,digest} from './store.mjs';
const safeUser=u=>u?{id:u.id,username:u.username,role:u.role,...(u.username.startsWith('google:')&&u.password_hash?.startsWith('google:')?{provider:'google',email:u.password_hash.slice(7)}:{})}:null;
const clean=row=>{if(!row)return null;const {retry_key,fingerprint,user_id,...rest}=row;return rest};
const taipei=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date()).replace(' ','T');
const requireUser=u=>{if(!u)throw new AppError(401,'Sign in before sending or reviewing a request.')};
const fields=`id,user_id,room,date::text,to_char(start,'HH24:MI') start,to_char("end",'HH24:MI') "end",size,purpose,status,reason,version,created_at,updated_at,retry_key,fingerprint`;
export async function openPostgresStore(connectionString,rooms,{exclusivePending=false}={}){
 // No URL SSL parameters may override certificate and hostname verification.
 const parsed=new URL(connectionString);
 for(const key of ['sslmode','sslcert','sslkey','sslrootcert'])if(parsed.searchParams.has(key))throw new Error('Configure TLS using the bundled CA, without URL SSL overrides.');
 const pool=new pg.Pool({connectionString,max:2,connectionTimeoutMillis:15000,idleTimeoutMillis:10000,statement_timeout:10000,ssl:{rejectUnauthorized:true,ca:readFileSync(new URL('./supabase-ca.crt',import.meta.url),'utf8')}});
 pool.on('error',()=>{}); // A lost idle connection is replaced; never log connection credentials.
 const query=(sql,args=[])=>pool.query(sql,args);
 const one=async(client,sql,args=[]) => (await client.query(sql,args)).rows[0];
 await query('SELECT 1');
 async function transaction(fn){const c=await pool.connect();try{await c.query('BEGIN');const result=await fn(c);await c.query('COMMIT');return result}catch(e){await c.query('ROLLBACK').catch(()=>{});if(e.code==='23P01')throw new AppError(409,'Another approved reservation overlaps this time. Choose another time.');throw e}finally{c.release()}}
 async function createUser(username,password,role='student'){
  if(typeof username!=='string'||! /^[a-zA-Z0-9_.-]{3,32}$/.test(username))throw new AppError(400,'Use 3–32 letters, numbers, dots, underscores or hyphens for the username.');
  if(typeof password!=='string'||password.length<12||password.length>128)throw new AppError(400,'Use a password with 12–128 characters.');
  const salt=randomBytes(16).toString('hex'),hash=scryptSync(password,salt,64).toString('hex');
  const user={id:randomUUID(),username:username.toLowerCase(),role};
  try{await query('INSERT INTO campusbook.users VALUES($1,$2,$3,$4)',[user.id,user.username,`${salt}:${hash}`,role])}catch(e){if(e.code==='23505')throw new AppError(409,'That username is already registered. Sign in or choose another.');throw e}return user;
 }
 async function login(username,password){
  if(String(username).startsWith('google:'))throw new AppError(401,'Use school Google sign-in.');
  const u=await one(pool,'SELECT * FROM campusbook.users WHERE username=$1',[String(username).toLowerCase()]);
  const [salt,hash]=(u?.password_hash??`${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':');
  const given=scryptSync(typeof password==='string'&&password.length<=128?password:'',salt,64);
  if(!u||!timingSafeEqual(Buffer.from(hash,'hex'),given))throw new AppError(401,'Username or password is incorrect.');return safeUser(u);
 }
 async function session(user){const token=randomBytes(32).toString('base64url');await query('DELETE FROM campusbook.sessions WHERE expires<$1',[Date.now()]);await query('INSERT INTO campusbook.sessions VALUES($1,$2,$3)',[digest(token),user.id,Date.now()+8*3600e3]);return token}
 async function me(token){if(!token)return null;return safeUser(await one(pool,'SELECT u.* FROM campusbook.users u JOIN campusbook.sessions s ON u.id=s.user_id WHERE token_hash=$1 AND expires>$2',[digest(token),Date.now()]))}
 async function list(user){requireUser(user);const rows=(await query(user.role==='reviewer'?`SELECT ${fields},(SELECT username FROM campusbook.users u WHERE u.id=r.user_id) requester FROM campusbook.requests r ORDER BY created_at DESC`:`SELECT ${fields} FROM campusbook.requests WHERE user_id=$1 ORDER BY created_at DESC`,user.role==='reviewer'?[]:[user.id])).rows;return rows.map(row=>({...clean(row),canCancel:row.user_id===user.id&&['pending','approved'].includes(row.status)}))}
 async function submit(user,input,retry){requireUser(user);
  if(typeof retry!=='string'||! /^[a-zA-Z0-9-]{16,80}$/.test(retry))throw new AppError(400,'A valid retry key is required.');
  const room=rooms.find(r=>r.id===input.room),{date,start,end,size}=input,purpose=typeof input.purpose==='string'?input.purpose.trim():'';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date??'')||Number.isNaN(Date.parse(date))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date||!/^([01]\d|2[0-3]):[0-5]\d$/.test(start??'')||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end??'')||start>=end)throw new AppError(400,'Choose a real future date and time, with the end after the start (Taipei time).');
  if(!Number.isInteger(size)||size<1||size>100||purpose.length<1||purpose.length>200)throw new AppError(400,'Enter 1–100 people and a purpose of 1–200 characters. The upper limit is a prototype input limit, not verified room capacity.');
  const fingerprint=digest(JSON.stringify({room:input.room,date,start,end,size,purpose}));
  return transaction(async c=>{
   // Serialize retries for this account before checking the unique retry key.
   await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`retry:${user.id}`]);
   const existing=await one(c,`SELECT ${fields} FROM campusbook.requests WHERE user_id=$1 AND retry_key=$2`,[user.id,retry]);
   if(existing){if(existing.fingerprint!==fingerprint)throw new AppError(409,'This retry key belongs to different details. Review your saved request before starting another.');return {request:clean(existing),replayed:true}}
   if(!room?.requestable)throw new AppError(403,'This room is not enabled for prototype requests. Ask a teacher about access.');
   if(`${date}T${start}`<=taipei())throw new AppError(400,'Choose a future time (Taipei time).');
   // Shared per-room/day transaction lock also serializes submit against approval.
   await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`${room.id}:${date}`]);
   if(await one(c,`SELECT id FROM campusbook.requests WHERE room=$1 AND date=$2 AND status IN ('approved',${exclusivePending?"'pending'":"'approved'"}) AND start<$3 AND $4<"end"`,[room.id,date,end,start]))throw new AppError(409,'This room already has an active request for that time. Choose another time.');
   const id=randomUUID(),at=new Date().toISOString();
   await c.query(`INSERT INTO campusbook.requests(id,user_id,room,date,start,"end",size,purpose,status,created_at,updated_at,retry_key,fingerprint) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'pending',$9,$9,$10,$11)`,[id,user.id,room.id,date,start,end,size,purpose,at,retry,fingerprint]);
   await c.query('INSERT INTO campusbook.events VALUES($1,$2,$3,$4,$5)',[randomUUID(),id,user.id,'pending',at]);
   return {request:clean(await one(c,`SELECT ${fields} FROM campusbook.requests WHERE id=$1`,[id])),replayed:false};
  });
 }
 async function change(user,id,input){requireUser(user);return transaction(async c=>{
  const row=await one(c,`SELECT ${fields} FROM campusbook.requests WHERE id=$1 FOR UPDATE`,[id]);
  if(!row||(user.role!=='reviewer'&&row.user_id!==user.id))throw new AppError(404,'Request not found.');
  const {action,version}=input;
  if(action==='cancel'){if(row.user_id!==user.id)throw new AppError(403,'Only the requester can cancel this request.');if(!['pending','approved'].includes(row.status))throw new AppError(409,'Only a pending or approved request can be cancelled.')}
  else {if(user.role!=='reviewer')throw new AppError(403,'Only an authorized reviewer can approve or decline.');if(!['approve','decline'].includes(action))throw new AppError(400,'Choose approve, decline or cancel.');if(row.status!=='pending')throw new AppError(409,'This request has already changed. Refresh the list.')}
  if(version!==row.version)throw new AppError(409,'This request changed while you were reviewing it. Refresh and try again.');
  if(action==='approve'&&!rooms.find(r=>r.id===row.room)?.requestable)throw new AppError(403,'This space is no longer enabled for prototype requests.');
  if(action==='approve'&&`${row.date}T${row.start}`<=taipei())throw new AppError(400,'A past time cannot be approved.');
  const reason=action==='decline'&&typeof input.reason==='string'?input.reason.trim():'';
  if(action==='decline'&&(!reason||reason.length>300))throw new AppError(400,'Give a decline reason of 1–300 characters.');
  await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`${row.room}:${row.date}`]);
  const status={cancel:'cancelled',approve:'approved',decline:'declined'}[action],at=new Date().toISOString();
  await c.query('UPDATE campusbook.requests SET status=$1,reason=$2,version=version+1,updated_at=$3 WHERE id=$4',[status,reason,at,id]);
  await c.query('INSERT INTO campusbook.events VALUES($1,$2,$3,$4,$5)',[randomUUID(),id,user.id,status,at]);
  return clean(await one(c,`SELECT ${fields} FROM campusbook.requests WHERE id=$1`,[id]));
 })}
 async function googleUser(identity){
  const username='google:'+identity.sub,id=randomUUID();
  await query("INSERT INTO campusbook.users(id,username,password_hash,role) VALUES($1,$2,$3,'student') ON CONFLICT(username) DO NOTHING",[id,username,'google:'+identity.email]);
  return safeUser(await one(pool,'SELECT * FROM campusbook.users WHERE username=$1',[username]));
 }
 async function availability(user){requireUser(user);return (await query(`SELECT room,date::text,to_char(start,'HH24:MI') start,to_char("end",'HH24:MI') "end",status,(user_id=$1) mine FROM campusbook.requests WHERE status IN ('pending','approved') AND date>=$2::date ORDER BY date,start`,[user.id,taipei().slice(0,10)])).rows}
 return {googleUser,availability,createUser,login,session,me,list,submit,change,logout:token=>query('DELETE FROM campusbook.sessions WHERE token_hash=$1',[digest(token??'')]),health:()=>query('SELECT 1'),hasReviewer:async()=>Boolean(await one(pool,"SELECT id FROM campusbook.users WHERE role='reviewer' LIMIT 1")),close:()=>pool.end()};
}
