import test from 'node:test';
import assert from 'node:assert/strict';
import {followupGateway,rewriteFollowup} from '../public/followup-gateway.js';
const base='https://mobile.blueconnect.id';
test('Follow Up stays inside Mobile and only reviewed assets are exposed',async()=>{
 const redirect=await followupGateway(new Request(base+'/followup'));assert.equal(redirect.headers.get('location'),base+'/followup/');
 for(const path of ['/followup/secrets','/followup/api/sync/unknown','/followup/assets/../../secret'])assert.equal((await followupGateway(new Request(base+path),()=>{throw Error('unexpected fetch');})).status,404);
 let called;const res=await followupGateway(new Request(base+'/followup/app.js',{headers:{Cookie:'private-mobile-cookie',Authorization:'Bearer private'}}),async(url,init)=>{called={url,init};return new Response("const storageKey = 'starlite-follow-up-v1';");});
 assert.match(called.url,/3436c79582d8c668e9207ad55a43a3066501e0e5\/app.js$/);assert.equal([...called.init.headers].length,0);assert.match(await res.text(),/bci-mobile-followup-v1/);
});
test('API preserves native authentication without forwarding other application credentials',async()=>{
 let called;const req=new Request(base+'/followup/api/sync/state',{method:'PATCH',headers:{Origin:base,'Content-Type':'application/json','X-Followup-Key':'test-key',Cookie:'private',Authorization:'private'},body:'{"changes":[]}'});
 const res=await followupGateway(req,async(url,init)=>{called={url,init};return Response.json({error:'Akses perangkat tidak berlaku.'},{status:401,headers:{'Set-Cookie':'leak=1','Access-Control-Allow-Origin':'*'}});});
 assert.equal(res.status,401);assert.equal(res.headers.get('Set-Cookie'),null);assert.equal(res.headers.get('Access-Control-Allow-Origin'),null);assert.equal(called.init.headers.get('Origin'),null);assert.equal(called.init.headers.get('Cookie'),null);assert.equal(called.init.headers.get('Authorization'),null);assert.equal(called.init.headers.get('X-Followup-Key'),'test-key');assert.equal(new TextDecoder().decode(called.init.body),'{"changes":[]}');
});
test('cross-site mutations, unsupported methods, oversized streams and redirects fail closed',async()=>{
 const forbidden=()=>{throw Error('must not call backend');};
 assert.equal((await followupGateway(new Request(base+'/followup/api/sync/state',{method:'PATCH',headers:{Origin:'https://other.test'},body:'{}'}),forbidden)).status,403);
 assert.equal((await followupGateway(new Request(base+'/followup/api/sync/state',{headers:{'Sec-Fetch-Site':'cross-site'}}),forbidden)).status,403);
 assert.equal((await followupGateway(new Request(base+'/followup/api/sync/state',{method:'POST'}),forbidden)).status,405);
 assert.equal((await followupGateway(new Request(base+'/followup/api/sync/state',{method:'PATCH',headers:{Origin:base,'Content-Type':'application/json'},body:'x'.repeat(4*1024*1024+1)}),forbidden)).status,413);
 assert.equal((await followupGateway(new Request(base+'/followup/api/sync/state'),async()=>Response.redirect('https://other.test'))).status,502);
});
test('sync rewrite changes endpoint only and HTML keeps migration without a back button',()=>{
 const source="const syncEndpoint = supabaseProjectUrl\n ? new URL('/functions/v1/followup-sync', supabaseProjectUrl).href\n : '';\nlet connection = {token: '', pending: []};";
 assert.equal(rewriteFollowup(source,'/sync.js'),"const syncEndpoint = location.origin + '/followup/api/sync';\nlet connection = {token: '', pending: []};");
 for(const path of ['/','/index.html','/perangkat.html']){
  const html=rewriteFollowup('<head></head><body>',path);
  assert.doesNotMatch(html,/← BCI Mobile|<nav/);
  assert.match(html,/followup-migration\.js/);
 }
});
