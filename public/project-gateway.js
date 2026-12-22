import {applyAppBranding} from './app-branding.js';
// Project pilot stays within the Mobile PWA scope. Upstream is fixed, never user-supplied.
const ORIGIN = 'https://project.blueconnect.id';
const PREFIX = '/project';
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://drive.google.com https://*.googleusercontent.com https://tile.openstreetmap.org; connect-src 'self'; frame-src 'self' https://drive.google.com https://www.google.com https://maps.google.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";
function json(code, status) {
  return Response.json({ok:false,error:{code,message:'Project belum dapat dibuka melalui Mobile. Coba kembali atau buka aplikasi Project langsung.'}}, {status,headers:{'Cache-Control':'no-store'}});
}
export function rewriteProjectText(text, kind) {
  // Only known first-party paths are changed. External Drive URLs remain external.
  text = text.replace(/(["'`(])\/(?!\/)(native-assets\/|icons\/|Project_logo\.png|project-logo-mark\.png|api\/rpc|api\/status|legacy|offline\.html)/g, '$1/project/$2');
  text = text.replaceAll('STARLITE_SESSION_TOKEN', 'MOBILE_PROJECT_SESSION_TOKEN');
  if (kind === 'html') {
    // Suppress only the introductory status; preserve loader nodes and startup error recovery.
    text = text.replace(/<div\b[^>]*class=["']initialLoaderStatus["'][^>]*>[\s\S]*?<\/div>\s*<\/div>/i, '<div class="initialLoaderStatus" hidden aria-hidden="true"></div>');
    text = text.replace(/<\/head>/i, '<style id="mobile-project-startup">#projectTheme #initialLoader{background:transparent!important;pointer-events:none}#projectTheme #initialLoader .initialLoaderStatus{display:none!important}#projectTheme #initialLoader .initialLoaderBox{background:transparent!important;border:0!important;box-shadow:none!important}#projectTheme #initialBootFailure:not(.hidden){pointer-events:auto;padding:24px;background:#fff;border:1px solid #d7e2f0;border-radius:16px}</style></head>');
    // The enclosing PWA owns installation and service-worker scope.
    text = text.replace(/<script\b[^>]*\bsrc=["']\/pwa\.js["'][^>]*>\s*<\/script>/gi, '');
    text = text.replace(/<link\b[^>]*\brel=["']manifest["'][^>]*>/gi, '<link rel="manifest" href="/manifest.webmanifest">');
    text = text.replace(/(<meta\b[^>]*name=["']apple-mobile-web-app-title["'][^>]*content=)["'][^"']*["']/gi, '$1"BCI Mobile"');
  }
  return applyAppBranding(text,'project');
}
export async function projectGateway(request, fetchUpstream = fetch) {
  const url = new URL(request.url);
  if (url.pathname === PREFIX) return Response.redirect(url.origin + PREFIX + '/' + url.search, 307);
  const rawPath = url.pathname.slice(PREFIX.length);
  const path = rawPath || '/';
  // Do not proxy other services, credentials or the Project installation/SSO entry points.
  if (/%2f|%5c|%2e|\\/i.test(path) || path.startsWith('//')) return json('INVALID_PATH',400);
  const isRpc = path === '/api/rpc';
  const isPage = ['/', '/native.html', '/index.html'].includes(path);
  const isStatic = /^\/native-assets\/[a-f0-9]+\.(?:js|css)$/.test(path) || /^\/icons\/[A-Za-z0-9_.-]+$/.test(path) || ['/Project_logo.png','/project-logo-mark.png','/offline.html','/api/status'].includes(path);
  if (path === '/legacy' || path === '/legacy/') return json('PROJECT_NATIVE_REQUIRED',503);
  if (!isRpc && !isPage && !isStatic) return json('NOT_FOUND',404);
  if (isRpc) {
    if(request.method !== 'POST') return json('METHOD',405);
    if(request.headers.get('Origin') !== url.origin) return json('ORIGIN',403);
    if(!(request.headers.get('Content-Type')||'').startsWith('application/json'))return json('CONTENT_TYPE',415);
    if(Number(request.headers.get('Content-Length')) > 100*1024*1024)return json('SIZE',413);
  } else if (!['GET','HEAD'].includes(request.method)) return json('METHOD',405);
  const upstream = new URL(path,ORIGIN);upstream.search=url.search;
  const headers = new Headers();
  if(isRpc){headers.set('Origin',ORIGIN);headers.set('Content-Type','application/json');}
  let response;
  try {
    response = await fetchUpstream(upstream.href,{method:request.method,headers,body:isRpc?request.body:undefined,redirect:'manual',signal:AbortSignal.timeout(isRpc?95000:25000),...(isRpc?{duplex:'half'}:{})});
  } catch {return json('PROJECT_UNAVAILABLE',503);}
  if(response.status>=300 && response.status<400){
    const target=new URL(response.headers.get('Location')||'/',upstream);
    if(target.origin!==ORIGIN)return json('EXTERNAL_REDIRECT_BLOCKED',502);
    return Response.redirect(url.origin+PREFIX+target.pathname+target.search,307);
  }
  const type=response.headers.get('Content-Type')||'';
  const outputHeaders=new Headers({'Content-Type':type||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'DENY','Content-Security-Policy':CSP});
  let body=request.method==='HEAD'?null:response.body;
  if(request.method!=='HEAD' && (type.includes('text/html')||type.includes('javascript')||type.includes('text/css'))){
    body=rewriteProjectText(await response.text(),type.includes('text/html')?'html':'asset');
  }
  // No upstream cookies, cache metadata, or service-worker scope headers are copied.
  return new Response(body,{status:response.status,headers:outputHeaders});
}
