// Only explicitly authorized new profiles, never an upgrade or an existing-account link.
export const PROFILE_ROLES=Object.freeze({finance:Object.freeze(['FINANCE']),hr:Object.freeze(['HR','EMPLOYEE','MANAGER','FINANCE']),gudang:Object.freeze(['GUDANG']),payment:Object.freeze(['FINANCE']),administrasi:Object.freeze(['STAF'])});
export const profileProvisionEnabled=env=>env.PORTAL_PROFILE_PROVISION_ENABLED==='true'&&env.PORTAL_APP_ACCESS_ENABLED==='true';
const err=(message,status=400)=>Object.assign(Error(message),{status});
const emailOk=email=>typeof email==='string'&&email.length<=254&&!/^[=+@-]/.test(email)&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&email===email.trim().toLowerCase();
export function parseProvision(input,policies,env){
 if(input===undefined)return {};
 if(!profileProvisionEnabled(env))throw err('PROFILE_PROVISION_UNAVAILABLE',503);
 if(!input||typeof input!=='object'||Array.isArray(input))throw err('INVALID_PROFILE_PROVISION');
 const result={};
 for(const [app,options] of Object.entries(input)){
  if(!Object.hasOwn(PROFILE_ROLES,app)||!PROFILE_ROLES[app].includes(policies[app])||!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>k!=='nip'))throw err('INVALID_PROFILE_PROVISION');
  const needsNip=app==='hr'&&policies.hr!=='HR',nip=options.nip??'';
  if(typeof nip!=='string'||(needsNip?!/^BCI-\d{4}-\d{4}$/.test(nip):nip!==''))throw err('INVALID_PROFILE_PROVISION');
  result[app]={nip};
 }
 return result;
}
export async function profileStatements(db,env,claims,row,next,provision,changeId,at){
 if(!Object.keys(provision).length)return [];
 const user=await db.prepare('SELECT uid,email,name FROM portal_users WHERE uid=?').bind(row.uid).first();
 if(!user||!emailOk(user.email)||typeof user.name!=='string'||!user.name.trim()||user.name.length>100||/[\r\n\x00-\x1f]/.test(user.name))throw err('PROFILE_IDENTITY_INVALID',409);
 const duplicates=await db.prepare('SELECT count(*) AS n FROM portal_users WHERE lower(email)=?').bind(user.email).first();
 if(duplicates.n!==1)throw err('PROFILE_IDENTITY_CONFLICT',409);
 const expires=Date.now()+7*86400000,statements=[];
 for(const [app,{nip}] of Object.entries(provision)){
  const grantId=crypto.randomUUID();
  statements.push(db.prepare(`INSERT INTO portal_profile_intents(uid,application,grant_id,role,email,employee_nip,policy_change_id,user_revision,actor_uid,expires_at,created_at)
   SELECT uid,?,?,?,?,?,?,?,?,?,? FROM portal_users WHERE uid=? AND active=1 AND revision=? AND EXISTS(SELECT 1 FROM portal_application_access WHERE uid=? AND change_id=?)
   ON CONFLICT(uid,application) DO UPDATE SET grant_id=CASE WHEN role=excluded.role AND email=excluded.email AND employee_nip=excluded.employee_nip THEN grant_id ELSE excluded.grant_id END,role=excluded.role,email=excluded.email,employee_nip=excluded.employee_nip,policy_change_id=excluded.policy_change_id,user_revision=excluded.user_revision,actor_uid=excluded.actor_uid,expires_at=excluded.expires_at,created_at=excluded.created_at`).bind(app,grantId,next[app],user.email,nip,changeId,row.revision+1,claims.sub,expires,at,row.uid,row.revision,row.uid,changeId));
  statements.push(db.prepare("INSERT INTO portal_audit(id,actor_uid,action,target_uid,detail,created_at) SELECT ?,?,'PREPARE_APP_PROFILE',?,?,? WHERE EXISTS(SELECT 1 FROM portal_profile_intents WHERE uid=? AND application=? AND policy_change_id=?)").bind(crypto.randomUUID(),claims.sub,row.uid,JSON.stringify({app,role:next[app]}),at,row.uid,app,changeId));
 }
 return statements;
}
export async function profileIdentity(env,claims,app,requiredRole,request){
 if(!profileProvisionEnabled(env)||request.headers.get('X-BCI-Profile-Version')!=='1'||!Object.hasOwn(PROFILE_ROLES,app)||!PROFILE_ROLES[app].includes(requiredRole))return {};
 try{
  const row=await env.PORTAL_DB.prepare(`SELECT i.grant_id,i.role,i.email,i.employee_nip,u.name FROM portal_profile_intents i JOIN portal_users u ON u.uid=i.uid JOIN portal_application_access a ON a.uid=i.uid WHERE i.uid=? AND i.application=? AND i.policy_change_id=a.change_id AND i.user_revision=u.revision AND i.email=u.email AND u.active=1 AND i.role=? AND i.expires_at>?`).bind(claims.sub,app,requiredRole,Date.now()).first();
  if(!row||!emailOk(row.email)||typeof claims.email!=='string'||claims.email.trim().toLowerCase()!==row.email)return {};
  return {profileProvision:{grantId:row.grant_id,role:row.role,email:row.email,name:row.name,nip:row.employee_nip}};
 }catch{return {};} // Native pairing remains available on provisioning-only outage.
}
