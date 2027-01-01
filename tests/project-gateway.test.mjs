import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectGateway,rewriteProjectText} from '../public/project-gateway.js';
const base='https://mobile.blueconnect.id';
test('pilot canonical URL and fixed resource mapping',async()=>{
 let calls=0;const redirect=await projectGateway(new Request(base+'/project'),()=>{calls++});assert.equal(redirect.headers.get('Location'),base+'/project/');assert.equal(calls,0);
 const r=await projectGateway(new Request(base+'/project/native-assets/abcd.js'),async(url,init)=>{assert.equal(url,'https://project.blueconnect.id/native-assets/abcd.js');assert.equal(init.headers.get('Cookie'),null);return new Response("fetch('/api/rpc');localStorage.getItem('STARLITE_SESSION_TOKEN')",{headers:{'Content-Type':'application/javascript','Set-Cookie':'private=1','Service-Worker-Allowed':'/'}})});
 const text=await r.text();assert.match(text,/\/project\/api\/rpc/);assert.match(text,/MOBILE_PROJECT_SESSION_TOKEN/);assert.equal(r.headers.get('Set-Cookie'),null);assert.equal(r.headers.get('Service-Worker-Allowed'),null);assert.equal(r.headers.get('Cache-Control'),'no-store');
});
test('HTML assets stay in project prefix while Mobile owns installation',()=>{
 const text=rewriteProjectText('<html><head><base target="_top"><script src="/native-assets/abcd.js"></script><script src="/pwa.js" defer></script><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icons/favicon.png"></head><body><img src="/Project_logo.png"></body></html>','html');
 assert.match(text,/src="\/project\/native-assets\/abcd.js"/);assert.match(text,/href="\/manifest.webmanifest"/);assert.match(text,/href="\/project\/icons\/favicon.png"/);assert.doesNotMatch(text,/pwa.js/);assert.doesNotMatch(text,/Portal Mobile|← Mobile Blueconnect/);
});
test('RPC verifies browser origin and forwards session body only to fixed Project endpoint',async()=>{
 let count=0;const rpc=async(url,init)=>{count++;assert.equal(url,'https://project.blueconnect.id/api/rpc');assert.equal(init.headers.get('Origin'),'https://project.blueconnect.id');assert.equal(init.headers.get('Authorization'),null);assert.equal(await new Response(init.body).text(),'{"method":"checkSession"}');return Response.json({ok:true,result:{success:false}})};
 const post=origin=>new Request(base+'/project/api/rpc',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Authorization:'Bearer unrelated-mobile-token'},body:'{"method":"checkSession"}'});
 assert.equal((await projectGateway(post('https://evil.example'),rpc)).status,403);assert.equal(count,0);
 const response=await projectGateway(post(base),rpc);assert.equal(response.status,200);assert.equal(count,1);assert.equal((await response.json()).ok,true);
});
test('worker, SSO, traversal, unexpected routes and external redirects fail closed',async()=>{
 for(const path of ['/sw.js','/pwa.js','/portal-login.html','/api/admin/users','/icons/%2ffile.png','//evil.example']){
 const r=await projectGateway(new Request(base+'/project'+path),()=>{throw Error('must not fetch')});assert.ok([400,404].includes(r.status),path);
 }
 const r=await projectGateway(new Request(base+'/project/'),async()=>new Response(null,{status:302,headers:{Location:'https://evil.example/'}}));assert.equal(r.status,502);
});

test('Project opening status disappears but startup failure recovery remains',()=>{
 const html='<html><head></head><body id="projectTheme"><div id="initialLoader"><div class="initialLoaderBox"><div class="initialLoaderStatus" role="status"><span class="loaderSpinner"></span><div><strong>Menyiapkan Portal Projek</strong><p>Memeriksa sesi Anda...</p></div></div><div id="initialBootFailure" class="initialBootFailure hidden"><span id="initialBootFailureDetail">Error</span><button onclick="location.reload()">Muat ulang</button></div></div></div><section id="loginView"></section></body></html>';
 const result=rewriteProjectText(html,'html');
 assert.doesNotMatch(result,/Menyiapkan Portal Projek|Memeriksa sesi Anda/);
 assert.match(result,/id="initialBootFailure"/);assert.match(result,/id="initialBootFailureDetail"/);
 assert.match(result,/onclick="location.reload\(\)"/);
 assert.match(result,/id="loginView"/);assert.match(result,/mobile-project-startup/);
 const silent=rewriteProjectText(html.replace(/<div class="initialLoaderStatus"[^>]*>[\s\S]*?<\/div>\s*<\/div>/,'<div class="initialLoaderStatus" hidden aria-hidden="true"><div></div></div>'),"html");
 assert.match(silent,/id="initialBootFailure"/);assert.match(silent,/id="initialBootFailureDetail"/);
});

test('Project page permits OSM tile images through Mobile without broadening scripts or API connections', async () => {
 const response=await projectGateway(new Request('https://mobile.blueconnect.id/project/'),async()=>new Response('<html></html>',{headers:{'Content-Type':'text/html'}}));
 const csp=response.headers.get('Content-Security-Policy');
 const images=csp.match(/img-src ([^;]+)/)[1].split(' ');
 assert(images.includes('https://tile.openstreetmap.org'));
 assert(!images.includes('https:'));assert(!images.includes('*'));assert(!images.includes('https://*.openstreetmap.org'));
 assert.equal(csp.match(/script-src ([^;]+)/)[1],"'self' 'unsafe-inline'");
 assert.equal(csp.match(/connect-src ([^;]+)/)[1],"'self'");
 assert.equal(response.headers.get('Referrer-Policy'),'strict-origin-when-cross-origin');
 assert.equal(response.headers.get('Cache-Control'),'no-store');
});
