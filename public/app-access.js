import {shortcutEnabled,parseShortcuts,readShortcuts} from './shortcut-access.js';
import {parseProvision,profileStatements} from './profile-provision.js';
// Shared catalogue: values are native role names, never a grant of a native role.
export const APPLICATION_ROLES=Object.freeze({
 project:Object.freeze(['ADMIN','UPLOADER','OPERATOR','SUPERVISOR','PLANNING','PROJEK']),
 finance:Object.freeze(['ADMIN','FINANCE']),
 hr:Object.freeze(['ADMIN','HR','EMPLOYEE','MANAGER','FINANCE']),
 gudang:Object.freeze(['ADMIN','GUDANG']),
 payment:Object.freeze(['ADMIN','FINANCE']),
 administrasi:Object.freeze(['ADMIN','STAF']),
 management:Object.freeze(['READER'])
});
export const APPLICATIONS=Object.freeze(Object.keys(APPLICATION_ROLES));
const error=(message,status=400)=>Object.assign(Error(message),{status});
export function parsePolicies(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==APPLICATIONS.length)throw error('INVALID_APP_POLICY');
 const normalized={};
 for(const app of APPLICATIONS){
  if(!Object.hasOwn(input,app))throw error('INVALID_APP_POLICY');
  const value=input[app];
  if(value!=='INHERIT'&&value!=='DENY'&&!APPLICATION_ROLES[app].includes(value))throw error('INVALID_APP_POLICY');
  normalized[app]=value;
 }
 return normalized;
}
export const inheritedPolicies=()=>Object.fromEntries(APPLICATIONS.map(app=>[app,'INHERIT']));
export const accessPolicyEnabled=env=>env.PORTAL_APP_ACCESS_ENABLED==='true';
export async function readAppPolicies(uid,env){
 if(!accessPolicyEnabled(env))return inheritedPolicies();
 if(!env.PORTAL_DB)throw error('ACCESS_POLICY_UNAVAILABLE',503);
 // Migration is mandatory before enabling; database errors fail closed.
 const row=await env.PORTAL_DB.prepare('SELECT policies FROM portal_application_access WHERE uid=?').bind(uid).first();
 if(!row)return inheritedPolicies();
 try{return parsePolicies(JSON.parse(row.policies));}catch{throw error('ACCESS_POLICY_UNAVAILABLE',503);}
}
export function policyAllows(policies,app){return policies[app]!=='DENY';}
export function assertAppPolicy(policies,app,request){
 const selected=policies[app];
 if(selected==='DENY')throw error('APP_ACCESS_DENIED',403);
 if(selected==='INHERIT'||app==='management')return {};
 // Old native adapters do not understand the restricted role. Never send a
 // role cap to an adapter unless it explicitly supports native enforcement.
 if(request.headers.get('X-BCI-Policy-Version')!=='1')throw error('APP_POLICY_ADAPTER_REQUIRED',403);
 return {requiredRole:selected};
}
export async function saveAppPolicies(db,env,claims,input,at){
 if(!accessPolicyEnabled(env))throw error('ACCESS_POLICY_UNAVAILABLE',503);
 if(typeof input.uid!=='string'||!input.uid||input.uid.length>128||!Number.isInteger(input.revision)||input.confirmed!==true)throw error('INVALID_APP_POLICY');
 const next=parsePolicies(input.policies);const provision=parseProvision(input.provision,next,env);
 const row=await db.prepare('SELECT uid,active,revision FROM portal_users WHERE uid=?').bind(input.uid).first();
 if(!row)throw error('USER_NOT_FOUND',404);
 if(row.active!==1)throw error('TARGET_USER_INACTIVE',409);
 if(row.revision!==input.revision)throw error('CONFLICT_REFRESH_REQUIRED',409);
 let ids=[];try{ids=JSON.parse(env.PORTAL_ADMIN_UIDS||'[]');}catch{}
 // Other native systems already require central administrator status for ADMIN.
 // Do not offer or store a role which they would never accept.
 if(!Array.isArray(ids)||!ids.includes(input.uid)){
  for(const app of ['finance','hr','gudang','payment','administrasi'])if(next[app]==='ADMIN')throw error('ADMIN_ROLE_REQUIRES_PORTAL_ADMIN',409);
 }
 const old=await readAppPolicies(input.uid,env);
 const hasShortcuts=Object.hasOwn(input,'shortcuts');
 if(hasShortcuts&&!shortcutEnabled(env))throw error('SHORTCUT_POLICY_UNAVAILABLE',503);
 const shortcuts=hasShortcuts?parseShortcuts(input.shortcuts):null;
 // Pemohon is a shortcut only and must never be treated as native ADMIN/FINANCE.
 if(shortcuts?.invoiceApplicant&&next.payment!=='DENY')throw error('INVALID_SHORTCUT_POLICY');
 const oldShortcuts=hasShortcuts?await readShortcuts(input.uid,env,Array.isArray(ids)&&ids.includes(input.uid)):null;
 const changeId=crypto.randomUUID();
 const serialized=JSON.stringify(next);
 // Every write and audit is conditional on the same user revision. All
 // statements run in a D1 transaction; concurrent admin edits cannot overwrite.
 const profileWrites=await profileStatements(db,env,claims,row,next,provision,changeId,at);
 const result=await db.batch([
  db.prepare('INSERT INTO portal_application_access(uid,policies,change_id,updated_at) SELECT uid,?,?,? FROM portal_users WHERE uid=? AND revision=? AND active=1 ON CONFLICT(uid) DO UPDATE SET policies=excluded.policies,change_id=excluded.change_id,updated_at=excluded.updated_at').bind(serialized,changeId,at,input.uid,input.revision),
  db.prepare("INSERT INTO portal_audit(id,actor_uid,action,target_uid,detail,created_at) SELECT ?,?,'SET_APP_ACCESS',?,?,? WHERE EXISTS(SELECT 1 FROM portal_application_access WHERE uid=? AND change_id=?)").bind(crypto.randomUUID(),claims.sub,input.uid,JSON.stringify({before:old,after:next,...(hasShortcuts?{shortcutsBefore:oldShortcuts,shortcutsAfter:shortcuts}:{})}),at,input.uid,changeId),
  ...(hasShortcuts?[db.prepare('INSERT INTO portal_shortcut_access(uid,shortcuts,change_id,updated_at) SELECT uid,?,?,? FROM portal_users WHERE uid=? AND revision=? AND active=1 ON CONFLICT(uid) DO UPDATE SET shortcuts=excluded.shortcuts,change_id=excluded.change_id,updated_at=excluded.updated_at').bind(JSON.stringify(shortcuts),changeId,at,input.uid,input.revision)]:[]),
  ...profileWrites,
  db.prepare('UPDATE portal_users SET revision=revision+1,updated_at=? WHERE uid=? AND revision=? AND EXISTS(SELECT 1 FROM portal_application_access WHERE uid=? AND change_id=?)').bind(at,input.uid,input.revision,input.uid,changeId)
 ]);
 if(!result[0].meta.changes||!result[result.length-1].meta.changes)throw error('CONFLICT_REFRESH_REQUIRED',409);
 return {success:true};
}
