import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {io} from 'socket.io-client';
test('real API: auth, SDK ingestion, live event, duplicate grouping, issue resolution and regression',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'bt-api-')),port=43187,url='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,NODE_ENV:'test',PORT:String(port),DEMO_MODE:'true',DATA_FILE:join(dir,'data.json'),DATABASE_URL:'',REDIS_URL:''},stdio:'ignore'});
 let socket;
 try{
  for(let n=0;n<80;n++){try{if((await fetch(url+'/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
  const auth={'Authorization':'Bearer local-demo-only','Content-Type':'application/json'};
  const call=(path,method='GET',body)=>fetch(url+path,{method,headers:auth,...(body?{body:JSON.stringify(body)}:{})});
  assert.equal((await fetch(url+'/api/state')).status,401);
  const p=await (await call('/api/projects','POST',{name:'Taviro test'})).json();assert.ok(p.secret);
  socket=io(url,{auth:{token:'local-demo-only'},transports:['websocket']});await new Promise((resolve,reject)=>{socket.once('connect',resolve);socket.once('connect_error',reject)});
  const update=new Promise(r=>socket.once('updated',r));
  const send=(key)=>fetch(url+'/ingest',{method:'POST',headers:{'Content-Type':'application/json','X-BugTrace-Key':key},body:JSON.stringify({message:'Real test error',stack:'Error: Real test error\n at main (app.js:42:3)',version:'1.2.3',userId:'u1'})});
  assert.equal((await send('wrong')).status,401);const r=await send(p.secret);assert.equal(r.status,202);const first=await r.json();await update;
  assert.equal((await send(p.secret)).status,202);let state=await (await call('/api/state')).json();assert.equal(state.issues[0].count,2);assert.equal(state.issues[0].affectedUsers,1);assert.equal(state.alerts.length,1);
  assert.equal((await call('/api/issues/'+first.issueId,'PATCH',{status:'resolved',note:'Fixed'})).status,200);
  await send(p.secret);state=await (await call('/api/state')).json();assert.equal(state.issues[0].status,'open');assert.equal(state.alerts.length,2);assert.equal(state.issues[0].notes.length,1);
  assert.ok(!JSON.stringify(state).includes(p.secret));assert.equal((await fetch(url+'/sdk.js')).status,200);
 }finally{socket?.disconnect();child.kill();await new Promise(r=>child.once('exit',r));await rm(dir,{recursive:true,force:true})}
});
