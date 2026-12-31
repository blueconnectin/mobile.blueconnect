import {SHORTCUTS,defaultShortcuts} from './shortcut-access.js';
// Central Firebase identity doesn't grant native roles. Every exchange is verified
// by the application's own backend. Never send a token in a URL or store a Firebase token.
export const PROJECT_TOKEN='MOBILE_PROJECT_SESSION_TOKEN';
const PROJECT_LINK_MARK='BCI_CENTRAL_PROJECT_LINK_V1';
const roleSet=new Set(['ADMIN','UPLOADER','OPERATOR','SUPERVISOR','PLANNING','PROJEK']);
const safeJson=async response=>{try{return await response.json();}catch{return null;}};
const denied=unavailable=>({member:false,management:false,admin:false,project:false,projectSso:false,financeSso:false,hrSso:false,gudangSso:false,paymentSso:false,administrasiSso:false,shortcuts:defaultShortcuts(false),unavailable});
export async function centralAccess(user,fetcher=fetch){
 if(!user||!user.uid)return denied(false);
 try {
  const token=await user.getIdToken();
  const response=await fetcher('/api/account/access',{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});
  if(!response.ok)return denied(![401,403].includes(response.status));
  const data=await safeJson(response);
  if(data?.uid!==user.uid)return denied(true);
  const member=data.member===true,project=member&&data.project===true;
  const shortcuts=Object.fromEntries(SHORTCUTS.map(key=>[key,member&&data.shortcuts?.[key]===true]));
  return {member,management:data.management===true,shortcuts,admin:member&&data.admin===true,project,
    projectSso:project&&data.projectSso===true,financeSso:member&&data.financeSso===true,hrSso:member&&data.hrSso===true,gudangSso:member&&data.gudangSso===true,paymentSso:member&&data.paymentSso===true,administrasiSso:member&&data.administrasiSso===true,unavailable:data.unavailable===true};
 }catch{return denied(true);}
}
const fingerprint=async token=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(x=>x.toString(16).padStart(2,'0')).join('');
async function rpc(method,args,sessionToken,fetcher,timeout=95000){
 const r=await fetcher('/project/api/rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({protocol:1,method,args,sessionToken}),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(timeout)});
 const d=await safeJson(r);if(!r.ok||d?.ok!==true)throw Error('PROJECT_SESSION_UNAVAILABLE');return d.result;
}
export async function openProject(user,access,{fetcher=fetch,storage=localStorage,isCurrent=()=>true}={}){
 if(!user||access?.projectSso!==true||!isCurrent())throw Error('PROJECT_SSO_NOT_ENABLED');
 // The cached-in-page result only determines UI routing. Project's native
 // loginWithPortal always revalidates a fresh Firebase token against the live
 // central identity endpoint (flag, member, mapping), then the local active role.
 // Do not do a second redundant browser preflight before that mandatory gate.
 const firebaseToken=await user.getIdToken(true);
 if(!isCurrent())throw Error('PROJECT_SESSION_CHANGED');
 const result=await rpc('loginWithPortal',[firebaseToken],'',fetcher);
 if(result?.success!==true||typeof result.token!=='string'||!result.token||result.token.length>1024||/\s/.test(result.token)||!roleSet.has(result.user?.role)||!result.user?.userId)throw Error('PROJECT_SESSION_UNAVAILABLE');
 if(!isCurrent()){
  try{await rpc('logoutSession',[result.token],result.token,fetcher,8000);}catch{}
  throw Error('PROJECT_SESSION_CHANGED');
 }
 const hash=await fingerprint(result.token);
 if(!isCurrent()){
  try{await rpc('logoutSession',[result.token],result.token,fetcher,8000);}catch{}
  throw Error('PROJECT_SESSION_CHANGED');
 }
 // Only store the native session in the exact key already used by the application.
 // Marker contains an irreversible digest, not another credential.
 try{storage.setItem(PROJECT_LINK_MARK,JSON.stringify({uid:user.uid,hash}));storage.setItem(PROJECT_TOKEN,result.token);}
 catch{try{storage.removeItem(PROJECT_LINK_MARK);}catch{}try{await rpc('logoutSession',[result.token],result.token,fetcher,8000);}catch{}throw Error('PROJECT_STORAGE_UNAVAILABLE');}
 return true;
}
export async function closeLinkedProject(user,{fetcher=fetch,storage=localStorage}={}){
 // A manual Project login may have replaced a linked session; don't remove it.
 if(!user)return false;
 let marker,token;
 try{marker=JSON.parse(storage.getItem(PROJECT_LINK_MARK)||'null');token=storage.getItem(PROJECT_TOKEN);}catch{return false;}
 if(!marker||marker.uid!==user.uid||!token||marker.hash!==await fingerprint(token))return false;
 if(storage.getItem(PROJECT_TOKEN)!==token)return false;
 storage.removeItem(PROJECT_TOKEN);storage.removeItem(PROJECT_LINK_MARK);
 try{await rpc('logoutSession',[token],token,fetcher,8000);}catch{}
 return true;
}

// Finance uses its original HttpOnly scoped cookie; the native token is never
// returned to JS. Pairing requires explicit existing Finance credentials once.
async function financeRpc(action,record,fetcher=fetch,timeout=85000){
 const response=await fetcher('/finance/api/finance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...(record?{record}:{})}),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(timeout)});
 const data=await safeJson(response);if(!response.ok||!data)throw Error(typeof data?.error==='string'&&/^[A-Z_]{1,60}$/.test(data.error)?data.error:'FINANCE_SESSION_UNAVAILABLE');return data;
}
export async function openFinance(user,access,{fetcher=fetch,credentials=null,isCurrent=()=>true}={}){
 if(!user||access?.financeSso!==true||!isCurrent())throw Error('FINANCE_SSO_NOT_ENABLED');
 const portalToken=await user.getIdToken(true);
 if(!isCurrent())throw Error('FINANCE_SESSION_CHANGED');
 const record=credentials?{portalToken,email:credentials.email,password:credentials.password,confirmed:true}:{portalToken};
 const data=await financeRpc(credentials?'authPortalLink':'authPortalLogin',record,fetcher);
 if(!isCurrent()){await closeLinkedFinance({fetcher});throw Error('FINANCE_SESSION_CHANGED');}
 if(!data.user?.id||!['ADMIN','FINANCE'].includes(data.user.role)||data.user.active!==true){await closeLinkedFinance({fetcher});throw Error('FINANCE_SESSION_UNAVAILABLE');}
 return true;
}
export async function closeLinkedFinance({fetcher=fetch}={}){
 // Server only closes Finance cookies issued from the linked SSO flow.
 try{return (await financeRpc('authPortalLogout',null,fetcher,8000)).signedOut===true;}catch{return false;}
}

// HR uses its original HttpOnly scoped cookie; the native token is never
// returned to JS. Pairing requires explicit existing HR credentials once.
async function hrRpc(action,record,fetcher=fetch,timeout=85000){
 const response=await fetcher('/hr/api/hr',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...(record?{record}:{})}),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(timeout)});
 const data=await safeJson(response);if(!response.ok||!data)throw Error(typeof data?.error==='string'&&/^[A-Z_]{1,60}$/.test(data.error)?data.error:'HR_SESSION_UNAVAILABLE');return data;
}
export async function openHR(user,access,{fetcher=fetch,credentials=null,isCurrent=()=>true}={}){
 if(!user||access?.hrSso!==true||!isCurrent())throw Error('HR_SSO_NOT_ENABLED');
 const portalToken=await user.getIdToken(true);
 if(!isCurrent())throw Error('HR_SESSION_CHANGED');
 const record=credentials?{portalToken,email:credentials.email,password:credentials.password,confirmed:true}:{portalToken};
 const data=await hrRpc(credentials?'authPortalLink':'authPortalLogin',record,fetcher);
 if(!isCurrent()){await closeLinkedHR({fetcher});throw Error('HR_SESSION_CHANGED');}
 if(!data.user?.id||!['ADMIN','HR','EMPLOYEE','MANAGER','FINANCE'].includes(data.user.role)||data.user.active!==true){await closeLinkedHR({fetcher});throw Error('HR_SESSION_UNAVAILABLE');}
 return true;
}
export async function closeLinkedHR({fetcher=fetch}={}){
 // Server only closes HR cookies issued from the linked SSO flow.
 try{return (await hrRpc('authPortalLogout',null,fetcher,8000)).signedOut===true;}catch{return false;}
}

