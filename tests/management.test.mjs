import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../public/_worker.js';
import {managementSummary,MANAGEMENT_SOURCES} from '../public/management-summary.js';
const env={PORTAL_MEMBERS_JSON:JSON.stringify({manager:{active:true},employee:{active:true},disabled:{active:false}}),PORTAL_ADMIN_UIDS:JSON.stringify(['manager','disabled'])};
const verify=async token=>({sub:token});
const base='https://mobile.test';
const make=(source,headers={},method='GET')=>new Request(base+'/'+source+'/api/management-summary',{method,headers});
test('management requires verified active portal admin; rejects anonymous, non-admin, disabled, foreign origin, POST',async()=>{
 for(const id of MANAGEMENT_SOURCES){
  assert.equal((await handle(make(id),env,verify)).status,401);
  assert.equal((await handle(make(id,{Authorization:'Bearer employee'}),env,verify)).status,403);
  assert.equal((await handle(make(id,{Authorization:'Bearer disabled'}),env,verify)).status,403);
  assert.equal((await handle(make(id,{Authorization:'Bearer manager',Origin:'https://evil.test'}),env,verify)).status,403);
  assert.equal((await handle(make(id,{Authorization:'Bearer manager'},'POST'),env,verify)).status,405);
  assert.equal((await handle(make(id,{Authorization:'Bearer manager'}),env,verify)).status,401);
 }
 const r=await handle(new Request(base+'/api/management/access',{headers:{Authorization:'Bearer manager'}}),env,verify);
 assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.deepEqual(await r.json(),{allowed:true});
});
test('dedicated reader matches verified UID and email; no other privileges and revocation enforced',async()=>{
 const readerEnv={...env,MANAGEMENT_READERS_JSON:JSON.stringify({reader:'reader@example.test',disabled:'reader@example.test'})};
 const access=(uid,email,config=readerEnv,path='/api/management/access')=>handle(new Request(base+path,{headers:{Authorization:'Bearer '+uid}}),config,async()=>({sub:uid,email}));
 assert.equal((await access('reader','Reader@example.test')).status,200);
 assert.equal((await access('reader','wrong@example.test')).status,403);
 assert.equal((await access('reader',undefined)).status,403);
 assert.equal((await access('stranger','reader@example.test')).status,403);
 assert.equal((await access('disabled','reader@example.test')).status,403);
 assert.equal((await access('reader','reader@example.test',{...readerEnv,MANAGEMENT_READERS_JSON:'{'})).status,403);
 assert.equal((await access('reader','reader@example.test',{...readerEnv,PORTAL_MEMBERS_JSON:'{'})).status,503);
 assert.equal((await access('reader','reader@example.test',{...readerEnv,MANAGEMENT_READERS_JSON:'{}'})).status,403);
 const db={prepare:()=>({bind:()=>({first:async()=>({active:0})})})};
 assert.equal((await access('reader','reader@example.test',{...readerEnv,PORTAL_DB:db})).status,403);
 assert.equal((await access('reader','reader@example.test',readerEnv,'/api/me')).status,403);
 assert.equal((await access('reader','reader@example.test',readerEnv,'/api/admin/users')).status,403);
 assert.equal((await access('reader','reader@example.test',readerEnv,'/api/project/identity')).status,403);
 for(const source of MANAGEMENT_SOURCES) {
  assert.equal((await access('reader','reader@example.test',readerEnv,'/'+source+'/api/management-summary')).status,401);
  assert.equal((await access('reader','wrong@example.test',readerEnv,'/'+source+'/api/management-summary')).status,403);
 }
 assert.equal((await handle(new Request(base+'/api/management/access',{headers:{Authorization:'Bearer invalid'}}),readerEnv,async()=>{throw Object.assign(Error('INVALID_TOKEN'),{status:401})})).status,401);
 assert.equal((await access('manager',undefined,{...readerEnv,MANAGEMENT_READERS_JSON:'broken'})).status,200);
});
const cookie=id=>'__Secure-mobile_'+id+'_session='+'a'.repeat(64);
const month=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',timeZone:'Asia/Jakarta'}).format(new Date());
const fixture={
 dashboard:{month,income:200,expense:100,quality:{complete:true},recent:[{name:'PRIVATE_PERSON'}]},
 cashAccounts:{total:300,quality:{complete:true},accounts:[{number:'PRIVATE_BANK'}]},
 invoices:{review:{outstanding:45,overdue:20,complete:true},invoices:[{name:'PRIVATE_PERSON'}]},
 dashboardRead:{period:month,headcount:{active:4},contracts:{expiring:2,expired:1,review:0},payroll:{net:888888},employees:[{name:'PRIVATE_PERSON'}]},
 bootstrap:{month,summary:{materials:15,low:3,inbound:4,outbound:2,transfer:1},materials:[{name:'PRIVATE_MATERIAL'}]},
 workflowBootstrap:{requests:[{STATUS:'Diajukan',phone:'PRIVATE_PHONE'},{STATUS:'Selesai'}],generated:[{text:'PRIVATE_TEXT'}]},
};
test('fixed read actions return only numeric aggregate, never source records or upstream cookies',async()=>{
 for(const [source,which,expected] of [['finance','finance',[300,200,100,45,20]],['hr','hr',[4,2,1,0]],['gudang','gudang',[15,3,4,2,1]],['administrasi','admin',[1,0,1]]]){
  const requests=[];const r=await managementSummary(make(source,{Cookie:cookie(which)+'; unrelated=PRIVATE_COOKIE'}),source,async(url,init)=>{
   requests.push(JSON.parse(init.body).action);assert.equal(init.method,'POST');assert(!init.headers.get('Cookie').includes('unrelated'));assert(!init.headers.get('Authorization'));return Response.json(fixture[JSON.parse(init.body).action],{headers:{'Set-Cookie':'PRIVATE_COOKIE'}});
  });
  assert.deepEqual(r.metrics.map(x=>x.value),expected);assert(!JSON.stringify(r).includes('PRIVATE'));assert(!JSON.stringify(r).includes('888888'));assert(requests.every(x=>Object.hasOwn(fixture,x)));
 }
});
test('payment limits to finance or admin role, and only permits dashboard read',async()=>{
 const headers={Cookie:cookie('invoice')};const calls=[];
 const response=await managementSummary(make('invoice',headers),'invoice',async(url,init)=>{
  calls.push([new URL(url).pathname,init.method]);if(init.method==='GET')return Response.json({role:'ADMIN',profile:{bank:'PRIVATE'}});
  assert.deepEqual(JSON.parse(typeof init.body==='string'?init.body:new TextDecoder().decode(init.body)),{action:'dashboard',months:1});
  return Response.json({from:month+'-01',records:[{requestDate:month+'-02',status:'SUBMITTED',name:'PRIVATE'},{requestDate:'2020-01-01',status:'SUBMITTED'}],totals:{outstanding:100,paid:50}});
 });
 assert.deepEqual(calls,[['/api/me','GET'],['/api/portal','POST']]);assert.deepEqual(response.metrics.map(x=>x.value),[1,1,100,50]);assert(!JSON.stringify(response).includes('PRIVATE'));
 await assert.rejects(managementSummary(make('invoice',headers),'invoice',async()=>Response.json({role:'PEMOHON'})),/SOURCE_AUTH/);
});
test('Project requires its own admin session; FTTH and FWA stay scoped to selected PO',async()=>{
 const req=make('project',{'X-Management-Project-Session':'secret-project-token'});
 for(const fwa of [false,true]){
 const r=await managementSummary(req,'project',async(url,init)=>{
  assert.equal(new URL(url).pathname,'/api/rpc');const body=JSON.parse(await new Response(init.body).text());assert.equal(body.sessionToken,'secret-project-token');
  if(body.method==='checkSession')return Response.json({ok:true,result:{authenticated:true,user:{role:'ADMIN',name:'PRIVATE'}}});
  assert.equal(body.method,'getDashboard');return Response.json({ok:true,result:{activePO:'PRIVATE',...(fwa?{projectType:'FWA',progress:{OTB:{total:4,complete:2}}}:{progress:Object.fromEntries(['FEEDER','ODC','ODP','TIANG'].map(k=>[k,{total:4,complete:2}]))})}});
 });
 assert.deepEqual(r.metrics.map(x=>x.value),fwa?[4,2,2]:[16,8,8]);assert(!JSON.stringify(r).includes('PRIVATE'));assert(!JSON.stringify(r).includes('secret-project-token'));
 }
 await assert.rejects(managementSummary(req,'project',async()=>Response.json({ok:true,result:{authenticated:true,user:{role:'UPLOADER'}}})),/SOURCE_AUTH/);
});
test('follow-up uses synced snapshot only and exact cumulative ledger; no officer names',async()=>{
 const c={customerId:'PRIVATE_CUSTOMER',id:'1',billingCycle:'202612',billingType:'REGULER',customerStatus:'ISOLIR',paymentStatus:'Belum bayar',status:'Tidak ada respon/Jawaban',officer:'PRIVATE_OFFICER',history:JSON.stringify([{id:'h1',at:'2026-01-01T00:00:00Z',status:'Tidak ada respon/Jawaban',officer:'PRIVATE_OFFICER'}])};
 const r=await managementSummary(make('followup',{'X-Followup-Key':'testkey'}),'followup',async(url,init)=>{
  assert.equal(init.method,'GET');assert.equal(init.headers.get('X-Followup-Key'),'testkey');assert.equal(init.body,undefined);return Response.json({customers:[c],officers:['PRIVATE_OFFICER']});
 });
 assert.deepEqual(r.metrics.map(x=>x.value),[1,1,0,0,0]);assert(!JSON.stringify(r).includes('PRIVATE'));
});
test('unavailable and malformed upstream are not treated as zero',async()=>{
 await assert.rejects(managementSummary(make('hr',{Cookie:cookie('hr')}),'hr',async()=>Response.json({}, {status:503})),/SOURCE_UNAVAILABLE/);
 await assert.rejects(managementSummary(make('hr',{Cookie:cookie('hr')}),'hr',async()=>Response.json({period:month,headcount:{active:null},contracts:{}})),/SOURCE_FORMAT/);
});
