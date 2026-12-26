import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import handler from '../pages/api/backend/[...path].js';

test('bundled backend routes config, authenticated writes, ingestion and SDK without a separate server',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'bt-vercel-'));
 Object.assign(process.env,{NODE_ENV:'test',DEMO_MODE:'true',DATABASE_URL:'',REDIS_URL:'',PUBLIC_API_BASE:'',DATA_FILE:join(dir,'state.json')});
 const server=createServer(handler);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const headers={Authorization:'Bearer local-demo-only','Content-Type':'application/json'};
 try {
  for(const prefix of ['/backend','/api/backend']) {
   const response=await fetch(base+prefix+'/api/config');
   assert.equal(response.status,200);
   const config=await response.json();
   assert.equal(config.apiBase,'/backend');
   assert.equal(config.realtime,false);
  }
  assert.equal((await fetch(base+'/backend/api/state')).status,401);
  const response=await fetch(base+'/backend/api/projects',{method:'POST',headers,body:JSON.stringify({name:'Bundled API test'})});
  assert.equal(response.status,201);
  const project=await response.json();
  const sent=await fetch(base+'/backend/ingest',{method:'POST',headers:{'Content-Type':'application/json','X-BugTrace-Key':project.secret},body:JSON.stringify({message:'Serverless test error'})});
  assert.equal(sent.status,202);
  const state=await (await fetch(base+'/backend/api/state',{headers})).json();
  assert.equal(state.issues.length,1);
  assert.ok(!JSON.stringify(state).includes(project.secret));
  assert.equal((await fetch(base+'/backend/sdk.js')).status,200);
  assert.equal((await fetch(base+'/backend/api/projects',{method:'POST',headers,body:'{'})).status,400);
 } finally {
  await new Promise(resolve=>server.close(resolve));
  await rm(dir,{recursive:true,force:true});
 }
});
