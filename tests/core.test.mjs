import test from 'node:test';
import assert from 'node:assert/strict';
import {empty,addProject,ingest,updateIssue,publicState,eventInput,InputError,hash} from '../server/core.mjs';
import {FileStore} from '../server/store.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('same exception groups within application, not across applications',()=>{const s=empty(),a=addProject(s,'A'),b=addProject(s,'B');const e={message:'Test failure',stack:'Error: Test failure\n at fn (a.js:1:3)',userId:'user'};const first=ingest(s,a.project.id,e),second=ingest(s,a.project.id,e),third=ingest(s,b.project.id,e);assert.equal(first.issueId,second.issueId);assert.notEqual(first.issueId,third.issueId);assert.equal(s.issues.find(i=>i.id===first.issueId).count,2);assert.equal(s.issues.find(i=>i.id===first.issueId).affectedUsers,1)});
test('resolved issue reopens and creates regression alert',()=>{const s=empty(),p=addProject(s,'A'),e={message:'Oops'};const a=ingest(s,p.project.id,e);updateIssue(s,a.issueId,{status:'resolved'});const b=ingest(s,p.project.id,e);assert.match(b.alert.title,/Regression/);assert.equal(s.issues[0].status,'open')});
test('keys and identifiers are not exposed in dashboard',()=>{const s=empty(),p=addProject(s,'A');ingest(s,p.project.id,{message:'test',userId:'secret-user'});const out=JSON.stringify(publicState(s));assert.ok(!out.includes(p.secret));assert.ok(!out.includes('keyHash'));assert.ok(!out.includes('userHash'));assert.ok(!out.includes('secret-user'));assert.equal(s.projects[0].keyHash,hash(p.secret))});
test('sanitizes common credentials, emails and query strings',()=>{const e=eventInput({message:'password=abc123 Bearer abc.def.ghi user@example.com',page:'https://example.com/path?token=secret#fragment'});assert.ok(!e.message.includes('abc123'));assert.ok(!e.message.includes('abc.def.ghi'));assert.ok(!e.message.includes('user@example.com'));assert.equal(e.page,'https://example.com/path')});
test('invalid payload rejected',()=>assert.throws(()=>eventInput({message:5}),InputError));
test('file storage persistence, ownership and serialized writes',async()=>{const dir=await mkdtemp(join(tmpdir(),'bugtrace-'));try{let s=new FileStore(join(dir,'data.json'));const p=await s.mutate('a',x=>addProject(x,'A'));await Promise.all(Array.from({length:10},()=>s.mutate('a',x=>ingest(x,p.project.id,{message:'Burst'}))));s=new FileStore(join(dir,'data.json'));assert.equal((await s.get('a')).issues[0].count,10);assert.deepEqual((await s.get('b')).projects,[]);assert.equal((await s.lookup(hash(p.secret))).owner,'a')}finally{await rm(dir,{recursive:true,force:true})}});

test('redacts common standalone provider token formats',()=>{const samples=['sk-or-v1-'+'a'.repeat(48),'sk-proj-'+'b'.repeat(48),'ghp_'+'c'.repeat(36),'re_'+'d'.repeat(32),'AIza'+'e'.repeat(35)];const e=eventInput({message:samples.join(' '),stack:samples.join(' ')});for(const token of samples){assert.ok(!e.message.includes(token));assert.ok(!e.stack.includes(token))}});

test('capacity evicts the oldest resolved issue',()=>{const s=empty(),p=addProject(s,'A');s.issues=Array.from({length:2000},(_,i)=>({id:String(i),status:i===2||i===1999?'resolved':'open'}));ingest(s,p.project.id,{message:'New issue'});assert.ok(s.issues.some(i=>i.id==='2'));assert.ok(!s.issues.some(i=>i.id==='1999'))});
