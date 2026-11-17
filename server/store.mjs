import { DatabaseSync } from 'node:sqlite';
import {randomBytes,randomUUID,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
import {mkdirSync,chmodSync} from 'node:fs';
import {dirname} from 'node:path';
export class AppError extends Error {constructor(status,message){super(message);this.status=status}}
export const digest=value=>createHash('sha256').update(value).digest('hex');
const safeUser=u=>u?{id:u.id,username:u.username,role:u.role,...(u.username.startsWith('google:')&&u.password_hash?.startsWith('google:')?{provider:'google',email:u.password_hash.slice(7)}:{})}:null;
export function openStore(path,rooms,{exclusivePending=false}={}){
 if(path!==':memory:'){mkdirSync(dirname(path),{recursive:true,mode:0o700});chmodSync(dirname(path),0o700)}
 const db=new DatabaseSync(path);db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,username TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('student','reviewer')));
 CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),room TEXT NOT NULL,date TEXT NOT NULL,start TEXT NOT NULL,end TEXT NOT NULL,size INTEGER NOT NULL CHECK(size>0 AND size<=100),purpose TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('pending','approved','declined','cancelled')),reason TEXT NOT NULL DEFAULT '',version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,retry_key TEXT NOT NULL,fingerprint TEXT NOT NULL,UNIQUE(user_id,retry_key),CHECK(start<end));
 CREATE INDEX IF NOT EXISTS reservation_lookup ON requests(room,date,status,start,end);
 CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,request_id TEXT NOT NULL REFERENCES requests(id),actor TEXT NOT NULL REFERENCES users(id),status TEXT NOT NULL,at TEXT NOT NULL);
 CREATE TRIGGER IF NOT EXISTS no_approved_overlap_update BEFORE UPDATE OF status ON requests WHEN NEW.status='approved' BEGIN SELECT RAISE(ABORT,'reservation_conflict') WHERE EXISTS(SELECT 1 FROM requests r WHERE r.id<>NEW.id AND r.room=NEW.room AND r.date=NEW.date AND r.status='approved' AND r.start<NEW.end AND NEW.start<r.end); END;
 CREATE TRIGGER IF NOT EXISTS no_approved_overlap_insert BEFORE INSERT ON requests WHEN NEW.status='approved' BEGIN SELECT RAISE(ABORT,'reservation_conflict') WHERE EXISTS(SELECT 1 FROM requests r WHERE r.room=NEW.room AND r.date=NEW.date AND r.status='approved' AND r.start<NEW.end AND NEW.start<r.end); END;`);
 if(path!==':memory:')chmodSync(path,0o600);
 function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');if(e.message.includes('reservation_conflict'))throw new AppError(409,'Another approved reservation overlaps this time. Choose another time.');throw e}}
 function createUser(username,password,role='student'){
  if(typeof username!=='string'||! /^[a-zA-Z0-9_.-]{3,32}$/.test(username))throw new AppError(400,'Use 3–32 letters, numbers, dots, underscores or hyphens for the username.');
  if(typeof password!=='string'||password.length<12||password.length>128)throw new AppError(400,'Use a password with 12–128 characters.');
  const salt=randomBytes(16).toString('hex'),hash=scryptSync(password,salt,64).toString('hex');
  const user={id:randomUUID(),username:username.toLowerCase(),role};
  try{db.prepare('INSERT INTO users VALUES(?,?,?,?)').run(user.id,user.username,`${salt}:${hash}`,role)}catch(e){if(e.message.includes('UNIQUE'))throw new AppError(409,'That username is already registered. Sign in or choose another.');throw e}
  return user;
 }
 function login(username,password){
  if(String(username).startsWith('google:'))throw new AppError(401,'Use school Google sign-in.');
  const u=db.prepare('SELECT * FROM users WHERE username=?').get(String(username).toLowerCase());
  const [salt,hash]=(u?.password_hash??`${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':');
  const given=scryptSync(typeof password==='string'&&password.length<=128?password:'',salt,64);
  if(!u||!timingSafeEqual(Buffer.from(hash,'hex'),given))throw new AppError(401,'Username or password is incorrect.');
  return safeUser(u);
 }
 function session(user){const token=randomBytes(32).toString('base64url');db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),user.id,Date.now()+8*3600e3);return token}
 function me(token){return safeUser(db.prepare('SELECT users.* FROM users JOIN sessions ON users.id=sessions.user_id WHERE token_hash=? AND expires>?').get(digest(token??''),Date.now()))}
 function requireUser(user){if(!user)throw new AppError(401,'Sign in before sending or reviewing a request.')}
 function clean(row){if(!row)return null;const {retry_key,fingerprint,user_id,...result}=row;return result}
 function list(user){requireUser(user);const rows=user.role==='reviewer'?db.prepare('SELECT requests.*,users.username requester FROM requests JOIN users ON users.id=requests.user_id ORDER BY created_at DESC').all():db.prepare('SELECT * FROM requests WHERE user_id=? ORDER BY created_at DESC').all(user.id);return rows.map(row=>({...clean(row),canCancel:row.user_id===user.id&&['pending','approved'].includes(row.status)}))}
 const taipei=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date()).replace(' ','T');
 function submit(user,input,retry){requireUser(user);
  if(typeof retry!=='string'||! /^[a-zA-Z0-9-]{16,80}$/.test(retry))throw new AppError(400,'A valid retry key is required.');
  const room=rooms.find(r=>r.id===input.room);
  const {date,start,end,size}=input;const purpose=typeof input.purpose==='string'?input.purpose.trim():'';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date??'')||Number.isNaN(Date.parse(date))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date||!/^([01]\d|2[0-3]):[0-5]\d$/.test(start??'')||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end??'')||start>=end)throw new AppError(400,'Choose a real future date and time, with the end after the start (Taipei time).');
  if(!Number.isInteger(size)||size<1||size>100||purpose.length<1||purpose.length>200)throw new AppError(400,'Enter 1–100 people and a purpose of 1–200 characters. The upper limit is a prototype input limit, not verified room capacity.');
  const fingerprint=digest(JSON.stringify({room:input.room,date,start,end,size,purpose}));
  return transaction(()=>{
   const existing=db.prepare('SELECT * FROM requests WHERE user_id=? AND retry_key=?').get(user.id,retry);
   if(existing){if(existing.fingerprint!==fingerprint)throw new AppError(409,'This retry key belongs to different details. Review your saved request before starting another.');return {request:clean(existing),replayed:true}}
   if(!room?.requestable)throw new AppError(403,'This room is not enabled for prototype requests. Ask a teacher about access.');
   if(`${date}T${start}`<=taipei())throw new AppError(400,'Choose a future time (Taipei time).');
   if(db.prepare(`SELECT id FROM requests WHERE room=? AND date=? AND status IN ('approved',${exclusivePending?"'pending'":"'approved'"}) AND start<? AND ?<end`).get(room.id,date,end,start))throw new AppError(409,'This room already has an active request for that time. Choose another time.');
   const id=randomUUID(),at=new Date().toISOString();db.prepare("INSERT INTO requests(id,user_id,room,date,start,end,size,purpose,status,created_at,updated_at,retry_key,fingerprint) VALUES(?,?,?,?,?,?,?,?,'pending',?,?,?,?)").run(id,user.id,room.id,date,start,end,size,purpose,at,at,retry,fingerprint);
   db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(randomUUID(),id,user.id,'pending',at);
   return {request:clean(db.prepare('SELECT * FROM requests WHERE id=?').get(id)),replayed:false};
  });
 }
 function change(user,id,input){requireUser(user);return transaction(()=>{
  const row=db.prepare('SELECT * FROM requests WHERE id=?').get(id);
  if(!row||(user.role!=='reviewer'&&row.user_id!==user.id))throw new AppError(404,'Request not found.');
  const {action,version}=input;
  if(action==='cancel'){if(row.user_id!==user.id)throw new AppError(403,'Only the requester can cancel this request.');if(!['pending','approved'].includes(row.status))throw new AppError(409,'Only a pending or approved request can be cancelled.')}
  else {if(user.role!=='reviewer')throw new AppError(403,'Only an authorized reviewer can approve or decline.');if(!['approve','decline'].includes(action))throw new AppError(400,'Choose approve, decline or cancel.');if(row.status!=='pending')throw new AppError(409,'This request has already changed. Refresh the list.')}
  if(version!==row.version)throw new AppError(409,'This request changed while you were reviewing it. Refresh and try again.');
  if(action==='approve'&&!rooms.find(r=>r.id===row.room)?.requestable)throw new AppError(403,'This space is no longer enabled for prototype requests.');
  if(action==='approve'&&`${row.date}T${row.start}`<=taipei())throw new AppError(400,'A past time cannot be approved.');
  const reason=action==='decline'&&typeof input.reason==='string'?input.reason.trim():'';
  if(action==='decline'&&(!reason||reason.length>300))throw new AppError(400,'Give a decline reason of 1–300 characters.');
  const status={cancel:'cancelled',approve:'approved',decline:'declined'}[action],at=new Date().toISOString();
  db.prepare('UPDATE requests SET status=?,reason=?,version=version+1,updated_at=? WHERE id=?').run(status,reason,at,id);
  db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(randomUUID(),id,user.id,status,at);
  return clean(db.prepare('SELECT * FROM requests WHERE id=?').get(id));
 })}
 function googleUser(identity){
  const username='google:'+identity.sub;db.prepare("INSERT INTO users(id,username,password_hash,role) VALUES(?,?,?,'student') ON CONFLICT(username) DO NOTHING").run(randomUUID(),username,'google:'+identity.email);
  return safeUser(db.prepare('SELECT * FROM users WHERE username=?').get(username));
 }
 function availability(user){requireUser(user);return db.prepare("SELECT room,date,start,end,status,(user_id=?) mine FROM requests WHERE status IN ('pending','approved') AND date>=? ORDER BY date,start").all(user.id,taipei().slice(0,10)).map(r=>({...r,mine:Boolean(r.mine)}))}
 return {googleUser,availability,db,createUser,login,session,me,list,submit,change,logout:token=>db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(token??'')),close:()=>db.close()};
}
