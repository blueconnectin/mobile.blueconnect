// Pin the reviewed Follow Up release; only its allowlisted public assets are served.
const SOURCE='https://raw.githubusercontent.com/blueconnectin/FollowupBCI/5105c36bc0ac0ed65403779f40be493a495666d4/';
const API='https://hkcripmvqnkxuzyimvvh.supabase.co/functions/v1/followup-sync';
const STATIC=new Map(Object.entries({'/':'text/html','/index.html':'text/html','/perangkat.html':'text/html','/style.css':'text/css','/app.js':'application/javascript','/sync.js':'application/javascript','/sync-config.js':'application/javascript','/perangkat.js':'application/javascript','/billing.js':'application/javascript','/activity.js':'application/javascript','/exceljs.min.js':'application/javascript','/assets/bci-logo.svg':'image/svg+xml','/assets/bci-icon-192.png':'image/png'}));
const CSP="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; worker-src 'none'";
function fail(message,status){return Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}});}
export function rewriteFollowup(text,path){
 if(path==='/'||path==='/index.html'||path==='/perangkat.html')return text.replace('href="manifest.webmanifest"','href="/manifest.webmanifest"').replace('</head>','<link rel="manifest" href="/manifest.webmanifest"><script defer src="/followup-migration.js"></script></head>').replace('<body>','<body><nav aria-label="BCI Mobile"><a href="/">← BCI Mobile</a></nav>');
 if(path==='/sync.js')return text.replace(/const syncEndpoint = supabaseProjectUrl[\s\S]*?: '';/,"const syncEndpoint = location.origin + '/followup/api/sync';");
 if(path==='/app.js')return text.replace("const storageKey = 'starlite-follow-up-v1';","const storageKey = 'bci-mobile-followup-v1';");
 return text;
}
async function readBody(request){
 const reader=request.body?.getReader();if(!reader)return undefined;let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4*1024*1024){await reader.cancel();throw Error('limit');}chunks.push(value);}}finally{reader.releaseLock();}
 const body=new Uint8Array(size);let offset=0;for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.length;}return body;
}
export async function followupGateway(request,fetchUpstream=fetch){
 const url=new URL(request.url);if(url.pathname==='/followup')return Response.redirect(url.origin+'/followup/'+url.search,307);
 const path=url.pathname.slice('/followup'.length);const api=path.startsWith('/api/sync/');
 const route=api?path.slice('/api/sync'.length):'';
 const methods=route==='/state'?['GET','PATCH']:route==='/pair'?['POST']:route==='/devices'?['GET','POST']:/^\/devices\/[a-f\d-]{36}$/.test(route)?['DELETE']:route==='/billing-import'?['PATCH']:route==='/health'?['GET']:[];
 if(api?!methods.length:!STATIC.has(path))return fail('Halaman tidak tersedia.',404);
 if(!(api?methods:['GET','HEAD']).includes(request.method))return fail('Metode tidak tersedia.',405);
 const headers=new Headers();let body;
 if(api){
  const origin=request.headers.get('Origin');const site=request.headers.get('Sec-Fetch-Site');
  if(site==='cross-site'||(origin&&origin!==url.origin)||(!['GET','HEAD'].includes(request.method)&&origin!==url.origin))return fail('Asal permintaan ditolak.',403);
  const key=request.headers.get('X-Followup-Key');if(key)headers.set('X-Followup-Key',key);
  if(!['GET','HEAD'].includes(request.method)){
   if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return fail('Gunakan JSON.',415);
   if(Number(request.headers.get('Content-Length'))>4*1024*1024)return fail('Data terlalu besar.',413);
   try{body=await readBody(request);}catch{return fail('Data terlalu besar.',413);}
   headers.set('Content-Type','application/json');
  }
 }
 // Server-to-server requests carry only Follow Up's own key. No browser cookies or Origin are forwarded.
 let response;try{response=await fetchUpstream(api?API+route:SOURCE+(path==='/'?'index.html':path.slice(1)),{method:request.method,headers,body,redirect:'manual',signal:AbortSignal.timeout(20000)});}catch{return fail('Koneksi belum terkonfirmasi. Periksa sinkronisasi sebelum mengulang.',503);}
 if(response.status>=300&&response.status<400)return fail('Pengalihan tidak didukung.',502);
 if(api&&!(response.headers.get('Content-Type')||'').includes('application/json'))return fail('Respons tidak dapat dibaca.',502);
 const output=new Headers({'Content-Type':api?'application/json':STATIC.get(path)+'; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':CSP,'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});
 let result=request.method==='HEAD'?null:response.body;
 if(!api&&request.method!=='HEAD'&&['/','/index.html','/perangkat.html','/sync.js','/app.js'].includes(path))result=rewriteFollowup(await response.text(),path);
 return new Response(result,{status:response.status,headers:output});
}
