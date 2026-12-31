import {defaultShortcuts} from '../public/shortcut-access.js';
import {test} from 'node:test';import assert from 'node:assert/strict';
import {centralAccess,openProject,closeLinkedProject,openFinance,openHR,openGudang,openPayment,closeLinkedPayment,openAdministrasi,closeLinkedAdministrasi,closeLinkedFinance,PROJECT_TOKEN} from '../public/central-session.js';
const user={uid:'employee',getIdToken:async force=>force?'fresh-firebase':'firebase'};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),m};};
const native='native-token-example';
function mock({portal=200,management=403,sso=true,role='UPLOADER',result=true,uid='employee'}={}){
 const calls=[];const fetcher=async(path,init)=>{calls.push({path,init});if(path==='/api/account/access')return Response.json({uid,member:portal===200,management:management===200,admin:false,project:portal===200,projectSso:portal===200&&sso,unavailable:false});
 const body=JSON.parse(init.body);
 assert.equal(path,'/project/api/rpc');assert.equal(init.method,'POST');assert.equal(init.headers['Content-Type'],'application/json');
 if(body.method==='logoutSession')return Response.json({ok:true,result:{success:true}});
 assert.deepEqual(body,{protocol:1,method:'loginWithPortal',args:['fresh-firebase'],sessionToken:''});
 return Response.json(result?{ok:true,result:{success:true,token:native,user:{userId:'project-id',role}}}:{ok:false,error:{message:'PORTAL_SSO_DISABLED'}});
 };return {fetcher,calls};
}
test('management-only account receives no portal/admin/Project rights; mismatched UID fails closed',async()=>{let m=mock({portal:403,management:200});assert.deepEqual(await centralAccess(user,m.fetcher),{member:false,management:true,admin:false,project:false,projectSso:false,financeSso:false,hrSso:false,gudangSso:false,paymentSso:false,administrasiSso:false,shortcuts:defaultShortcuts(false),unavailable:false});m=mock({uid:'other'});assert.equal((await centralAccess(user,m.fetcher)).projectSso,false);});
test('disabled UI never exchanges; a previously allowed UI still needs native server approval',async()=>{const m=mock({sso:false,result:false});const s=storage();s.setItem(PROJECT_TOKEN,'old-manual');await assert.rejects(openProject(user,{projectSso:false},{fetcher:m.fetcher,storage:s}),/NOT_ENABLED/);assert.equal(m.calls.length,0);await assert.rejects(openProject(user,{projectSso:true},{fetcher:m.fetcher,storage:s}),/UNAVAILABLE/);assert.equal(m.calls.length,1);assert.equal(s.getItem(PROJECT_TOKEN),'old-manual');});
test('Project exchange uses fresh Firebase token only in POST body and stores only native credential',async()=>{const m=mock(),s=storage();assert.equal(await openProject(user,{projectSso:true},{fetcher:m.fetcher,storage:s}),true);assert.equal(s.getItem(PROJECT_TOKEN),native);assert(!JSON.stringify([...s.m]).includes('firebase'));assert.equal(m.calls.length,1);assert.equal(m.calls[0].path,'/project/api/rpc');assert.equal(await closeLinkedProject(user,{fetcher:m.fetcher,storage:s}),true);assert.equal(s.getItem(PROJECT_TOKEN),null);assert.equal(JSON.parse(m.calls.at(-1).init.body).method,'logoutSession');});
test('failed native response, unsupported role and changed auth retain manual session',async()=>{for(const opts of [{result:false},{role:'FOREIGN'}]){const m=mock(opts),s=storage();s.setItem(PROJECT_TOKEN,'manual');await assert.rejects(openProject(user,{projectSso:true},{fetcher:m.fetcher,storage:s}));assert.equal(s.getItem(PROJECT_TOKEN),'manual');}const m=mock(),s=storage();let count=0;await assert.rejects(openProject(user,{projectSso:true},{fetcher:m.fetcher,storage:s,isCurrent:()=>++count<3}),/CHANGED/);assert.equal(s.getItem(PROJECT_TOKEN),null);assert.equal(JSON.parse(m.calls.at(-1).init.body).method,'logoutSession');});
test('logout never deletes another account or a manually replaced Project session',async()=>{const m=mock(),s=storage();await openProject(user,{projectSso:true},{fetcher:m.fetcher,storage:s});assert.equal(await closeLinkedProject({uid:'other'},{fetcher:m.fetcher,storage:s}),false);s.setItem(PROJECT_TOKEN,'manual-after-sso');assert.equal(await closeLinkedProject(user,{fetcher:m.fetcher,storage:s}),false);assert.equal(s.getItem(PROJECT_TOKEN),'manual-after-sso');assert.equal(m.calls.length,1);});

test('one access request and lost Firebase session fails visibly',async()=>{const m=mock();await centralAccess(user,m.fetcher);assert.equal(m.calls.length,1);assert.equal(m.calls[0].path,'/api/account/access');assert.equal(m.calls[0].init.headers.Authorization,'Bearer firebase');const d=await centralAccess({uid:'employee',getIdToken:async()=>{throw Error('expired');}},m.fetcher);assert.equal(d.unavailable,true);assert.equal(d.projectSso,false);assert.equal(m.calls.length,1);});