// Gudang uses its original HttpOnly scoped cookie; the native token is never
// returned to JS. Pairing requires explicit existing Gudang credentials once.
async function gudangRpc(action,record,fetcher=fetch,timeout=85000){
 const response=await fetcher('/gudang/api/gudang',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...(record?{record}:{})}),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(timeout)});
 const data=await safeJson(response);if(!response.ok||!data)throw Error(typeof data?.error==='string'&&/^[A-Z_]{1,60}$/.test(data.error)?data.error:'GUDANG_SESSION_UNAVAILABLE');return data;
}
export async function openGudang(user,access,{fetcher=fetch,credentials=null,isCurrent=()=>true}={}){
 if(!user||access?.gudangSso!==true||!isCurrent())throw Error('GUDANG_SSO_NOT_ENABLED');
 const portalToken=await user.getIdToken(true);
 if(!isCurrent())throw Error('GUDANG_SESSION_CHANGED');
 const record=credentials?{portalToken,email:credentials.email,password:credentials.password,confirmed:true}:{portalToken};
 const data=await gudangRpc(credentials?'authPortalLink':'authPortalLogin',record,fetcher);
 if(!isCurrent()){await closeLinkedGudang({fetcher});throw Error('GUDANG_SESSION_CHANGED');}
 if(!data.user?.id||!['ADMIN','GUDANG'].includes(data.user.role)||data.user.active!==true){await closeLinkedGudang({fetcher});throw Error('GUDANG_SESSION_UNAVAILABLE');}
 return true;
}
export async function closeLinkedGudang({fetcher=fetch}={}){
 // Server only closes Gudang cookies issued from the linked SSO flow.
 try{return (await gudangRpc('authPortalLogout',null,fetcher,8000)).signedOut===true;}catch{return false;}
}

