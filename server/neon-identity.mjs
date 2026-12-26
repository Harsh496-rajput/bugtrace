import {createRemoteJWKSet,jwtVerify} from 'jose';
export function neonIdentity(baseUrl){
 const base=baseUrl.replace(/\/$/,'');
 const origin=new URL(base).origin;
 const keys=createRemoteJWKSet(new URL(base+'/.well-known/jwks.json'));
 return async token=>{
  if(!token)return null;
  try{
   const {payload}=await jwtVerify(token,keys,{algorithms:['EdDSA'],issuer:origin,audience:origin});
   if(typeof payload.sub!=='string'||!payload.sub||payload.banned===true)return null;
   return {id:payload.sub,email:typeof payload.email==='string'?payload.email:'Developer'};
  }catch{return null}
 };
}
