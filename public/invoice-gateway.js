import {readBoundedBody} from './request-body.js';
// Fixed Invoice origin; authentication remains owned and checked by the Invoice backend.
const UPSTREAM='https://payment.blueconnect.id';
const PREFIX='/invoice';
const COOKIE='__Secure-mobile_invoice_session';
const ORIGINAL_COOKIE='__Host-blueconnect_session';
const ENDPOINTS=new Set(['/api/auth/config','/api/auth/login','/api/auth/register','/api/auth/logout','/api/auth/password','/api/auth/bci-link','/api/auth/bci-login','/api/auth/bci-logout','/api/accounts','/api/me','/api/portal','/api/payment','/api/config','/api/evidence','/api/submissions','/api/evidence-folder','/api/invoice-attachment']);
const CSP="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'self'; form-action 'none'; frame-src 'self' https://drive.google.com";
function error(message,status){return Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}});}
export function invoiceRequestCookie(header=''){
 const found=header.split(';').map(v=>v.trim()).filter(v=>v.startsWith(COOKIE+'='));
 if(found.length!==1)return '';
 const value=found[0].slice(COOKIE.length+1);
 return /^[A-Za-z0-9._~-]+$/.test(value)?ORIGINAL_COOKIE+'='+value:'';
}
export function invoiceResponseCookie(value){
 const match=String(value||'').match(/^__Host-blueconnect_session=([A-Za-z0-9._~-]*)(?:;|$)/);
 if(!match)return null;
 const age=String(value).match(/;\s*Max-Age=(-?\d+)/i)?.[1]||'28800';
 return COOKIE+'='+match[1]+'; Path=/invoice/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;
}
export function rewriteInvoiceHtml(text){
 // Invoice installation belongs to its independent origin, not the enclosing Mobile PWA.
 text=text.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi,(whole,code)=>code.includes("navigator.serviceWorker.register('/invoice-sw.js'")?'':whole);
 text=text.replace(/if\('serviceWorker' in navigator\)navigator\.serviceWorker\.getRegistrations\(\)\.then\([\s\S]*?\)\.catch\(\(\)=>\{\}\);/g,'');
 text=text.replace(/<link\b[^>]*rel=["']manifest["'][^>]*>/gi,'<link rel="manifest" href="/manifest.webmanifest">');
 text=text.replace(/\bid="(installInvoice|installInvoiceLogin)"/g,'id="$1" hidden');
 text=text.replace(/(["'`(])\/(?!\/)(api\/|icons\/|request-form\b)/g,'$1/invoice/$2');
 text=text.replace(/(location\.replace\()(['"])\/\2/g,"$1'/invoice/'");
 text=text.replaceAll('portal-active-draft-','mobile-invoice-active-draft-').replaceAll('portal-list-state-','mobile-invoice-list-state-');
 return text;
}
export async function invoiceGateway(request,fetchUpstream=fetch){
 const url=new URL(request.url);
 if(url.pathname===PREFIX)return Response.redirect(url.origin+PREFIX+'/'+url.search,307);
 const path=url.pathname.slice(PREFIX.length)||'/';
 if(/%2f|%5c|%2e|\\/i.test(path)||path.startsWith('//'))return error('Alamat Invoice tidak valid.',400);
 const api=ENDPOINTS.has(path);
 const page=['/','/index.html','/request-form'].includes(path);
 const icon=/^\/icons\/[A-Za-z0-9_.-]+\.png$/.test(path);
 if(!api&&!page&&!icon)return error('Halaman Invoice tidak tersedia.',404);
 if(path==='/api/invoice-attachment'&&request.method!=='GET')return error('Metode tidak didukung.',405);
 if(!['GET','HEAD','POST'].includes(request.method)||(!api&&request.method==='POST'))return error('Metode tidak didukung.',405);
 let body;
 if(request.method==='POST'){
  if(request.headers.get('Origin')!==url.origin||request.headers.get('Sec-Fetch-Site')==='cross-site')return error('Asal permintaan ditolak.',403);
  if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return error('Gunakan data JSON.',415);
  try{body=await readBoundedBody(request,14*1024*1024);}catch{return error('Data terlalu besar.',413);}
 }
 const headers=new Headers();
 const cookie=invoiceRequestCookie(request.headers.get('Cookie')||'');if(cookie)headers.set('Cookie',cookie);
 if(request.method==='POST'){headers.set('Origin',UPSTREAM);headers.set('Content-Type','application/json');}
 const target=new URL(path,UPSTREAM);target.search=url.search;
 let response;
 try{response=await fetchUpstream(target.href,{method:request.method,headers,redirect:'manual',signal:AbortSignal.timeout(95000),...(request.method==='POST'?{body}:{})});}
 catch{return error('Koneksi Invoice belum terkonfirmasi. Periksa riwayat sebelum mengulang penyimpanan.',503);}
 if(response.status>=300&&response.status<400){const next=new URL(response.headers.get('Location')||'/',target);if(next.origin!==UPSTREAM)return error('Pengalihan Invoice ditolak.',502);return Response.redirect(url.origin+PREFIX+next.pathname+next.search,307);}
 const type=response.headers.get('Content-Type')||'application/octet-stream';
 const output=new Headers({'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':CSP,'X-Frame-Options':path==='/request-form'?'SAMEORIGIN':'DENY'});
 if(path==='/api/invoice-attachment'){for(const key of ['Content-Disposition','Content-Security-Policy','X-Frame-Options']){const value=response.headers.get(key);if(value)output.set(key,value);}output.set('Cache-Control','private, no-store');}
 const cookies=typeof response.headers.getSetCookie==='function'?response.headers.getSetCookie():[response.headers.get('Set-Cookie')];
 for(const raw of cookies){const c=invoiceResponseCookie(raw);if(c)output.append('Set-Cookie',c);}
 let result=request.method==='HEAD'?null:response.body;
 if(request.method!=='HEAD'&&type.includes('text/html'))result=rewriteInvoiceHtml(await response.text());
 return new Response(result,{status:response.status,headers:output});
}
