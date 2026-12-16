import {test} from 'node:test';
import assert from 'node:assert/strict';
import {financeGateway,rewriteFinance,financeRequestCookie,financeResponseCookie} from '../public/finance-gateway.js';
const base='https://mobile.blueconnect.id';
test('Finance stays inside Mobile scope and rewrites its own assets and API',async()=>{
 let response=await financeGateway(new Request(base+'/finance'));assert.equal(response.headers.get('location'),base+'/finance/');
 const html=rewriteFinance('<head></head><img src="/icons/finance-logo.webp"><a class="brand" href="/">','/');assert.match(html,/\/icons\/apps\/finance-v1\.webp/);assert.match(html,/href="\/finance\/"/);assert.match(html,/manifest.webmanifest/);
 assert.equal(rewriteFinance("fetch('/api/finance',{})",'/app.js'),"fetch('/finance/api/finance',{})");
});
test('only fixed allowed Finance routes can be reached',async()=>{
 for(const path of ['/finance/arbitrary','/finance//evil.test','/finance/icons/unknown.png','/finance/%2fsecret']){const r=await financeGateway(new Request(base+path),()=>{throw Error('must not fetch')});assert.ok(r.status>=400)}
});
test('Finance API forwards only its explicit bearer, never Mobile cookies',async()=>{
 const request=new Request(base+'/finance/api/finance',{method:'POST',headers:{Origin:base,'Content-Type':'application/json',Authorization:'Bearer must-not-forward',Cookie:'portal=secret; invoice=secret; __Secure-mobile_finance_session='+ 'a'.repeat(64)},body:'{"action":"list"}'});
 const r=await financeGateway(request,async(url,opts)=>{assert.equal(url,'https://finance.blueconnect.id/api/finance');assert.equal(opts.headers.get('Cookie'),'__Host-finance_session='+ 'a'.repeat(64));assert.equal(opts.headers.get('Authorization'),null);assert.equal(opts.headers.get('Origin'),'https://finance.blueconnect.id');assert.equal(opts.body,'{"action":"list"}');return Response.json({error:'ACCESS_DENIED'},{status:403,headers:{'Set-Cookie':'unwanted=secret'}})});
 assert.equal(r.status,403);assert.equal(r.headers.get('Set-Cookie'),null);assert.equal(r.headers.get('Cache-Control'),'no-store');
});
test('cross-origin and oversized requests are refused',async()=>{
 for(const [headers,body,status]of [[{Origin:'https://evil.test'},'{}',403],[{Origin:base,Authorization:'Bearer test.token'},'x'.repeat(65537),413]]){
 const r=await financeGateway(new Request(base+'/finance/api/finance',{method:'POST',headers:{'Content-Type':'application/json',...headers},body}),()=>{throw Error('must not fetch')});assert.equal(r.status,status)}
});
test('redirects and unavailable origins cannot escape PWA or disguise API failure',async()=>{
 assert.equal((await financeGateway(new Request(base+'/finance/'),async()=>Response.redirect('https://evil.test'))).status,502);
 assert.equal((await financeGateway(new Request(base+'/finance/'),async()=>{throw Error('offline')})).status,503);
});

test('Finance cookies have an isolated path, preserve deletion and cannot leak other sessions',()=>{const token='a'.repeat(64);assert.equal(financeRequestCookie('portal=secret; __Secure-mobile_finance_session='+token),'__Host-finance_session='+token);assert.equal(financeRequestCookie('__Host-finance_session='+token),'');assert.match(financeResponseCookie('__Host-finance_session='+token+'; Max-Age=28800'),/Path=\/finance\/; HttpOnly; Secure/);assert.match(financeResponseCookie('__Host-finance_session=; Max-Age=0'),/Max-Age=0/);assert.equal(financeResponseCookie('__Host-invoice_session=other'),null);});

test('report scripts use fixed Finance assets within Mobile scope',async()=>{
 for(const path of ['/reports.js','/vendor/jspdf.umd.min.js']){
  const response=await financeGateway(new Request(base+'/finance'+path),async url=>{assert.equal(url,'https://finance.blueconnect.id'+path);return new Response('/* script */',{headers:{'Content-Type':'application/javascript'}})});
  assert.equal(response.status,200);assert.equal(response.headers.get('Content-Security-Policy').includes("script-src 'self'"),true);
 }
 const denied=await financeGateway(new Request(base+'/finance/vendor/arbitrary.js'),()=>{throw Error('must not fetch')});assert.equal(denied.status,404);
});
test('invoice documents have a bounded transport budget while normal API writes keep the small limit',async()=>{const make=body=>new Request(base+'/finance/api/finance',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(body)});let forwarded=false;const r=await financeGateway(make({action:'createInvoice',record:{documentFile:{data:Buffer.alloc(5*1024*1024).toString('base64')}}}),async(u,o)=>{forwarded=true;assert.equal(JSON.parse(o.body).action,'createInvoice');return Response.json({id:'saved'})});assert.equal(r.status,200);assert(forwarded);const stop=()=>{throw Error('must not fetch')};assert.equal((await financeGateway(make({action:'add',record:{description:'A'.repeat(70000)}}),stop)).status,413);assert.equal((await financeGateway(make({action:'createInvoice',record:{documentFile:{data:'A'.repeat(8*1024*1024)}}}),stop)).status,413);});
