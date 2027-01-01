import {defaultShortcuts,SHORTCUTS} from '../public/shortcut-access.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {handle} from '../public/_worker.js';
import {inheritedPolicies,APPLICATION_ROLES} from '../public/app-access.js';
function setup(enabled=true){
 const sql=new DatabaseSync(':memory:');
 for(const file of ['0001_users.sql','0002_application_access.sql','0003_profile_provision.sql','0004_shortcut_access.sql'])sql.exec(fs.readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
 function statement(query,args=[]){return {bind(...values){return statement(query,values)},async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}},run(){const r=sql.prepare(query).run(...args);return {meta:{changes:Number(r.changes)}}}}}
 const db={prepare:statement,async batch(items){sql.exec('BEGIN');try{const result=items.map(item=>item.run());sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
 for(const [uid,project] of [['admin',1],['staff',1],['other',0]])sql.prepare('INSERT INTO portal_users(uid,email,name,active,project_enabled,project_user_id,updated_at) VALUES(?,?,?,?,?,?,?)').run(uid,uid+'@test.example',uid,1,project,project?'id-'+uid:null,'now');
 const env={PORTAL_DB:db,PORTAL_APP_ACCESS_ENABLED:enabled?'true':'false',PORTAL_ADMIN_UIDS:'["admin"]',MANAGEMENT_READERS_JSON:'{"staff":"staff@test.example"}'};
 for(const app of Object.keys(APPLICATION_ROLES).filter(a=>a!=='management'))env[app.toUpperCase()+'_SSO_ENABLED']='true';
 async function request(path,{uid='staff',body,origin='https://mobile.test',headers={}}={}){
  return handle(new Request('https://mobile.test'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer synthetic',Origin:origin,'Content-Type':'application/json',...headers},...(body?{body:JSON.stringify(body)}:{})}),env,async()=>({sub:uid,email:uid+'@test.example',exp:9999999999}));
 }
 const write=(policies,revision=1,extra={})=>request('/api/admin/app-access',{uid:'admin',body:{uid:'staff',revision,policies,confirmed:true,...extra}});
 return {request,write,sql,env};
}
test('inherited policy preserves memberships, all six exchanges, and management by default',async()=>{
 const t=setup();
 const account=await (await t.request('/api/account/access')).json();
 for(const app of Object.keys(APPLICATION_ROLES).filter(a=>a!=='management')){assert.equal(account[app+'Sso'],true);const response=await t.request('/api/'+app+'/identity');assert.equal(response.status,200);assert.equal((await response.json()).requiredRole,undefined);}
 assert.equal((await t.request('/api/management/access')).status,200);
 t.sql.close();
});
test('explicit denial hides workspace tile and blocks proof, even with a policy-version header',async()=>{
 const t=setup();const p={...inheritedPolicies(),hr:'DENY',payment:'DENY',management:'DENY',project:'DENY'};
 assert.equal((await t.write(p)).status,200);
 const account=await (await t.request('/api/account/access')).json();assert.equal(account.hrSso,false);assert.equal(account.paymentSso,false);assert.equal(account.project,false);assert.equal(account.management,false);assert.equal(account.financeSso,true);
 for(const app of ['hr','payment','project'])assert.equal((await t.request('/api/'+app+'/identity',{headers:{'X-BCI-Policy-Version':'1'}})).status,403);
 assert.equal((await t.request('/api/management/access')).status,403);
 assert.equal((await t.request('/api/admin/users',{uid:'admin'})).status,200);
 assert.equal(t.sql.prepare("SELECT count(*) AS n FROM portal_audit WHERE action='SET_APP_ACCESS'").get().n,1);t.sql.close();
});
test('explicit role is sent only to capable adapter; legacy adapters fail closed, no grants',async()=>{
 const t=setup();const p={...inheritedPolicies(),hr:'EMPLOYEE',finance:'FINANCE',gudang:'GUDANG',payment:'FINANCE',administrasi:'STAF',project:'OPERATOR',management:'READER'};
 assert.equal((await t.write(p)).status,200);
 for(const app of Object.keys(APPLICATION_ROLES).filter(a=>a!=='management')){
  assert.equal((await t.request('/api/'+app+'/identity')).status,403);
  const response=await t.request('/api/'+app+'/identity',{headers:{'X-BCI-Policy-Version':'1'}});
  assert.equal(response.status,200);assert.equal((await response.json()).requiredRole,p[app]);
 }
 assert.equal((await t.request('/api/project/identity',{uid:'other',headers:{'X-BCI-Policy-Version':'1'}})).status,403);
 const other=await t.request('/api/management/access',{uid:'other'});assert.equal(other.status,403);
 t.sql.close();
});
test('cross-origin, nonadmin, unknown roles, stale revisions and missing confirmation cannot write',async()=>{
 const t=setup(),p=inheritedPolicies(),body={uid:'staff',revision:1,policies:p,confirmed:true};
 assert.equal((await t.request('/api/admin/app-access',{uid:'staff',body})).status,403);
 assert.equal((await t.request('/api/admin/app-access',{uid:'admin',body,origin:'https://evil.test'})).status,403);
 assert.equal((await t.write({...p,hr:'SUPERVISOR'})).status,400);
 assert.equal((await t.write({...p,finance:'ADMIN'})).status,409);
 assert.equal((await t.write(p,1,{confirmed:false})).status,400);
 assert.equal(t.sql.prepare('SELECT count(*) AS n FROM portal_application_access').get().n,0);
 assert.equal((await t.write({...p,hr:'DENY'})).status,200);
 assert.equal((await t.write(p,1)).status,409);
 assert.equal(t.sql.prepare('SELECT count(*) AS n FROM portal_audit').get().n,1);
 assert.equal((await t.write(p,2)).status,200);assert.equal((await t.request('/api/hr/identity')).status,200);
 const admin=await (await t.request('/api/admin/users',{uid:'admin'})).json();assert.equal(admin.policyReady,true);assert.equal(admin.users.find(u=>u.uid==='staff').appPolicies.hr,'INHERIT');
 t.sql.close();
});
test('flag off retains existing compatibility; flag on requires intact migration and valid data',async()=>{
 const t=setup(false),p=inheritedPolicies();assert.equal((await t.write(p)).status,503);assert.equal((await t.request('/api/hr/identity')).status,200);
 t.env.PORTAL_APP_ACCESS_ENABLED='true';t.sql.exec('DROP TABLE portal_application_access');
 assert.equal((await t.request('/api/hr/identity')).status,503);assert.equal((await t.request('/api/account/access')).status,503);t.sql.close();
});

test('new memberships start denied, static established membership preserved, Project request still requires native mapping',async()=>{
 const t=setup();
 t.env.PORTAL_MEMBERS_JSON=JSON.stringify({legacy:{active:true,name:'Legacy',project:{enabled:true,userId:'legacy-id'}}});
 const register=(uid,projectRequested=false)=>t.request('/api/admin/users',{uid:'admin',body:{uid,name:uid,email:uid+'@test.example',active:true,projectRequested}});
 assert.equal((await register('new')).status,200);
 const newAccess=await (await t.request('/api/account/access',{uid:'new'})).json();
 for(const app of Object.keys(APPLICATION_ROLES).filter(a=>a!=='management'))assert.equal(newAccess[app+'Sso'],false);
 assert.equal((await register('legacy')).status,200);assert.equal((await t.request('/api/hr/identity',{uid:'legacy'})).status,200);
 assert.equal((await register('projectrequest',true)).status,200);
 assert.equal((await t.request('/api/project/identity',{uid:'projectrequest'})).status,403);
 const row=t.sql.prepare('SELECT policies FROM portal_application_access WHERE uid=?').get('projectrequest');
 assert.equal(JSON.parse(row.policies).project,'INHERIT');
 t.sql.close();
});

test('new-profile creation only explicit opt-in with matching identity, current revision, role, and capable adapter',async()=>{
 const t=setup();const p={...inheritedPolicies(),finance:'FINANCE',gudang:'GUDANG',hr:'EMPLOYEE'};
 const grant={finance:{nip:''},gudang:{nip:''},hr:{nip:'BCI-2026-0001'}};
 const headers={'X-BCI-Policy-Version':'1','X-BCI-Profile-Version':'1'};
 assert.equal((await t.write(p,1,{provision:grant})).status,503);
 t.env.PORTAL_PROFILE_PROVISION_ENABLED='true';
 assert.equal((await t.write(p,1,{provision:{hr:{nip:''}}})).status,400);
 assert.equal((await t.write(p,1,{provision:{management:{}}})).status,400);
 assert.equal((await t.write(p,1,{provision:grant})).status,200);
 const identity=async(app,h=headers)=>await (await t.request('/api/'+app+'/identity',{headers:h})).json();
 const first=(await identity('finance')).profileProvision;
 assert.equal(first.email,'staff@test.example');assert.equal(first.role,'FINANCE');
 assert.equal((await identity('hr')).profileProvision.nip,'BCI-2026-0001');
 assert.equal((await identity('finance',{'X-BCI-Policy-Version':'1'})).profileProvision,undefined);
 assert.equal((await identity('payment')).profileProvision,undefined);
 assert.equal(t.sql.prepare("SELECT count(*) AS n FROM portal_audit WHERE action='PREPARE_APP_PROFILE'").get().n,3);
 assert.equal((await t.write(p,2,{provision:grant})).status,200);
 assert.equal((await identity('finance')).profileProvision.grantId,first.grantId);
 assert.equal((await t.write(p,3)).status,200);
 assert.equal((await identity('finance')).profileProvision,undefined);
 assert.equal((await t.write(p,4,{provision:grant})).status,200);
 assert.equal((await identity('finance')).profileProvision.grantId,first.grantId);
 t.sql.prepare('UPDATE portal_users SET email=? WHERE uid=?').run('changed@example.test','staff');
 assert.equal((await identity('finance')).profileProvision,undefined);
 t.sql.close();
});
test('profile intent does not assign admins or reuse existing email, no writes on stale or invalid policy',async()=>{
 const t=setup();t.env.PORTAL_PROFILE_PROVISION_ENABLED='true';
 const p={...inheritedPolicies(),finance:'FINANCE'};
 assert.equal((await t.write(p,4,{provision:{finance:{}}})).status,409);
 assert.equal((await t.write({...p,finance:'ADMIN'},1,{provision:{finance:{}}})).status,400);
 t.sql.prepare("UPDATE portal_users SET email='staff@test.example' WHERE uid='other'").run();
 assert.equal((await t.write(p,1,{provision:{finance:{}}})).status,409);
 assert.equal(t.sql.prepare('SELECT count(*) AS n FROM portal_profile_intents').get().n,0);
 assert.equal(t.sql.prepare('SELECT count(*) AS n FROM portal_application_access').get().n,0);
 t.sql.close();
});

test('admin can set presentation shortcuts and Invoice Pemohon without granting native Payment role',async()=>{
 const t=setup();t.env.PORTAL_SHORTCUT_ACCESS_ENABLED='true';
 const initial=await (await t.request('/api/account/access')).json();assert.deepEqual(initial.shortcuts,defaultShortcuts(false));
 const admin=await (await t.request('/api/account/access',{uid:'admin'})).json();assert.deepEqual(admin.shortcuts,defaultShortcuts(true));
 const p={...inheritedPolicies(),payment:'DENY',finance:'DENY'};
 const shortcuts={...defaultShortcuts(),invoiceApplicant:true,followup:true,starliteBilling:true};
 assert.equal((await t.write(p,1,{shortcuts})).status,200);
 const acct=await (await t.request('/api/account/access')).json();assert.deepEqual(acct.shortcuts,shortcuts);assert.equal(acct.paymentSso,false);assert.equal(acct.financeSso,false);
 assert.equal((await t.request('/api/payment/identity',{headers:{'X-BCI-Policy-Version':'1'}})).status,403);
 const users=await (await t.request('/api/admin/users',{uid:'admin'})).json();assert.equal(users.shortcutReady,true);assert.deepEqual(users.users.find(u=>u.uid==='staff').shortcuts,shortcuts);
 const audit=t.sql.prepare("SELECT detail FROM portal_audit WHERE action='SET_APP_ACCESS'").get();assert.deepEqual(JSON.parse(audit.detail).shortcutsAfter,shortcuts);
 // Stale and unauthorized writes may not change either set of rights.
 assert.equal((await t.write(p,1,{shortcuts:defaultShortcuts()})).status,409);
 assert.equal((await t.request('/api/admin/app-access',{uid:'staff',body:{uid:'staff',revision:2,policies:p,shortcuts:defaultShortcuts(),confirmed:true}})).status,403);
 assert.equal((await t.write({...p,payment:'FINANCE'},2,{shortcuts})).status,400);
 assert.equal((await t.write(p,2,{shortcuts:{...shortcuts,followup:'true'}})).status,400);
 assert.equal((await t.write(p,2,{shortcuts:{...shortcuts,unknown:true}})).status,400);
 assert.deepEqual(JSON.parse(t.sql.prepare('SELECT shortcuts FROM portal_shortcut_access WHERE uid=?').get('staff').shortcuts),shortcuts);
 // Change only visibility, preserve native policy and audit under one revision.
 assert.equal((await t.write(p,2,{shortcuts:defaultShortcuts()})).status,200);
 assert.deepEqual((await (await t.request('/api/account/access')).json()).shortcuts,defaultShortcuts());
 assert.equal(t.sql.prepare("SELECT revision FROM portal_users WHERE uid='staff'").get().revision,3);
 t.sql.close();
});
test('shortcut access fails closed for inactive, management-only, malformed and missing-policy storage',async()=>{
 const t=setup();t.env.PORTAL_SHORTCUT_ACCESS_ENABLED='true';
 assert.equal((await t.request('/api/account/access',{uid:'outsider'})).status,200);
 assert.deepEqual((await (await t.request('/api/account/access',{uid:'outsider'})).json()).shortcuts,defaultShortcuts());
 t.sql.prepare("UPDATE portal_users SET active=0 WHERE uid='staff'").run();
 assert.equal((await t.request('/api/account/access')).status,403);
 t.sql.prepare("UPDATE portal_users SET active=1 WHERE uid='staff'").run();
 t.sql.prepare("INSERT INTO portal_shortcut_access(uid,shortcuts,change_id,updated_at) VALUES(?,?,?,?)").run('staff','{"followup":true}','bad','now');
 assert.equal((await t.request('/api/account/access')).status,503);
 t.sql.exec('DROP TABLE portal_shortcut_access');
 assert.equal((await t.request('/api/account/access')).status,503);
 // The older native auth endpoint is independent of presentation storage.
 assert.equal((await t.request('/api/hr/identity')).status,200);
 t.env.PORTAL_SHORTCUT_ACCESS_ENABLED='false';
 assert.equal((await t.request('/api/account/access')).status,200);
 t.sql.close();
});

test('one Administrasi card can use public visibility with native access denied; legacy dual permissions remain compatible',async()=>{
 const t=setup();t.env.PORTAL_SHORTCUT_ACCESS_ENABLED='true';
 const publicPolicy={...inheritedPolicies(),administrasi:'DENY'};
 const shortcuts={...defaultShortcuts(),administrasiPublic:true};
 assert.equal((await t.write(publicPolicy,1,{shortcuts})).status,200);
 let acct=await (await t.request('/api/account/access')).json();assert.equal(acct.shortcuts.administrasiPublic,true);assert.equal(acct.administrasiSso,false);
 assert.equal((await t.request('/api/administrasi/identity',{headers:{'X-BCI-Policy-Version':'1'}})).status,403);
 assert.equal((await t.write({...publicPolicy,administrasi:'PUBLIK'},2,{shortcuts})).status,400,'public is never a native role');
 assert.equal((await t.write({...publicPolicy,administrasi:'STAF'},2,{shortcuts})).status,200,'legacy dual authorization remains readable');
 acct=await (await t.request('/api/account/access')).json();assert.equal(acct.shortcuts.administrasiPublic,true);assert.equal(acct.administrasiSso,true);
 const native=await t.request('/api/administrasi/identity',{headers:{'X-BCI-Policy-Version':'1'}});assert.equal(native.status,200);assert.equal((await native.json()).requiredRole,'STAF');
 assert.equal((await t.write(publicPolicy,3,{shortcuts:defaultShortcuts()})).status,200);
 acct=await (await t.request('/api/account/access')).json();assert.equal(acct.shortcuts.administrasiPublic,false);assert.equal(acct.administrasiSso,false);
 t.sql.close();
});
