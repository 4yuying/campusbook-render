// Run locally once, using a private DATABASE_URL environment variable.
import {randomBytes} from 'node:crypto';
import {mkdirSync,openSync,writeFileSync,closeSync,unlinkSync} from 'node:fs';
import {resolve} from 'node:path';
import {openPostgresStore} from './store-postgres.mjs';
if(!process.env.DATABASE_URL)throw new Error('A private DATABASE_URL is required.');
const dir=resolve('.local');mkdirSync(dir,{recursive:true,mode:0o700});
const file=resolve(dir,'hosted-reviewer-credentials.txt');
const fd=openSync(file,'wx',0o600);let store;
try{
 store=await openPostgresStore(process.env.DATABASE_URL,[]);
 const password=randomBytes(24).toString('base64url');
 await store.createUser('reviewer',password,'reviewer');
 writeFileSync(fd,`CampusBook project prototype reviewer. Not official PAS authorization.\nUsername: reviewer\nPassword: ${password}\nKeep private. Do not reuse this password.\n`);
 console.log('Prototype reviewer provisioned once. Credentials saved in the private .local file; no credentials logged.');
}catch(e){unlinkSync(file);throw new Error(e.status===409?'Reviewer name already exists; no password or role was changed.':'Provisioning failed; no credential was logged.')}finally{closeSync(fd);await store?.close()}
