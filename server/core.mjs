import {createHash,randomBytes,randomUUID} from 'node:crypto';
export const hash=v=>createHash('sha256').update(String(v)).digest('hex');
export const key=()=> 'bt_'+randomBytes(24).toString('base64url');
export const empty=()=>({projects:[],issues:[],events:[],alerts:[],releases:[]});
export class InputError extends Error{}
export function redact(value,max=2000){
 return String(value??'').slice(0,max*2)
 .replace(/(bearer\s+)[\w.\-~+/=]+/gi,'$1[REDACTED]')
 .replace(/\b(?:sk|pk|bt)_[A-Za-z0-9_-]{12,}\b/g,'[REDACTED]')
 .replace(/\b(?:sk-(?:or-v1-|proj-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9_]{25,}|github_pat_[A-Za-z0-9_]{30,}|AIza[A-Za-z0-9_-]{35}|re_[A-Za-z0-9_-]{20,})\b/g,'[REDACTED]')
 .replace(/((?:password|passwd|secret|authorization|api[_-]?key|access[_-]?token|refresh[_-]?token)\s*[:=]\s*)[^\s,;]+/gi,'$1[REDACTED]')
 .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[EMAIL]')
 .replace(/(https?:\/\/[^\s?#]+)[?#][^\s]*/gi,'$1')
 .slice(0,max);
}
export function eventInput(body={}){
 if(!body||typeof body!=='object'||Array.isArray(body)||typeof body.message!=='string'||!body.message.trim())throw new InputError('A nonempty message is required');
 const severity=['error','warning','info','fatal'].includes(body.severity)?body.severity:'error';
 const stack=redact(body.stack,8000),message=redact(body.message,500),type=redact(body.type||'Error',80);
 const rawPage=String(body.page||'');let page='';
 try{const u=new URL(rawPage);page=u.origin+u.pathname}catch{page=rawPage.split(/[?#]/)[0]}
 const frame=stack.split('\n').find(l=>/^\s*at\s|@.*:\d+/.test(l))?.trim()||'';
 const fingerprint=hash(type+'\n'+message.replace(/\b\d{4,}\b/g,'#')+'\n'+frame.replace(/:\d+:\d+/g,':#:#'));
 return {message,type,stack,severity,environment:redact(body.environment||'production',40),version:redact(body.version||'unversioned',40),page:redact(page,500),userHash:body.userId?hash(String(body.userId).slice(0,200)):null,fingerprint};
}
export const workspacePublic=s=>({projects:s.projects.map(({keyHash,...p})=>p),issues:s.issues,events:s.events.map(({userHash,...e})=>e),alerts:s.alerts,releases:s.releases});
export function addProject(s, name, environment='production'){
 name=redact(name,80).trim();if(!name)throw new InputError('Application name required');
 if(s.projects.length>=50)throw new InputError('Maximum 50 applications per workspace');
 const secret=key(),p={id:randomUUID(),name,environment:redact(environment,40),createdAt:new Date().toISOString(),keyHash:hash(secret),alertsEnabled:true};
 s.projects.push(p);return {project:{...p,keyHash:undefined},secret};
}
export function ingest(s,projectId,data,now=new Date()){
 const p=s.projects.find(p=>p.id===projectId);if(!p)throw new InputError('Application not found');
 const t=now.toISOString(),input=eventInput(data);
 // User identifiers are pseudonymous and isolated per application.
 const userHash=input.userHash?hash(p.id+input.userHash):null;
 let issue=s.issues.find(i=>i.projectId===projectId&&i.fingerprint===input.fingerprint);
 const isNew=!issue,regression=issue?.status==='resolved';
 if(!issue){
  if(s.issues.length>=2000){const oldest=s.issues.findLastIndex(i=>i.status==='resolved');if(oldest<0)throw new InputError('Issue capacity reached; resolve old issues'); const [removed]=s.issues.splice(oldest,1);s.events=s.events.filter(e=>e.issueId!==removed.id)}
  issue={id:randomUUID(),projectId,fingerprint:input.fingerprint,title:input.message,type:input.type,severity:input.severity,status:'open',count:0,users:[],affectedUsers:0,firstSeen:t,lastSeen:t,environment:input.environment,version:input.version,stack:input.stack,assignee:'',notes:[]};s.issues.unshift(issue);
 }
 issue.count++;issue.lastSeen=t;issue.status=regression?'open':issue.status;issue.stack=input.stack||issue.stack;issue.environment=input.environment;issue.version=input.version;
 if(userHash&&!issue.users.includes(userHash)&&issue.users.length<1000)issue.users.push(userHash);
 issue.affectedUsers=issue.users.length;
 const event={id:randomUUID(),issueId:issue.id,projectId,time:t,...input,userHash};s.events.unshift(event);s.events=s.events.slice(0,5000);
 if(!s.releases.some(r=>r.projectId===projectId&&r.version===input.version))s.releases.unshift({projectId,version:input.version,time:t});s.releases=s.releases.slice(0,500);
 let alert=null;
 if(p.alertsEnabled&&(isNew||regression)&&['error','fatal'].includes(input.severity)){
  alert={id:randomUUID(),issueId:issue.id,projectId,title:(regression?'Regression: ':'New issue: ')+issue.title,time:t,read:false};s.alerts.unshift(alert);s.alerts=s.alerts.slice(0,500);
 }
 return {issueId:issue.id,eventId:event.id,alert};
}
export function updateIssue(s,id,patch,actor='Developer'){
 const i=s.issues.find(i=>i.id===id);if(!i)throw new InputError('Issue not found');
 if(patch.status!==undefined){if(!['open','resolved','ignored'].includes(patch.status))throw new InputError('Invalid status');i.status=patch.status}
 if(patch.assignee!==undefined)i.assignee=redact(patch.assignee,80);
 if(patch.note){i.notes.unshift({text:redact(patch.note,1000),actor:redact(actor,80),time:new Date().toISOString()});i.notes=i.notes.slice(0,100)}
 return i;
}
export function publicState(s){return {...workspacePublic(s),issues:s.issues.map(({users,...i})=>i)}}
