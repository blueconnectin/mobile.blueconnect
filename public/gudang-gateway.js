import {applyAppBranding} from './app-branding.js';
// Fixed Gudang origin. Native Gudang accounts remain owned by the Gudang backend.
const UPSTREAM='https://gudang.blueconnect.id';
const PREFIX='/gudang';
const STATIC=new Set(['/','/index.html','/app.js','/styles.css','/manifest.webmanifest','/icons/gudang-logo.webp']);
const CSP="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; worker-src 'none'";
const COOKIE='__Secure-mobile_gudang_session';
export function gudangRequestCookie(header=''){
 const parts=header.split(';').map(v=>v.trim()).filter(v=>v.startsWith(COOKIE+'='));if(parts.length!==1)return '';
 const token=parts[0].slice(COOKIE.length+1);return /^[a-f0-9]{64}$/.test(token)?'__Host-gudang_session='+token:'';
}
export function gudangResponseCookie(raw){
 const match=String(raw||'').match(/^__Host-gudang_session=([a-f0-9]*)(?:;|$)/);if(!match||match[1]&&!/^[a-f0-9]{64}$/.test(match[1]))return null;
 const age=String(raw).match(/;\s*Max-Age=(-?\d+)/i)?.[1]||'28800';return COOKIE+'='+match[1]+'; Path=/gudang/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;
}
function error(message,status){return Response.json({error:message},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
export function rewriteGudang(text,path){
 text=applyAppBranding(text,'gudang');
 if(path==='/'||path==='/index.html')return text.replace('href="manifest.webmanifest"','href="/manifest.webmanifest"');
 return text;
}
function unavailablePage(){return new Response('<!doctype html><html lang="id"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Blueconnect Gudang</title><body><main style="max-width:440px;margin:15vh auto;padding:24px;font:16px/1.7 Arial;color:#642d10"><h1>Gudang &amp; Material</h1><p>Aplikasi belum dapat dibuka. Hubungi administrator atau coba beberapa saat lagi.</p><a href="/" style="color:#b65c1a">Kembali ke BCI Mobile</a></main></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':CSP}});}
export async function gudangGateway(request,fetchUpstream=fetch){
 const url=new URL(request.url);
 if(url.pathname===PREFIX)return Response.redirect(url.origin+PREFIX+'/'+url.search,307);
 const path=url.pathname.slice(PREFIX.length);
 if(/%2f|%5c|%2e|\\/i.test(path)||path.startsWith('//'))return error('Alamat Gudang tidak valid.',400);
 const api=path==='/api/gudang';
 if(!api&&!STATIC.has(path))return error('Halaman Gudang tidak tersedia.',404);
 if(api?request.method!=='POST':!['GET','HEAD'].includes(request.method))return error('Metode tidak didukung.',405);
 const headers=new Headers();let body;
 const cookie=gudangRequestCookie(request.headers.get('Cookie')||'');if(cookie)headers.set('Cookie',cookie);
 if(api){
  if(request.headers.get('Origin')!==url.origin||request.headers.get('Sec-Fetch-Site')==='cross-site')return error('Asal permintaan ditolak.',403);
  if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return error('Gunakan data JSON.',415);
  if(Number(request.headers.get('Content-Length'))>65536)return error('Data terlalu besar.',413);
  body=await request.text();if(new TextEncoder().encode(body).length>65536)return error('Data terlalu besar.',413);
  headers.set('Content-Type','application/json');headers.set('Origin',UPSTREAM);
 }
 const target=new URL(path,UPSTREAM);target.search=url.search;
 let response;try{response=await fetchUpstream(target.href,{method:request.method,headers,body,redirect:'manual',signal:AbortSignal.timeout(40000)});}catch{return api?error('Koneksi Gudang belum terkonfirmasi. Periksa riwayat sebelum mengulang penyimpanan.',503):unavailablePage();}
 // No redirects to an unrelated origin or HTML login: the Gudang API owns authentication.
 if(response.status>=300&&response.status<400)return error('Pengalihan Gudang tidak didukung.',502);
 const type=response.headers.get('Content-Type')||'application/octet-stream';
 if(api&&!type.includes('application/json'))return error('Respons Gudang tidak dapat dibaca.',502);
 const output=new Headers({'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':CSP,'X-Frame-Options':'DENY'});
 const cookies=typeof response.headers.getSetCookie==='function'?response.headers.getSetCookie():[response.headers.get('Set-Cookie')];
 for(const raw of cookies){const value=gudangResponseCookie(raw);if(value)output.append('Set-Cookie',value);}
 let result=request.method==='HEAD'?null:response.body;
 if(request.method!=='HEAD'&&(type.includes('text/html')||path==='/app.js')){const text=await response.text();if((path==='/'||path==='/index.html')&&(!response.ok||!text.includes('id="warehouse-app"')))return unavailablePage();result=rewriteGudang(text,path);}
 return new Response(result,{status:response.status,headers:output});
}


