// Central Firebase identity doesn't grant native roles. Every exchange is verified
// by the application's own backend. Never send a token in a URL or store a Firebase token.
export const PROJECT_TOKEN='MOBILE_PROJECT_SESSION_TOKEN';
const PROJECT_LINK_MARK='BCI_CENTRAL_PROJECT_LINK_V1';
const roleSet=new Set(['ADMIN','UPLOADER','OPERATOR','SUPERVISOR','PLANNING','PROJEK']);
const safeJson=async response=>{try{return await response.json();}catch{return null;}};
export async function centralAccess(user,fetcher=fetch){
 const token=await user.getIdToken(),headers={Authorization:'Bearer '+token};
 async function check(path){
  try{const r=await fetcher(path,{headers,cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});
   return {status:r.status,data:r.ok?await safeJson(r):null};}catch{return {status:503,data:null};}
 }
 const [portal,management]=await Promise.all([check('/api/me'),check('/api/management/access')]);
 const member=portal.status===200&&portal.data?.user?.uid===user.uid,reader=management.status===200&&management.data?.allowed===true;
 return {member,management:reader,admin:member&&portal.data?.admin===true,
   project:member&&portal.data?.apps?.project===true,
   projectSso:member&&portal.data?.apps?.project===true&&portal.data?.sso?.project===true,
   unavailable:![200,401,403].includes(portal.status)||![200,401,403].includes(management.status)};
}
const fingerprint=async token=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(x=>x.toString(16).padStart(2,'0')).join('');
async function rpc(method,args,sessionToken,fetcher,timeout=95000){
 const r=await fetcher('/project/api/rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({protocol:1,method,args,sessionToken}),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(timeout)});
 const d=await safeJson(r);if(!r.ok||d?.ok!==true)throw Error('PROJECT_SESSION_UNAVAILABLE');return d.result;
}
export async function openProject(user,access,{fetcher=fetch,storage=localStorage,isCurrent=()=>true}={}){
 if(!user||access?.projectSso!==true||!isCurrent())throw Error('PROJECT_SSO_NOT_ENABLED');
 // Recheck before exchanging even if the page had an older access result.
 const latest=await centralAccess(user,fetcher);
 if(!latest.projectSso||!isCurrent())throw Error('PROJECT_SSO_NOT_ENABLED');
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
