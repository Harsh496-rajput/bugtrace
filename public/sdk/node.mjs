// Import from your Node application after configuring the server-only ingestion key.
export function createBugTrace({endpoint,key,environment='production',version='unversioned'}){
 async function capture(error,context={}){try{const e=error instanceof Error?error:new Error(String(error));const r=await fetch(endpoint.replace(/\/$/,'')+'/ingest',{method:'POST',headers:{'content-type':'application/json','x-bugtrace-key':key},body:JSON.stringify({message:e.message,type:e.name,stack:e.stack,environment,version,page:context.page,userId:context.userId,severity:context.severity||'error'}),signal:AbortSignal.timeout(5000)});return r.ok}catch{return false}}
 function middleware(err,req,res,next){void capture(err,{page:req.path});next(err)}
 return {capture,middleware}
}
