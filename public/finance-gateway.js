import {applyAppBranding} from './app-branding.js';
// Fixed Finance origin. Native Finance accounts remain owned by the Finance backend.
const UPSTREAM='https://finance.blueconnect.id';
const PREFIX='/finance';
const STATIC=new Set(['/','/index.html','/app.js','/styles.css','/reports.js','/vendor/jspdf.umd.min.js','/icons/finance-logo.webp','/icons/favicon.png','/icons/apple-touch-icon.png']);
const CSP="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; worker-src 'none'";
const COOKIE='__Secure-mobile_finance_session';
export function financeRequestCookie(header=''){
 const parts=header.split(';').map(v=>v.trim()).filter(v=>v.startsWith(COOKIE+'='));if(parts.length!==1)return '';
 const token=parts[0].slice(COOKIE.length+1);return /^[a-f0-9]{64}$/.test(token)?'__Host-finance_session='+token:'';
}
export function financeResponseCookie(raw){
 const match=String(raw||'').match(/^__Host-finance_session=([a-f0-9]*)(?:;|$)/);if(!match||match[1]&&!/^[a-f0-9]{64}$/.test(match[1]))return null;
 const age=String(raw).match(/;\s*Max-Age=(-?\d+)/i)?.[1]||'28800';return COOKIE+'='+match[1]+'; Path=/finance/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;
}
function error(message,status){return Response.json({error:message},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
export function rewriteFinance(text,path){
 if(path==='/'||path==='/index.html')return applyAppBranding(text.replace(/(["'])\/icons\//g,'$1/finance/icons/').replace('class="brand" href="/"','class="brand" href="/finance/"').replace('</head>','<link rel="manifest" href="/manifest.webmanifest"></head>'),'finance');
 if(path==='/app.js')return text.replace("fetch('/api/finance'","fetch('/finance/api/finance'");
 return text;
}
async function financeReadBody(request){
 const reader=request.body?.getReader();if(!reader)return '';const decoder=new TextDecoder();let text='',bytes=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>8*1024*1024){await reader.cancel();throw Error('TOO_LARGE')}text+=decoder.decode(value,{stream:true});}return text+decoder.decode();}finally{reader.releaseLock()}
}
export async function financeGateway(request,fetchUpstream=fetch){
 const url=new URL(request.url);
 if(url.pathname===PREFIX)return Response.redirect(url.origin+PREFIX+'/'+url.search,307);
 const path=url.pathname.slice(PREFIX.length);
 if(/%2f|%5c|%2e|\\/i.test(path)||path.startsWith('//'))return error('Alamat Finance tidak valid.',400);
 const api=path==='/api/finance';
 if(!api&&!STATIC.has(path))return error('Halaman Finance tidak tersedia.',404);
 if(api?request.method!=='POST':!['GET','HEAD'].includes(request.method))return error('Metode tidak didukung.',405);
 const headers=new Headers();let body;
 const cookie=financeRequestCookie(request.headers.get('Cookie')||'');if(cookie)headers.set('Cookie',cookie);
 if(api){
  if(request.headers.get('Origin')!==url.origin||request.headers.get('Sec-Fetch-Site')==='cross-site')return error('Asal permintaan ditolak.',403);
  if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return error('Gunakan data JSON.',415);
  if(Number(request.headers.get('Content-Length'))>8*1024*1024)return error('Data terlalu besar.',413);
  try{body=await financeReadBody(request);}catch{return error('Data terlalu besar.',413);}
  if(new TextEncoder().encode(body).length>65536){let payload;try{payload=JSON.parse(body);}catch{return error('Data terlalu besar.',413);}if(payload.action!=='createInvoice'||!payload.record?.documentFile)return error('Data terlalu besar.',413);}
  headers.set('Content-Type','application/json');headers.set('Origin',UPSTREAM);
 }
 const target=new URL(path,UPSTREAM);target.search=url.search;
 let response;try{response=await fetchUpstream(target.href,{method:request.method,headers,body,redirect:'manual',signal:AbortSignal.timeout(90000)});}catch{return error('Koneksi Finance belum terkonfirmasi. Periksa riwayat sebelum mengulang penyimpanan.',503);}
 // No redirects to an unrelated origin or HTML login: the Finance API owns authentication.
 if(response.status>=300&&response.status<400)return error('Pengalihan Finance tidak didukung.',502);
 const type=response.headers.get('Content-Type')||'application/octet-stream';
 if(api&&!type.includes('application/json'))return error('Respons Finance tidak dapat dibaca.',502);
 const output=new Headers({'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':CSP,'X-Frame-Options':'DENY'});
 const cookies=typeof response.headers.getSetCookie==='function'?response.headers.getSetCookie():[response.headers.get('Set-Cookie')];
 for(const raw of cookies){const value=financeResponseCookie(raw);if(value)output.append('Set-Cookie',value);}
 let result=request.method==='HEAD'?null:response.body;
 if(request.method!=='HEAD'&&(type.includes('text/html')||path==='/app.js'))result=rewriteFinance(await response.text(),path);
 return new Response(result,{status:response.status,headers:output});
}

