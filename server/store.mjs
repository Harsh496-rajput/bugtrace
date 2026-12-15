import { readFile,writeFile,mkdir,rename } from 'node:fs/promises';
import {dirname} from 'node:path';
import {empty} from './core.mjs';
export class FileStore {
 constructor(path){this.path=path;this.queue=Promise.resolve()}
 async all(){try{return JSON.parse(await readFile(this.path,'utf8'))}catch(e){if(e.code==='ENOENT')return {};throw e}}
 async get(id){return (await this.all())[id]||empty()}
 async lookup(hash){const data=await this.all();for(const [owner,state] of Object.entries(data)){const project=state.projects.find(p=>p.keyHash===hash);if(project)return {owner,projectId:project.id}}return null}
 mutate(id,fn){const run=this.queue.then(async()=>{const data=await this.all(),state=data[id]||empty(),result=fn(state);data[id]=state;await mkdir(dirname(this.path),{recursive:true});await writeFile(this.path+'.tmp',JSON.stringify(data),{mode:0o600});await rename(this.path+'.tmp',this.path);return result});this.queue=run.catch(()=>{});return run}
}
export class PostgresStore {
 constructor(pool){this.pool=pool}
 async get(id){const r=await this.pool.query('SELECT data FROM workspaces WHERE owner_id=$1',[id]);return r.rows[0]?.data||empty()}
 async lookup(hash){const r=await this.pool.query('SELECT owner_id AS owner, project_id AS "projectId" FROM project_keys WHERE key_hash=$1',[hash]);return r.rows[0]||null}
 async mutate(id,fn){const c=await this.pool.connect();try{await c.query('BEGIN');await c.query('INSERT INTO workspaces(owner_id,data) VALUES($1,$2) ON CONFLICT DO NOTHING',[id,JSON.stringify(empty())]);const r=await c.query('SELECT data FROM workspaces WHERE owner_id=$1 FOR UPDATE',[id]);const s=r.rows[0].data,result=fn(s);await c.query('UPDATE workspaces SET data=$2 WHERE owner_id=$1',[id,JSON.stringify(s)]);await c.query('DELETE FROM project_keys WHERE owner_id=$1',[id]);for(const p of s.projects)await c.query('INSERT INTO project_keys(key_hash,owner_id,project_id) VALUES($1,$2,$3)',[p.keyHash,id,p.id]);await c.query('COMMIT');return result}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}
}