test('Finance linking explicitly sends a fresh token plus existing credentials only to same-origin Finance gateway',async()=>{
 const calls=[],fetcher=async(path,init)=>{const p=JSON.parse(init.body);calls.push(p);assert.equal(path,'/finance/api/finance');assert.equal(init.credentials,'same-origin');return Response.json(p.action==='authPortalLogout'?{signedOut:true}:{user:{id:'native',role:'ADMIN',active:true}});};
 await assert.rejects(openFinance(user,{financeSso:false},{fetcher}),/NOT_ENABLED/);assert.equal(calls.length,0);
 await openFinance(user,{financeSso:true},{fetcher,credentials:{email:'finance@example.test',password:'synthetic123'}});
 assert.deepEqual(calls[0],{action:'authPortalLink',record:{portalToken:'fresh-firebase',email:'finance@example.test',password:'synthetic123',confirmed:true}});
 await openFinance(user,{financeSso:true},{fetcher});assert.deepEqual(calls[1],{action:'authPortalLogin',record:{portalToken:'fresh-firebase'}});
 await closeLinkedFinance({fetcher});assert.deepEqual(calls[2],{action:'authPortalLogout'});
});
test('Finance server denial, link required and mismatched identity never navigate',async()=>{
 for(const error of ['PORTAL_LINK_REQUIRED','PORTAL_ACCESS_DENIED','PORTAL_LINK_CONFLICT'])await assert.rejects(openFinance(user,{financeSso:true},{fetcher:async()=>Response.json({error},{status:403})}),new RegExp(error));
 let checks=0;const calls=[];await assert.rejects(openFinance(user,{financeSso:true},{isCurrent:()=>++checks<3,fetcher:async(path,init)=>{calls.push(JSON.parse(init.body).action);return Response.json({user:{id:'native',role:'ADMIN',active:true},signedOut:true});}}),/CHANGED/);assert.deepEqual(calls,['authPortalLogin','authPortalLogout']);
});

test("HR retains every native role without using client identity",async()=>{for(const role of ["ADMIN","HR","EMPLOYEE","MANAGER","FINANCE"]){await openHR(user,{hrSso:true},{fetcher:async(path,init)=>{assert.equal(path,"/hr/api/hr");assert.equal(JSON.parse(init.body).action,"authPortalLogin");return Response.json({user:{id:"native",role,active:true}})}});}await assert.rejects(openHR(user,{hrSso:false}),/NOT_ENABLED/);});

test("Gudang preserves native role and rejects unmapped access",async()=>{for(const role of ["ADMIN","GUDANG"]){await openGudang(user,{gudangSso:true},{fetcher:async(path,init)=>{assert.equal(path,"/gudang/api/gudang");assert.equal(JSON.parse(init.body).action,"authPortalLogin");return Response.json({user:{id:"native",role,active:true}})}});}await assert.rejects(openGudang(user,{gudangSso:false}),/NOT_ENABLED/);});

test('Payment pairing sends existing credentials to Invoice gateway only and denies applicant role',async()=>{
 const calls=[],fetcher=async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return Response.json(path.endsWith('logout')?{signedOut:true}:{user:{id:'native',role:'FINANCE',active:true}});};
 await assert.rejects(openPayment(user,{paymentSso:false},{fetcher}),/NOT_ENABLED/);assert.equal(calls.length,0);
 await openPayment(user,{paymentSso:true},{fetcher,credentials:{email:'fin@example.test',password:'Synthetic123'}});
 assert.deepEqual(calls[0],{path:'/invoice/api/auth/bci-link',body:{portalToken:'fresh-firebase',email:'fin@example.test',password:'Synthetic123',confirmed:true}});
 await openPayment(user,{paymentSso:true},{fetcher});assert.deepEqual(calls[1],{path:'/invoice/api/auth/bci-login',body:{portalToken:'fresh-firebase'}});
 assert.equal(await closeLinkedPayment({fetcher}),true);assert.equal(calls[2].path,'/invoice/api/auth/bci-logout');
 await assert.rejects(openPayment(user,{paymentSso:true},{fetcher:async()=>Response.json({user:{id:'native',role:'PEMOHON',active:true}})}),/UNAVAILABLE/);
});

test('Administrasi pairing retains native ADMIN/STAF and requires previous account credentials',async()=>{
 const calls=[],fetcher=async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return Response.json(calls.at(-1).body.action==='authPortalLogout'?{signedOut:true}:{user:{id:'native',role:'STAF',active:true}});};
 await assert.rejects(openAdministrasi(user,{administrasiSso:false},{fetcher}),/NOT_ENABLED/);assert.equal(calls.length,0);
 await openAdministrasi(user,{administrasiSso:true},{fetcher,credentials:{email:'staff@example.test',password:'Synthetic123'}});
 assert.deepEqual(calls[0],{path:'/administrasi/api/admin',body:{action:'authPortalLink',record:{portalToken:'fresh-firebase',email:'staff@example.test',password:'Synthetic123',confirmed:true}}});
 await openAdministrasi(user,{administrasiSso:true},{fetcher});assert.equal(calls[1].body.action,'authPortalLogin');assert.equal(await closeLinkedAdministrasi({fetcher}),true);
});
