import {test} from 'node:test';import assert from 'node:assert/strict';
import {centralAccess,openProject,closeLinkedProject,PROJECT_TOKEN} from '../public/central-session.js';
const user={uid:'employee',getIdToken:async force=>force?'fresh-firebase':'firebase'};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),m};};
const native='native-token-example';
function mock({portal=200,management=403,sso=true,role='UPLOADER',result=true,uid='employee'}={}){
 const calls=[];const fetcher=async(path,init)=>{calls.push({path,init});if(path==='/api/me')return Response.json(portal===200?{user:{uid},admin:false,apps:{project:true},sso:{project:sso}}:{error:'ACCESS_DENIED'},{status:portal});
 if(path==='/api/management/access')return Response.json({allowed:management===200},{status:management});
 const body=JSON.parse(init.body);
 assert.equal(path,'/project/api/rpc');assert.equal(init.method,'POST');assert.equal(init.headers['Content-Type'],'application/json');
 if(body.method==='logoutSession')return Response.json({ok:true,result:{success:true}});
 assert.deepEqual(body,{protocol:1,method:'loginWithPortal',args:['fresh-firebase'],sessionToken:''});
 return Response.json(result?{ok:true,result:{success:true,token:native,user:{userId:'project-id',role}}}:{ok:false,error:{message:'PORTAL_SSO_DISABLED'}});
 };return {fetcher,calls};
}
test('management-only account receives no portal/admin/Project rights; mismatched UID fails closed',async()=>{let m=mock({portal:403,management:200});assert.deepEqual(await centralAccess(user,m.fetcher),{member:false,management:true,admin:false,project:false,projectSso:false,unavailable:false});m=mock({uid:'other'});assert.equal((await centralAccess(user,m.fetcher)).projectSso,false);});
test('disabled or unmapped native source never exchanges session',async()=>{const m=mock({sso:false});const s=storage();s.setItem(PROJECT_TOKEN,'old-manual');await assert.rejects(openProject(user,{projectSso:true},{fetcher:m.fetcher,storage:s}),/NOT_ENABLED/);assert.equal(m.calls.length,2);assert.equal(s.getItem(PROJECT_TOKEN),'old-manual');});
test('Project exchange uses fresh Firebase token only in POST body and stores only native credential',async()=>{const m=mock(),s=storage();assert.equal(await openProject(user,{projectSso:true},{fetcher:m.fetcher,storage:s}),true);assert.equal(s.getItem(PROJECT_TOKEN),native);assert(!JSON.stringify([...s.m]).includes('firebase'));assert.equal(m.calls.length,3);assert.equal(m.calls[0].init.headers.Authorization,'Bearer firebase');assert.equal(await closeLinkedProject(user,{fetcher:m.fetcher,storage:s}),true);assert.equal(s.getItem(PROJECT_TOKEN),null);assert.equal(JSON.parse(m.calls.at(-1).init.body).method,'logoutSession');});
test('failed native response, unsupported role and changed auth retain manual session',async()=>{for(const opts of [{result:false},{role:'FOREIGN'}]){const m=mock(opts),s=storage();s.setItem(PROJECT_TOKEN,'manual');await assert.rejects(openProject(user,{projectSso:true},{fetcher:m.fetcher,storage:s}));assert.equal(s.getItem(PROJECT_TOKEN),'manual');}const m=mock(),s=storage();let count=0;await assert.rejects(openProject(user,{projectSso:true},{fetcher:m.fetcher,storage:s,isCurrent:()=>++count<4}),/CHANGED/);assert.equal(s.getItem(PROJECT_TOKEN),null);assert.equal(JSON.parse(m.calls.at(-1).init.body).method,'logoutSession');});
test('logout never deletes another account or a manually replaced Project session',async()=>{const m=mock(),s=storage();await openProject(user,{projectSso:true},{fetcher:m.fetcher,storage:s});assert.equal(await closeLinkedProject({uid:'other'},{fetcher:m.fetcher,storage:s}),false);s.setItem(PROJECT_TOKEN,'manual-after-sso');assert.equal(await closeLinkedProject(user,{fetcher:m.fetcher,storage:s}),false);assert.equal(s.getItem(PROJECT_TOKEN),'manual-after-sso');assert.equal(m.calls.length,3);});
