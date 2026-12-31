import {auth,observe} from './central-auth.js';
import {centralAccess,openProject,openFinance,openHR,openGudang} from './central-session.js?v=5';
const account=document.getElementById('central-account');
const legacy=[
 {key:'project',label:'Project',open:openProject},
 {key:'finance',label:'Finance',open:openFinance},
 {key:'hr',label:'HR',open:openHR},
 {key:'gudang',label:'Gudang',open:openGudang}
].map(item=>({...item,link:document.querySelector('a[href="/'+item.key+'/"]')}));
let gen=0,access=null,busy=false,pending=null;
const feedback=document.createElement('p');
feedback.className='portal-project-feedback';feedback.setAttribute('role','status');feedback.hidden=true;
legacy[0].link.closest('nav').before(feedback);
function showConnecting(link,label){link.setAttribute('aria-busy','true');feedback.hidden=false;feedback.dataset.state='loading';feedback.textContent='Menghubungkan akun ke '+label+'…';}
function endConnecting(link){link.removeAttribute('aria-busy');if(feedback.querySelector('a'))feedback.dataset.state='error';}
observe(user=>{
 gen++;access=null;pending=null;feedback.hidden=true;
 for(const {link} of legacy)link.removeAttribute('aria-busy');
 account.firstChild.textContent=user?'Buka ruang kerja ':'Masuk Akun BCI ';
 // Main entry goes to account.html, which makes the authoritative access request.
 // Only check access here when the user chooses a transitional app card.
});
for(const item of legacy){
 const {key,label,link,open}=item,flag=key+'Sso';
 link.addEventListener('click',async e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!auth.currentUser||(access&&access[flag]!==true))return;
  e.preventDefault();if(busy)return;busy=true;
  const user=auth.currentUser,stamp=gen,isCurrent=()=>gen===stamp&&auth.currentUser===user;
  showConnecting(link,label);
  try {
   if(!access&&!pending)pending=centralAccess(user).then(result=>{if(isCurrent())access=result;return result;});
   const result=access||await pending;
   if(!isCurrent())return;
   if(result?.[flag]!==true){location.assign(link.getAttribute('href'));return;}
   await open(user,result,{isCurrent});
   if(isCurrent())location.assign(link.getAttribute('href'));
  } catch(error){
   if(isCurrent()){
    if(key!=='project'&&error.message==='PORTAL_LINK_REQUIRED'){location.assign('/account.html#'+key);return;}
    const fallback=document.createElement('a');fallback.href=link.getAttribute('href');fallback.textContent='Gunakan login '+label+' biasa';
    feedback.replaceChildren('Login terpusat belum berhasil. ',fallback);
   }
  } finally {busy=false;endConnecting(link);}
 });
}
