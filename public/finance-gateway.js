// Fixed Finance origin. Finance's Firebase identity and admin checks remain authoritative.
const UPSTREAM='https://finance.blueconnect.id';
const PREFIX='/finance';
const STATIC=new Set(['/','/index.html','/app.js','/styles.css','/icons/finance-logo.webp','/icons/favicon.png','/icons/apple-touch-icon.png']);
const CSP="default-src 'self'; script-src 'self' https://www.gstatic.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com; frame-src https://blue-connect-mobile.firebaseapp.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; worker-src 'none'";
function error(message,status){return Response.json({error:message},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
export function rewriteFinance(text,path){
 if(path==='/'||path==='/index.html')return text.replace(/(["'])\/icons\//g,'$1/finance/icons/').replace('class="brand" href="/"','class="brand" href="/finance/"').replace('</head>','<link rel="manifest" href="/manifest.webmanifest"></head>');
 if(path==='/app.js')return text.replace("fetch('/api/finance'","fetch('/finance/api/finance'");
 return text;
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
 if(api){
  if(request.headers.get('Origin')!==url.origin||request.headers.get('Sec-Fetch-Site')==='cross-site')return error('Asal permintaan ditolak.',403);
  if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return error('Gunakan data JSON.',415);
  const bearer=request.headers.get('Authorization')||'';
  if(!/^Bearer [A-Za-z0-9._-]+$/.test(bearer)||bearer.length>16007)return error('UNAUTHENTICATED',401);
  if(Number(request.headers.get('Content-Length'))>65536)return error('Data terlalu besar.',413);
  body=await request.text();if(new TextEncoder().encode(body).length>65536)return error('Data terlalu besar.',413);
  headers.set('Authorization',bearer);headers.set('Content-Type','application/json');headers.set('Origin',UPSTREAM);
 }
 const target=new URL(path,UPSTREAM);target.search=url.search;
 let response;try{response=await fetchUpstream(target.href,{method:request.method,headers,body,redirect:'manual',signal:AbortSignal.timeout(40000)});}catch{return error('Koneksi Finance belum terkonfirmasi. Periksa riwayat sebelum mengulang penyimpanan.',503);}
 // No redirects to an unrelated origin or HTML login: the Finance API owns authentication.
 if(response.status>=300&&response.status<400)return error('Pengalihan Finance tidak didukung.',502);
 const type=response.headers.get('Content-Type')||'application/octet-stream';
 if(api&&!type.includes('application/json'))return error('Respons Finance tidak dapat dibaca.',502);
 const output=new Headers({'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':CSP,'X-Frame-Options':'DENY'});
 let result=request.method==='HEAD'?null:response.body;
 if(request.method!=='HEAD'&&(type.includes('text/html')||path==='/app.js'))result=rewriteFinance(await response.text(),path);
 return new Response(result,{status:response.status,headers:output});
}
