import {test} from 'node:test';import assert from 'node:assert/strict';
import {invoiceGateway,invoiceRequestCookie,invoiceResponseCookie,rewriteInvoiceHtml} from '../public/invoice-gateway.js';
const base='https://mobile.blueconnect.id';
test('Invoice cookies are host-only, HttpOnly and isolated to invoice path',()=>{
 assert.equal(invoiceRequestCookie('firebase=secret; __Secure-mobile_invoice_session=abc.jwt.sig; other=secret'),'__Host-blueconnect_session=abc.jwt.sig');
 assert.equal(invoiceRequestCookie('__Host-blueconnect_session=other'),'');
 assert.equal(invoiceRequestCookie('__Secure-mobile_invoice_session=a; __Secure-mobile_invoice_session=b'),'');
 const c=invoiceResponseCookie('__Host-blueconnect_session=abc.jwt.sig; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=28800');
 assert.match(c,/^__Secure-mobile_invoice_session=abc.jwt.sig; Path=\/invoice\//);assert.match(c,/HttpOnly; Secure/);assert.doesNotMatch(c,/Domain=/);
 assert.match(invoiceResponseCookie('__Host-blueconnect_session=; Path=/; Max-Age=0'),/Max-Age=0$/);
 assert.equal(invoiceResponseCookie('unrelated=secret; Path=/'),null);
});
test('rewrite APIs, frame, assets and logout; remove separate installer and SW ownership',()=>{
 const text=rewriteInvoiceHtml('<link rel="manifest" href="/manifest.webmanifest"><img src="/icons/logo.png"><script>fetch(\'/api/me\');frame.src=\'/request-form\';window.location.replace(\'/\');</script><script>navigator.serviceWorker.register(\'/invoice-sw.js\',{scope:\'/\'}).catch(()=>{});</script>');
 assert.match(text,/\/invoice\/api\/me/);assert.match(text,/\/invoice\/request-form/);assert.match(text,/replace\('\/invoice\/'\)/);assert.match(text,/\/invoice\/icons\/logo.png/);assert.doesNotMatch(text,/register\('/);assert.match(text,/href="\/manifest.webmanifest"/);
});
test('fixed upstream receives only Invoice cookie and same-origin validated JSON',async()=>{
 let calls=0;const run=async(url,options)=>{calls++;assert.equal(url,'https://payment.blueconnect.id/api/auth/login');assert.equal(options.headers.get('Origin'),'https://payment.blueconnect.id');assert.equal(options.headers.get('Authorization'),null);assert.equal(options.headers.get('Cookie'),'__Host-blueconnect_session=abc');return Response.json({ok:true},{headers:{'Set-Cookie':'__Host-blueconnect_session=new; Path=/; HttpOnly; Secure; Max-Age=28800'}})};
 const request=origin=>new Request(base+'/invoice/api/auth/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:'mobile=not-forwarded; __Secure-mobile_invoice_session=abc',Authorization:'Bearer not-forwarded'},body:'{}'});
 assert.equal((await invoiceGateway(request('https://evil.example'),run)).status,403);assert.equal(calls,0);
 const result=await invoiceGateway(request(base),run);assert.equal(result.status,200);assert.match(result.headers.get('Set-Cookie'),/Path=\/invoice\//);assert.equal(result.headers.get('Cache-Control'),'no-store');
});
test('frame cookies preserved and iframe allowed only on same origin',async()=>{
 const r=await invoiceGateway(new Request(base+'/invoice/request-form?invoice=draft',{headers:{Cookie:'__Secure-mobile_invoice_session=abc'}}),async(url,options)=>{assert.equal(url,'https://payment.blueconnect.id/request-form?invoice=draft');assert.equal(options.headers.get('Cookie'),'__Host-blueconnect_session=abc');return new Response('<html>form</html>',{headers:{'Content-Type':'text/html'}})});
 assert.equal(r.headers.get('X-Frame-Options'),'SAMEORIGIN');assert.match(r.headers.get('Content-Security-Policy'),/frame-ancestors 'self'/);
});
test('unknown endpoints, service workers and external redirects blocked',async()=>{
 for(const path of ['/invoice-sw.js','/api/admin/users','//evil.example/','/icons/a%2fb.png']){const r=await invoiceGateway(new Request(base+'/invoice'+path),()=>{throw Error('must not fetch')});assert.ok([400,404].includes(r.status));}
 const r=await invoiceGateway(new Request(base+'/invoice/'),async()=>new Response(null,{status:302,headers:{Location:'https://evil.example'}}));assert.equal(r.status,502);
});

test('BCI routes and private evidence keep same-origin and native cookie boundaries',async()=>{
 const post=(path,origin=base)=>new Request(base+'/invoice'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:'__Secure-mobile_invoice_session=abc; other=private'},body:'{}'});
 for(const action of ['link','login','logout']){
  const path='/api/auth/bci-'+action;assert.equal((await invoiceGateway(post(path,'https://evil.test'),()=>{throw Error('must not fetch')})).status,403);
  const r=await invoiceGateway(post(path),async(url,options)=>{assert.equal(url,'https://payment.blueconnect.id'+path);assert.equal(options.headers.get('Cookie'),'__Host-blueconnect_session=abc');return Response.json({ok:true},{headers:{'Set-Cookie':'__Host-blueconnect_session=jwt; Path=/; HttpOnly; Secure; Max-Age=28800'}});});
  assert.equal(r.status,200);assert.match(r.headers.get('Set-Cookie'),/Path=\/invoice\/; HttpOnly; Secure/);
 }
 const r=await invoiceGateway(new Request(base+'/invoice/api/invoice-attachment?id=example&kind=payment',{headers:{Cookie:'__Secure-mobile_invoice_session=abc'}}),async(url,options)=>{assert.equal(url,'https://payment.blueconnect.id/api/invoice-attachment?id=example&kind=payment');assert.equal(options.headers.get('Cookie'),'__Host-blueconnect_session=abc');return new Response('synthetic',{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="sample.pdf"','Content-Security-Policy':"default-src 'none'; frame-ancestors 'self'; sandbox",'X-Frame-Options':'SAMEORIGIN'}});});
 assert.equal(r.status,200);assert.equal(r.headers.get('Content-Disposition'),'attachment; filename="sample.pdf"');assert.match(r.headers.get('Content-Security-Policy'),/sandbox/);assert.equal(r.headers.get('Cache-Control'),'private, no-store');
});
