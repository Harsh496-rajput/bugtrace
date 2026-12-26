import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {generateKeyPair,exportJWK,SignJWT} from 'jose';
import {neonIdentity} from '../server/neon-identity.mjs';

test('Neon identity verifies issuer, audience, expiry and account status',async()=>{
 const {privateKey,publicKey}=await generateKeyPair('EdDSA');
 const jwk={...await exportJWK(publicKey),kid:'test-key',alg:'EdDSA',use:'sig'};
 const server=createServer((_req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify({keys:[jwk]}))});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const verify=neonIdentity(origin+'/neondb/auth');
 const sign=(claims={})=>new SignJWT({sub:'owner-123',email:'test@example.invalid',iss:origin,aud:origin,exp:Math.floor(Date.now()/1000)+60,...claims}).setProtectedHeader({alg:'EdDSA',kid:'test-key'}).sign(privateKey);
 try{
  assert.deepEqual(await verify(await sign()),{id:'owner-123',email:'test@example.invalid'});
  assert.equal(await verify('local-demo-only'),null);
  assert.equal(await verify(await sign({iss:'https://other.example'})),null);
  assert.equal(await verify(await sign({aud:'https://other.example'})),null);
  assert.equal(await verify(await sign({exp:1})),null);
  assert.equal(await verify(await sign({banned:true})),null);
 }finally{await new Promise(resolve=>server.close(resolve))}
});
