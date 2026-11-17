import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {openStore} from './store.mjs';
import {openPostgresStore} from './store-postgres.mjs';
import {createApp} from './app.mjs';
import {runtimeConfig} from './config.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const config=runtimeConfig(root);
const {dataDir:local,port,origin}=config;
const rooms=JSON.parse(readFileSync(resolve(root,'src/rooms.json')));
const store=config.databaseUrl?await openPostgresStore(config.databaseUrl,rooms,{exclusivePending:true}):openStore(config.database,rooms,{exclusivePending:true});
if(!config.databaseUrl&&!store.db.prepare("SELECT id FROM users WHERE role='reviewer'").get()){
 const password=randomBytes(21).toString('base64url');store.createUser('reviewer',password,'reviewer');mkdirSync(local,{recursive:true,mode:0o700});
 writeFileSync(resolve(local,'reviewer-credentials.txt'),`CampusBook prototype reviewer only. Do not use these credentials on another website.\nUsername: reviewer\nPassword: ${password}\n`,{mode:0o600,flag:'wx'});
}
const server=createApp(store,{dist:resolve(root,'dist'),origin,schoolOnly:true,googleClientId:process.env.GOOGLE_CLIENT_ID});
server.listen(port,config.host,()=>console.log(`CampusBook project prototype: ${origin}`));
for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>server.close(async()=>{await store.close();process.exit(0)}));
