import {resolve} from 'node:path';
export function runtimeConfig(root,env=process.env){
 const hosted=env.RENDER==='true'||env.NODE_ENV==='production';
 const port=Number(env.PORT??4183);
 if(!Number.isInteger(port)||port<1||port>65535)throw new Error('PORT must be a valid TCP port.');
 const origin=env.APP_ORIGIN??env.RENDER_EXTERNAL_URL??`http://127.0.0.1:${port}`;
 const parsed=new URL(origin);
 if(parsed.origin!==origin)throw new Error('APP_ORIGIN must contain only the scheme and host, without a path.');
 if(hosted&&parsed.protocol!=='https:')throw new Error('Hosted deployment requires an HTTPS APP_ORIGIN or RENDER_EXTERNAL_URL.');
 if(env.RENDER==='true'&&!env.DATABASE_URL)throw new Error('Render Free requires an external PostgreSQL DATABASE_URL.');
 if(hosted&&!env.DATABASE_URL&&!env.CAMPUSBOOK_DATA_DIR)throw new Error('Hosted deployment requires CAMPUSBOOK_DATA_DIR on a persistent disk.');
 const dataDir=resolve(env.CAMPUSBOOK_DATA_DIR??resolve(root,'.local'));
 return {port,origin,dataDir,databaseUrl:env.DATABASE_URL,database:env.CAMPUSBOOK_DB??resolve(dataDir,'campusbook.sqlite'),host:hosted?'0.0.0.0':'127.0.0.1',hosted};
}
