/* BugTrace browser SDK. Ingestion key grants write-only access to one application. */
(function(global){
 let config=null,installed=false;
 function capture(error,extra={}){
  if(!config)return Promise.resolve(false);
  const e=error instanceof Error?error:new Error(String(error));
  return fetch(config.endpoint.replace(/\/$/,'')+'/ingest',{method:'POST',headers:{'Content-Type':'application/json','X-BugTrace-Key':config.key},body:JSON.stringify({message:e.message,type:e.name,stack:e.stack,environment:config.environment,version:config.version,page:location.origin+location.pathname,userId:config.userId,severity:extra.severity||'error'}),keepalive:true}).then(r=>r.ok).catch(()=>false);
 }
 global.BugTrace={init(options){if(!options?.key||!options?.endpoint)throw Error('BugTrace key and endpoint required');config={...options};if(installed)return;installed=true;global.addEventListener('error',e=>{if(e.error)capture(e.error);else if(e.message)capture(e.message)});global.addEventListener('unhandledrejection',e=>capture(e.reason))},setUser(id){if(config)config.userId=id},capture};
})(window);
