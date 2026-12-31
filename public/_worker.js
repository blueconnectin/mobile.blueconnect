import {shortcutEnabled,readShortcuts,defaultShortcuts} from './shortcut-access.js';
import {profileIdentity} from './profile-provision.js';
import {readAppPolicies,policyAllows,assertAppPolicy} from './app-access.js';
import {MANAGEMENT_SOURCES,managementSummary} from './management-summary.js';
import {followupGateway} from './followup-gateway.js';
import { administrasiGateway } from './administrasi-gateway.js';
import { hrGateway } from './hr-gateway.js';
import { gudangGateway } from './gudang-gateway.js';
import { financeGateway } from './finance-gateway.js';
import { invoiceGateway } from './invoice-gateway.js';
import { projectGateway } from './project-gateway.js';
import { adminApi, isPortalAdmin, databaseMember } from './admin-api.js';
// Cloudflare Pages advanced-mode Worker. Configuration stays in server bindings.
const PROJECT_ID = 'blue-connect-mobile';
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let keyCache;
let keyExpiry = 0;

function failure(code, status) { return Object.assign(new Error(code), { status }); }
function decode(part) {
  if (!/^[A-Za-z0-9_-]+$/.test(part)) throw failure('INVALID_TOKEN', 401);
  const raw = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
  return Uint8Array.from(raw, char => char.charCodeAt(0));
}
export async function verifyToken(token, options = {}) {
  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (typeof token !== 'string' || token.length > 16000) throw failure('INVALID_TOKEN', 401);
  const parts = token.split('.');
  if (parts.length !== 3) throw failure('INVALID_TOKEN', 401);
  let header, claims;
  try {
    header = JSON.parse(new TextDecoder().decode(decode(parts[0])));
    claims = JSON.parse(new TextDecoder().decode(decode(parts[1])));
  } catch { throw failure('INVALID_TOKEN', 401); }
  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid || header.crit) throw failure('INVALID_TOKEN', 401);
  if (!claims || claims.aud !== PROJECT_ID || claims.iss !== `https://securetoken.google.com/${PROJECT_ID}` ||
      typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128 ||
      !Number.isInteger(claims.exp) || claims.exp <= now ||
      !Number.isInteger(claims.iat) || claims.iat > now || claims.exp <= claims.iat ||
      !Number.isInteger(claims.auth_time) || claims.auth_time > now || claims.auth_time > claims.iat) throw failure('INVALID_TOKEN', 401);
  const keys = await (options.getKeys || getKeys)();
  const jwk = keys.find(key => key.kid === header.kid && key.kty === 'RSA');
  if (!jwk) throw failure('INVALID_TOKEN', 401);
  try {
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decode(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
    if (!valid) throw new Error('signature');
  } catch { throw failure('INVALID_TOKEN', 401); }
  return claims;
}
async function getKeys() {
  if (keyCache && Date.now() < keyExpiry) return keyCache;
  let response;
  try { response = await fetch(JWKS_URL, { signal: AbortSignal.timeout(8000) }); }
  catch { throw failure('AUTH_UNAVAILABLE', 503); }
  if (!response.ok) throw failure('AUTH_UNAVAILABLE', 503);
  let value;
  try { value = await response.json(); } catch { throw failure('AUTH_UNAVAILABLE', 503); }
  if (!Array.isArray(value.keys) || !value.keys.length) throw failure('AUTH_UNAVAILABLE', 503);
  const maxAge = Number((response.headers.get('Cache-Control') || '').match(/max-age=(\d+)/)?.[1] || 300);
  keyCache = value.keys;
  keyExpiry = Date.now() + Math.min(maxAge, 3600) * 1000;
  return keyCache;
}
export function getMember(uid, env) {
  let members;
  try { members = JSON.parse(env.PORTAL_MEMBERS_JSON || 'null'); } catch { throw failure('ACCESS_NOT_CONFIGURED', 503); }
  if (!members || typeof members !== 'object' || Array.isArray(members)) throw failure('ACCESS_NOT_CONFIGURED', 503);
  const member = Object.hasOwn(members, uid) ? members[uid] : null;
  if (!member || member.active !== true) throw failure('ACCESS_DENIED', 403);
  // Configuration is written by an administrator, never accepted from the client.
  return { name: typeof member.name === 'string' ? member.name : '',
    projectUserId: typeof member.project?.userId === 'string' ? member.project.userId : '',
    project: member.project?.enabled === true && typeof member.project.userId === 'string' && Boolean(member.project.userId),
    payment: member.payment?.enabled === true };
}
// Separate, optional, server-only access for management readers. A verified
// Firebase token must match BOTH an explicitly configured UID and email.
// Neither this list nor a matching email grants portal-admin or application access.
async function requireManagementAccess(claims, env) {
  checkManagementAccess(claims,env,await databaseMember(claims.sub,env));
  assertAppPolicy(await readAppPolicies(claims.sub,env),'management',null);
}
function checkManagementAccess(claims,env,member) {
  if (isPortalAdmin(claims.sub, env)) {
    if (!member) getMember(claims.sub, env);
    return;
  }
  let readers;
  try { readers = JSON.parse(env.MANAGEMENT_READERS_JSON || '{}'); }
  catch { throw failure('ACCESS_DENIED', 403); }
  const expected = readers && typeof readers === 'object' && !Array.isArray(readers)
    && Object.hasOwn(readers, claims.sub) ? readers[claims.sub] : null;
  if (typeof expected !== 'string' || !expected || typeof claims.email !== 'string'
      || claims.email.toLowerCase() !== expected.toLowerCase()) throw failure('ACCESS_DENIED', 403);
  // A disabled D1 member is already rejected above. Preserve explicit static
  // suspension when there is no D1 member, and fail closed on malformed config.
  if (!member && env.PORTAL_MEMBERS_JSON) {
    let members;
    try { members = JSON.parse(env.PORTAL_MEMBERS_JSON); }
    catch { throw failure('ACCESS_NOT_CONFIGURED', 503); }
    if (!members || typeof members !== 'object' || Array.isArray(members)) throw failure('ACCESS_NOT_CONFIGURED', 503);
    if (Object.hasOwn(members, claims.sub) && members[claims.sub]?.active !== true) throw failure('ACCESS_DENIED', 403);
  }
}
// Read both views of the same verified identity with one D1 lookup. The
// individual access endpoints and native Project exchange remain authoritative.
// No access decision is cached.
async function accountAccess(claims,env) {
  const dbMember=await databaseMember(claims.sub,env);
  let member=dbMember, management=false, unavailable=false;
  if(!member) {
    try { member=getMember(claims.sub,env); }
    catch(error) { if(error.status!==403&&error.status!==401) unavailable=true; }
  }
  try { checkManagementAccess(claims,env,dbMember); management=true; }
  catch(error) { if(error.status!==403&&error.status!==401) unavailable=true; }
  const admin=Boolean(member&&isPortalAdmin(claims.sub,env));
  const [policies,shortcuts]=await Promise.all([
    readAppPolicies(claims.sub,env),
    shortcutEnabled(env)?(member?readShortcuts(claims.sub,env,admin):defaultShortcuts(false)):null
  ]);
  management=management&&policyAllows(policies,'management');
  const project=Boolean(member?.project)&&policyAllows(policies,'project');
  return {uid:claims.sub,member:Boolean(member),management,admin,...(shortcuts?{shortcuts}:{}),
    project,projectSso:project&&env.PROJECT_SSO_ENABLED==='true',financeSso:Boolean(member&&env.FINANCE_SSO_ENABLED==='true'&&policyAllows(policies,'finance')),hrSso:Boolean(member&&env.HR_SSO_ENABLED==='true'&&policyAllows(policies,'hr')),gudangSso:Boolean(member&&env.GUDANG_SSO_ENABLED==='true'&&policyAllows(policies,'gudang')),paymentSso:Boolean(member&&env.PAYMENT_SSO_ENABLED==='true'&&policyAllows(policies,'payment')),administrasiSso:Boolean(member&&env.ADMINISTRASI_SSO_ENABLED==='true'&&policyAllows(policies,'administrasi')),unavailable};
}
function json(value, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' } });
}
export async function handle(request, env, verifier = verifyToken) {
  const url = new URL(request.url);
  if(url.pathname==='/api/account/access'){
    if(request.method!=='GET')return json({error:'METHOD_NOT_ALLOWED'},405);
    if(url.search||request.headers.get('Sec-Fetch-Site')==='cross-site'||(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin))return json({error:'INVALID_REQUEST'},403);
    const authorization=request.headers.get('Authorization')||'';
    if(!authorization.startsWith('Bearer ')||authorization.length>16007)return json({error:'UNAUTHENTICATED'},401);
    try { return json(await accountAccess(await verifier(authorization.slice(7)),env)); }
    catch(error) {return json({error:error.status===401?'UNAUTHENTICATED':error.status===403?'ACCESS_DENIED':'SERVICE_UNAVAILABLE'},error.status||503);}
  }
  const managementMatch = /^\/([a-z]+)\/api\/management-summary$/.exec(url.pathname);
  if (managementMatch || url.pathname === '/api/management/access') {
    if (request.method !== 'GET') return json({error:'METHOD_NOT_ALLOWED'},405);
    if (url.search || request.headers.get('Sec-Fetch-Site') === 'cross-site' || (request.headers.get('Origin') && request.headers.get('Origin') !== url.origin)) return json({error:'INVALID_REQUEST'},403);
    const authorization = request.headers.get('Authorization') || '';
    if (!authorization.startsWith('Bearer ') || authorization.length > 16007) return json({error:'UNAUTHENTICATED'},401);
    try {
      const claims = await verifier(authorization.slice(7));
      await requireManagementAccess(claims,env);
      if (!managementMatch) return json({allowed:true});
      if (!MANAGEMENT_SOURCES.includes(managementMatch[1])) return json({error:'NOT_FOUND'},404);
      return json(await managementSummary(request,managementMatch[1]));
    } catch(error) {
      return json({error: error.status === 401 ? 'SOURCE_AUTH' : error.status === 403 ? 'ACCESS_DENIED' : error.status === 422 ? 'SOURCE_SCOPE' : 'SERVICE_UNAVAILABLE'},error.status || 503);
    }
  }
  if (url.pathname === '/followup' || url.pathname.startsWith('/followup/')) return followupGateway(request);
  if (url.pathname === '/administrasi' || url.pathname.startsWith('/administrasi/')) return administrasiGateway(request);
  if (url.pathname === '/hr' || url.pathname.startsWith('/hr/')) return hrGateway(request);
  if (url.pathname === '/gudang' || url.pathname.startsWith('/gudang/')) return gudangGateway(request);
  if (url.pathname === '/finance' || url.pathname.startsWith('/finance/')) return financeGateway(request);
  if (url.pathname === '/invoice' || url.pathname.startsWith('/invoice/')) return invoiceGateway(request);
  if (url.pathname === '/project' || url.pathname.startsWith('/project/')) return projectGateway(request);
  if (url.pathname === '/api/me' || url.pathname === '/api/project/identity' || url.pathname === '/api/finance/identity' || url.pathname === '/api/hr/identity' || url.pathname === '/api/gudang/identity' || url.pathname === '/api/payment/identity' || url.pathname === '/api/administrasi/identity' || url.pathname.startsWith('/api/admin/')) {
    if (!url.pathname.startsWith('/api/admin/') && request.method !== 'GET') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
    const authorization = request.headers.get('Authorization') || '';
    if (!authorization.startsWith('Bearer ') || authorization.length > 16007) return json({ error: 'UNAUTHENTICATED' }, 401);
    try {
      const claims = await verifier(authorization.slice(7));
      const member = await databaseMember(claims.sub, env) || getMember(claims.sub, env);
      if (url.pathname.startsWith('/api/admin/')) return json(await adminApi(request, env, claims));
      if(url.pathname==='/api/finance/identity'){
        if(url.search||request.headers.get('Sec-Fetch-Site')==='cross-site'||(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin))return json({error:'INVALID_REQUEST'},403);
        if(env.FINANCE_SSO_ENABLED!=='true')return json({error:'SSO_DISABLED'},503);
        // This is only central membership proof, not Finance permission.
        // Finance still requires its native, explicit one-to-one link and role.
        const policyProof=assertAppPolicy(await readAppPolicies(claims.sub,env),'finance',request);
        return json({audience:'blueconnect-finance',uid:claims.sub,portalAdmin:isPortalAdmin(claims.sub,env),expiresAt:claims.exp,...policyProof,...await profileIdentity(env,claims,'finance',policyProof.requiredRole,request)});
      }
      if(url.pathname==='/api/hr/identity'){
        if(url.search||request.headers.get('Sec-Fetch-Site')==='cross-site'||(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin))return json({error:'INVALID_REQUEST'},403);
        if(env.HR_SSO_ENABLED!=='true')return json({error:'SSO_DISABLED'},503);
        // This is only central membership proof, not HR permission.
        // HR still requires its native, explicit one-to-one link and role.
        const policyProof=assertAppPolicy(await readAppPolicies(claims.sub,env),'hr',request);
        return json({audience:'blueconnect-hr',uid:claims.sub,portalAdmin:isPortalAdmin(claims.sub,env),expiresAt:claims.exp,...policyProof,...await profileIdentity(env,claims,'hr',policyProof.requiredRole,request)});
      }
      if(url.pathname==='/api/gudang/identity'){
        if(url.search||request.headers.get('Sec-Fetch-Site')==='cross-site'||(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin))return json({error:'INVALID_REQUEST'},403);
        if(env.GUDANG_SSO_ENABLED!=='true')return json({error:'SSO_DISABLED'},503);
        // This is only central membership proof, not Gudang permission.
        // Gudang still requires its native, explicit one-to-one link and role.
        const policyProof=assertAppPolicy(await readAppPolicies(claims.sub,env),'gudang',request);
        return json({audience:'blueconnect-gudang',uid:claims.sub,portalAdmin:isPortalAdmin(claims.sub,env),expiresAt:claims.exp,...policyProof,...await profileIdentity(env,claims,'gudang',policyProof.requiredRole,request)});
      }
      if(url.pathname==='/api/payment/identity'){
        if(url.search||request.headers.get('Sec-Fetch-Site')==='cross-site'||(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin))return json({error:'INVALID_REQUEST'},403);
        if(env.PAYMENT_SSO_ENABLED!=='true')return json({error:'SSO_DISABLED'},503);
        const policyProof=assertAppPolicy(await readAppPolicies(claims.sub,env),'payment',request);
        return json({audience:'blueconnect-payment',uid:claims.sub,portalAdmin:isPortalAdmin(claims.sub,env),expiresAt:claims.exp,...policyProof,...await profileIdentity(env,claims,'payment',policyProof.requiredRole,request)});
      }
      if(url.pathname==='/api/administrasi/identity'){
        if(url.search||request.headers.get('Sec-Fetch-Site')==='cross-site'||(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin))return json({error:'INVALID_REQUEST'},403);
        if(env.ADMINISTRASI_SSO_ENABLED!=='true')return json({error:'SSO_DISABLED'},503);
        const policyProof=assertAppPolicy(await readAppPolicies(claims.sub,env),'administrasi',request);
        return json({audience:'blueconnect-administrasi',uid:claims.sub,portalAdmin:isPortalAdmin(claims.sub,env),expiresAt:claims.exp,...policyProof,...await profileIdentity(env,claims,'administrasi',policyProof.requiredRole,request)});
      }
      if (url.pathname === '/api/project/identity') {
        if (env.PROJECT_SSO_ENABLED !== 'true') return json({ error: 'SSO_DISABLED' }, 503);
        if (!member.project) return json({ error: 'ACCESS_DENIED' }, 403);
        return json({ audience: 'blueconnect-project', uid: claims.sub, userId: member.projectUserId, expiresAt: claims.exp, ...assertAppPolicy(await readAppPolicies(claims.sub,env),'project',request) });
      }
      const policies=await readAppPolicies(claims.sub,env),project=member.project&&policyAllows(policies,'project'),payment=member.payment&&policyAllows(policies,'payment');
      return json({ user: { uid: claims.sub, name: member.name }, admin: isPortalAdmin(claims.sub, env), apps: { project, payment }, sso: { project: project && env.PROJECT_SSO_ENABLED === 'true', payment: false } });
    } catch (error) { return json({ error: error.status ? error.message : 'SERVICE_UNAVAILABLE' }, error.status || 503); }
  }
  if (url.pathname.startsWith('/api/')) return json({ error: 'NOT_FOUND' }, 404);
  if (!['GET', 'HEAD'].includes(request.method)) return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
  return env.ASSETS.fetch(request);
}
export default { fetch(request, env) { return handle(request, env); } };


