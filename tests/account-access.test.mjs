import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../public/_worker.js';
const base='https://mobile.test',uid='employee';
const env={PORTAL_MEMBERS_JSON:JSON.stringify({employee:{active:true,name:'Private Name',project:{enabled:true,userId:'PRIVATE_NATIVE_ID'}}}),PROJECT_SSO_ENABLED:'true'};
const reader={MANAGEMENT_READERS_JSON:JSON.stringify({employee:'reader@example.test'})};
const request=(path,headers={},method='GET')=>new Request(base+path,{method,headers:{Authorization:'Bearer test',...headers}});
const claims={sub:uid,email:'reader@example.test',exp:9999999999};
const verify=async()=>claims;
async function expectedAccess(config){
 const me=await handle(request('/api/me'),config,verify),mgmt=await handle(request('/api/management/access'),config,verify);
 const p=me.ok?await me.json():null;
 return {uid,member:me.ok,management:mgmt.ok,admin:p?.admin===true,project:p?.apps?.project===true,projectSso:p?.sso?.project===true,financeSso:me.ok&&config.FINANCE_SSO_ENABLED==='true',hrSso:me.ok&&config.HR_SSO_ENABLED==='true',gudangSso:me.ok&&config.GUDANG_SSO_ENABLED==='true',paymentSso:me.ok&&config.PAYMENT_SSO_ENABLED==='true',administrasiSso:me.ok&&config.ADMINISTRASI_SSO_ENABLED==='true',unavailable:![200,401,403].includes(me.status)||![200,401,403].includes(mgmt.status)};
}
const variants=[
 env,{...env,FINANCE_SSO_ENABLED:'true'},{...env,PROJECT_SSO_ENABLED:'false'},{...env,PORTAL_ADMIN_UIDS:'["employee"]'},
 {...env,...reader},{...reader,PORTAL_MEMBERS_JSON:'{}'},{...reader,PORTAL_MEMBERS_JSON:'{"employee":{"active":false}}'},
 {...reader,PORTAL_MEMBERS_JSON:'broken'}, {...reader,PORTAL_MEMBERS_JSON:'{}',MANAGEMENT_READERS_JSON:'{"employee":"other@example.test"}'},
 {PORTAL_MEMBERS_JSON:'{}'},{}
];
test('combined access is exactly equivalent to separate existing portal and management authorization gates',async()=>{
 for(const v of variants){
  let checks=0;const r=await handle(request('/api/account/access'),v,async()=>{checks++;return claims;});
  assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(checks,1);
  const body=await r.json();assert.deepEqual(body,await expectedAccess(v));assert(!JSON.stringify(body).includes('PRIVATE_NATIVE_ID'));assert(!JSON.stringify(body).includes('Private Name'));
 }
});
test('D1 lookup runs once, inactive D1 denies both even if static mapping/reader would allow',async()=>{
 let reads=0,active=1;const cfg={...env,...reader,PORTAL_DB:{prepare:()=>({bind:()=>({first:async()=>{reads++;return {active,name:'private',project_enabled:1,project_user_id:'PRIVATE_NATIVE_ID'};}})})}};
 const r=await handle(request('/api/account/access'),cfg,verify);assert.equal(r.status,200);assert.equal(reads,1);assert.equal((await r.json()).projectSso,true);
 active=0;const denied=await handle(request('/api/account/access'),cfg,verify);assert.equal(denied.status,403);assert.equal(reads,2);
 // The native exchange continues to reject a revoked member even if the UI was previously allowed.
 const identity=await handle(request('/api/project/identity'),cfg,verify);assert.equal(identity.status,403);assert.equal(reads,3);
});
test('combined access requires verified identity, exact method and origin and no query',async()=>{
 assert.equal((await handle(new Request(base+'/api/account/access'),env)).status,401);
 assert.equal((await handle(request('/api/account/access'),env)).status,401);
 assert.equal((await handle(request('/api/account/access?uid=other'),env,verify)).status,403);
 assert.equal((await handle(request('/api/account/access',{Origin:'https://evil.test'}),env,verify)).status,403);
 assert.equal((await handle(request('/api/account/access',{'Sec-Fetch-Site':'cross-site'}),env,verify)).status,403);
 assert.equal((await handle(request('/api/account/access',{},'POST'),env,verify)).status,405);
 const blocked=await handle(request('/api/project/identity'),{...env,PROJECT_SSO_ENABLED:'false'},verify);
 assert.equal(blocked.status,503);
});

test('Finance identity is a central membership assertion only; dedicated management reader cannot exchange',async()=>{
 const enabled={...env,FINANCE_SSO_ENABLED:'true',PORTAL_ADMIN_UIDS:'["employee"]'};
 const r=await handle(request('/api/finance/identity'),enabled,verify);assert.equal(r.status,200);assert.deepEqual(await r.json(),{audience:'blueconnect-finance',uid,portalAdmin:true,expiresAt:claims.exp});
 assert.equal((await handle(request('/api/finance/identity'),env,verify)).status,503);
 const managementOnly={...reader,PORTAL_MEMBERS_JSON:'{}',FINANCE_SSO_ENABLED:'true'};
 assert.equal((await handle(request('/api/finance/identity'),managementOnly,verify)).status,403);
 const acct=await handle(request('/api/account/access'),managementOnly,verify);const d=await acct.json();assert.equal(d.management,true);assert.equal(d.financeSso,false);
 assert.equal((await handle(request('/api/finance/identity?uid=other'),enabled,verify)).status,403);
 assert.equal((await handle(request('/api/finance/identity',{Origin:'https://evil.example'}),enabled,verify)).status,403);
});

