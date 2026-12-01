import {test} from 'node:test';
import assert from 'node:assert/strict';
import {financeGateway,rewriteFinance} from '../public/finance-gateway.js';
const base='https://mobile.blueconnect.id';
test('Finance stays inside Mobile scope and rewrites its own assets and API',async()=>{
 let response=await financeGateway(new Request(base+'/finance'));assert.equal(response.headers.get('location'),base+'/finance/');
 const html=rewriteFinance('<head></head><img src="/icons/finance-logo.webp"><a class="brand" href="/">','/');assert.match(html,/\/finance\/icons/);assert.match(html,/href="\/finance\/"/);assert.match(html,/manifest.webmanifest/);
 assert.equal(rewriteFinance("fetch('/api/finance',{})",'/app.js'),"fetch('/finance/api/finance',{})");
});
test('only fixed allowed Finance routes can be reached',async()=>{
 for(const path of ['/finance/arbitrary','/finance//evil.test','/finance/icons/unknown.png','/finance/%2fsecret']){const r=await financeGateway(new Request(base+path),()=>{throw Error('must not fetch')});assert.ok(r.status>=400)}
});
test('Finance API forwards only its explicit bearer, never Mobile cookies',async()=>{
 const request=new Request(base+'/finance/api/finance',{method:'POST',headers:{Origin:base,'Content-Type':'application/json',Authorization:'Bearer test.token.value',Cookie:'portal=secret; invoice=secret'},body:'{"action":"list"}'});
 const r=await financeGateway(request,async(url,opts)=>{assert.equal(url,'https://finance.blueconnect.id/api/finance');assert.equal(opts.headers.get('Cookie'),null);assert.equal(opts.headers.get('Authorization'),'Bearer test.token.value');assert.equal(opts.headers.get('Origin'),'https://finance.blueconnect.id');assert.equal(opts.body,'{"action":"list"}');return Response.json({error:'ACCESS_DENIED'},{status:403,headers:{'Set-Cookie':'unwanted=secret'}})});
 assert.equal(r.status,403);assert.equal(r.headers.get('Set-Cookie'),null);assert.equal(r.headers.get('Cache-Control'),'no-store');
});
test('cross-origin, missing identity and oversized requests are refused',async()=>{
 for(const [headers,body,status]of [[{Origin:'https://evil.test'},'{}',403],[{Origin:base},'{}',401],[{Origin:base,Authorization:'Bearer test.token'},'x'.repeat(65537),413]]){
 const r=await financeGateway(new Request(base+'/finance/api/finance',{method:'POST',headers:{'Content-Type':'application/json',...headers},body}),()=>{throw Error('must not fetch')});assert.equal(r.status,status)}
});
test('redirects and unavailable origins cannot escape PWA or disguise API failure',async()=>{
 assert.equal((await financeGateway(new Request(base+'/finance/'),async()=>Response.redirect('https://evil.test'))).status,502);
 assert.equal((await financeGateway(new Request(base+'/finance/'),async()=>{throw Error('offline')})).status,503);
});