// Only explicit internal Payment accounts can pair. Applicants use ordinary Invoice login.
async function paymentRpc(action,body,fetcher=fetch,timeout=85000){
 const response=await fetcher('/invoice/api/auth/bci-'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{}),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(timeout)});
 const data=await safeJson(response);if(!response.ok||!data)throw Error(typeof data?.error==='string'&&/^[A-Z_]{1,60}$/.test(data.error)?data.error:'PAYMENT_SESSION_UNAVAILABLE');return data;
}
export async function openPayment(user,access,{fetcher=fetch,credentials=null,isCurrent=()=>true}={}){
 if(!user||access?.paymentSso!==true||!isCurrent())throw Error('PAYMENT_SSO_NOT_ENABLED');
 const portalToken=await user.getIdToken(true);if(!isCurrent())throw Error('PAYMENT_SESSION_CHANGED');
 const input=credentials?{portalToken,email:credentials.email,password:credentials.password,confirmed:true}:{portalToken};
 const data=await paymentRpc(credentials?'link':'login',input,fetcher);
 if(!isCurrent()){await closeLinkedPayment({fetcher});throw Error('PAYMENT_SESSION_CHANGED');}
 if(!data.user?.id||!['ADMIN','FINANCE'].includes(data.user.role)||data.user.active!==true){await closeLinkedPayment({fetcher});throw Error('PAYMENT_SESSION_UNAVAILABLE');}
 return true;
}
export async function closeLinkedPayment({fetcher=fetch}={}){
 try{return (await paymentRpc('logout',null,fetcher,8000)).signedOut===true;}catch{return false;}
}

// Administrasi uses its original HttpOnly scoped cookie; the native token is never
// returned to JS. Pairing requires explicit existing Administrasi credentials once.
async function administrasiRpc(action,record,fetcher=fetch,timeout=85000){
 const response=await fetcher('/administrasi/api/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...(record?{record}:{})}),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(timeout)});
 const data=await safeJson(response);if(!response.ok||!data)throw Error(typeof data?.error==='string'&&/^[A-Z_]{1,60}$/.test(data.error)?data.error:'ADMINISTRASI_SESSION_UNAVAILABLE');return data;
}
export async function openAdministrasi(user,access,{fetcher=fetch,credentials=null,isCurrent=()=>true}={}){
 if(!user||access?.administrasiSso!==true||!isCurrent())throw Error('ADMINISTRASI_SSO_NOT_ENABLED');
 const portalToken=await user.getIdToken(true);
 if(!isCurrent())throw Error('ADMINISTRASI_SESSION_CHANGED');
 const record=credentials?{portalToken,email:credentials.email,password:credentials.password,confirmed:true}:{portalToken};
 const data=await administrasiRpc(credentials?'authPortalLink':'authPortalLogin',record,fetcher);
 if(!isCurrent()){await closeLinkedAdministrasi({fetcher});throw Error('ADMINISTRASI_SESSION_CHANGED');}
 if(!data.user?.id||!['ADMIN','STAF'].includes(data.user.role)||data.user.active!==true){await closeLinkedAdministrasi({fetcher});throw Error('ADMINISTRASI_SESSION_UNAVAILABLE');}
 return true;
}
export async function closeLinkedAdministrasi({fetcher=fetch}={}){
 // Server only closes Administrasi cookies issued from the linked SSO flow.
 try{return (await administrasiRpc('authPortalLogout',null,fetcher,8000)).signedOut===true;}catch{return false;}
}