test('HR identity is a central membership assertion only; dedicated management reader cannot exchange',async()=>{
 const enabled={...env,HR_SSO_ENABLED:'true',PORTAL_ADMIN_UIDS:'["employee"]'};
 const r=await handle(request('/api/hr/identity'),enabled,verify);assert.equal(r.status,200);assert.deepEqual(await r.json(),{audience:'blueconnect-hr',uid,portalAdmin:true,expiresAt:claims.exp});
 assert.equal((await handle(request('/api/hr/identity'),env,verify)).status,503);
 const managementOnly={...reader,PORTAL_MEMBERS_JSON:'{}',HR_SSO_ENABLED:'true'};
 assert.equal((await handle(request('/api/hr/identity'),managementOnly,verify)).status,403);
 const acct=await handle(request('/api/account/access'),managementOnly,verify);const d=await acct.json();assert.equal(d.management,true);assert.equal(d.hrSso,false);
 assert.equal((await handle(request('/api/hr/identity?uid=other'),enabled,verify)).status,403);
 assert.equal((await handle(request('/api/hr/identity',{Origin:'https://evil.example'}),enabled,verify)).status,403);
});

test('Gudang identity is a central membership assertion only; dedicated management reader cannot exchange',async()=>{
 const enabled={...env,GUDANG_SSO_ENABLED:'true',PORTAL_ADMIN_UIDS:'["employee"]'};
 const r=await handle(request('/api/gudang/identity'),enabled,verify);assert.equal(r.status,200);assert.deepEqual(await r.json(),{audience:'blueconnect-gudang',uid,portalAdmin:true,expiresAt:claims.exp});
 assert.equal((await handle(request('/api/gudang/identity'),env,verify)).status,503);
 const managementOnly={...reader,PORTAL_MEMBERS_JSON:'{}',GUDANG_SSO_ENABLED:'true'};
 assert.equal((await handle(request('/api/gudang/identity'),managementOnly,verify)).status,403);
 const acct=await handle(request('/api/account/access'),managementOnly,verify);const d=await acct.json();assert.equal(d.management,true);assert.equal(d.gudangSso,false);
 assert.equal((await handle(request('/api/gudang/identity?uid=other'),enabled,verify)).status,403);
 assert.equal((await handle(request('/api/gudang/identity',{Origin:'https://evil.example'}),enabled,verify)).status,403);
});

test('Payment identity validates central membership without assigning native roles; management-only cannot exchange',async()=>{
 const enabled={...env,PAYMENT_SSO_ENABLED:'true',PORTAL_ADMIN_UIDS:'["employee"]'};
 const r=await handle(request('/api/payment/identity'),enabled,verify);assert.equal(r.status,200);assert.deepEqual(await r.json(),{audience:'blueconnect-payment',uid,portalAdmin:true,expiresAt:claims.exp});
 assert.equal((await handle(request('/api/payment/identity'),env,verify)).status,503);
 const managementOnly={...reader,PORTAL_MEMBERS_JSON:'{}',PAYMENT_SSO_ENABLED:'true'};
 assert.equal((await handle(request('/api/payment/identity'),managementOnly,verify)).status,403);
 assert.equal((await (await handle(request('/api/account/access'),managementOnly,verify)).json()).paymentSso,false);
 assert.equal((await handle(request('/api/payment/identity?uid=other'),enabled,verify)).status,403);
 assert.equal((await handle(request('/api/payment/identity',{Origin:'https://evil.example'}),enabled,verify)).status,403);
});

test('Administrasi identity validates central membership without assigning native roles; management-only cannot exchange',async()=>{
 const enabled={...env,ADMINISTRASI_SSO_ENABLED:'true',PORTAL_ADMIN_UIDS:'["employee"]'};
 const r=await handle(request('/api/administrasi/identity'),enabled,verify);assert.equal(r.status,200);assert.deepEqual(await r.json(),{audience:'blueconnect-administrasi',uid,portalAdmin:true,expiresAt:claims.exp});
 assert.equal((await handle(request('/api/administrasi/identity'),env,verify)).status,503);
 const managementOnly={...reader,PORTAL_MEMBERS_JSON:'{}',ADMINISTRASI_SSO_ENABLED:'true'};
 assert.equal((await handle(request('/api/administrasi/identity'),managementOnly,verify)).status,403);
 assert.equal((await (await handle(request('/api/account/access'),managementOnly,verify)).json()).administrasiSso,false);
 assert.equal((await handle(request('/api/administrasi/identity?uid=other'),enabled,verify)).status,403);
 assert.equal((await handle(request('/api/administrasi/identity',{Origin:'https://evil.example'}),enabled,verify)).status,403);
});
