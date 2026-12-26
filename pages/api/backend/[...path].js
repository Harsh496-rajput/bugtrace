import {createBackend} from '../../../server/app.mjs';

export const config={api:{bodyParser:false,externalResolver:true},maxDuration:30};
let backend;
export default async function handler(req,res){
 try {
  backend ||= createBackend({realtime:false}).catch(error=>{backend=undefined;throw error});
  const {app}=await backend;
  // Next rewrites preserve the original URL; direct API requests use the internal prefix.
  req.url=req.url.replace(/^\/(?:api\/)?backend(?=\/|\?|$)/,'')||'/';
  return app(req,res);
 } catch {
  res.status(503).json({error:'Backend is not configured. Check database and authentication settings.'});
 }
}
