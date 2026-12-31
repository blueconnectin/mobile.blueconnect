// Only visibility in BCI Mobile. These flags never grant native roles,
// create profiles, or revoke standalone/public routes.
export const SHORTCUTS=Object.freeze(['invoiceApplicant','followup','administrasiPublic','topology','partner','saleskit','starliteBilling']);
export const shortcutEnabled=env=>env.PORTAL_SHORTCUT_ACCESS_ENABLED==='true'&&env.PORTAL_APP_ACCESS_ENABLED==='true';
const error=(message,status=400)=>Object.assign(Error(message),{status});
export const defaultShortcuts=(admin=false)=>Object.fromEntries(SHORTCUTS.map(key=>[key,admin===true&&key!=='invoiceApplicant']));
export function parseShortcuts(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==SHORTCUTS.length)throw error('INVALID_SHORTCUT_POLICY');
 const result={};
 for(const k of SHORTCUTS){if(!Object.hasOwn(input,k)||typeof input[k]!=='boolean')throw error('INVALID_SHORTCUT_POLICY');result[k]=input[k];}
 return result;
}
export function storedShortcuts(value,admin=false){
 if(value===undefined||value===null)return defaultShortcuts(admin);
 try{return parseShortcuts(JSON.parse(value));}catch{throw error('SHORTCUT_POLICY_UNAVAILABLE',503);}
}
export async function readShortcuts(uid,env,admin=false){
 if(!shortcutEnabled(env))return defaultShortcuts(false);
 if(!env.PORTAL_DB)throw error('SHORTCUT_POLICY_UNAVAILABLE',503);
 const row=await env.PORTAL_DB.prepare('SELECT shortcuts FROM portal_shortcut_access WHERE uid=?').bind(uid).first();
 return storedShortcuts(row?.shortcuts,admin);
}
