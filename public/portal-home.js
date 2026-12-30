import {auth,observe} from './central-auth.js';
import {centralAccess,openProject,openFinance,openHR,openGudang} from './central-session.js?v=5';
const account=document.getElementById('central-account'),project=document.querySelector('a[href="/project/"]'),finance=document.querySelector('a[href="/finance/"]'),hr=document.querySelector('a[href="/hr/"]'),gudang=document.querySelector('a[href="/gudang/"]');
let gen=0,access=null,busy=false,pending=null;
const feedback=document.createElement('p');feedback.className='portal-project-feedback';feedback.setAttribute('role','status');feedback.hidden=true;project.closest('nav').before(feedback);
function showConnecting(link,label){link.setAttribute('aria-busy','true');feedback.hidden=false;feedback.dataset.state='loading';feedback.textContent='Menghubungkan akun ke '+label+'…';}
function endConnecting(link){link.removeAttribute('aria-busy');if(feedback.querySelector('a'))feedback.dataset.state='error';}
observe(user=>{const stamp=++gen;access=null;pending=null;feedback.hidden=true;for(const link of [project,finance,hr,gudang])link.removeAttribute('aria-busy');account.firstChild.textContent='Masuk akun BCI ';
 if(!user)return;account.firstChild.textContent='Akun BCI ';
 pending=centralAccess(user).then(result=>{if(gen===stamp&&auth.currentUser===user)access=result;return result;});
});
project.addEventListener('click',async e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!auth.currentUser||(!pending&&access?.projectSso!==true))return;
 if(access&&access.projectSso!==true)return;
 e.preventDefault();if(busy)return;busy=true;const user=auth.currentUser,stamp=gen;
 showConnecting(project,'Project');
 try{
  const result=access||await pending;
  if(gen!==stamp||auth.currentUser!==user)return;
  if(result?.projectSso!==true){location.assign('/project/');return;}
  await openProject(user,result,{isCurrent:()=>gen===stamp&&auth.currentUser===user});
  if(gen===stamp&&auth.currentUser===user)location.assign('/project/');
 }
 catch{if(gen===stamp){const link=document.createElement('a');link.href='/project/';link.textContent='Gunakan login Project biasa';feedback.replaceChildren('Login terpusat belum berhasil. ',link);}}
 finally{busy=false;endConnecting(project);}
});
finance.addEventListener('click',async e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!auth.currentUser||(!pending&&access?.financeSso!==true))return;
 if(access&&access.financeSso!==true)return;
 e.preventDefault();if(busy)return;busy=true;const user=auth.currentUser,stamp=gen;
 showConnecting(finance,'Finance');
 try{
  const result=access||await pending;if(gen!==stamp||auth.currentUser!==user)return;
  if(result?.financeSso!==true){location.assign('/finance/');return;}
  await openFinance(user,result,{isCurrent:()=>gen===stamp&&auth.currentUser===user});if(gen===stamp&&auth.currentUser===user)location.assign('/finance/');
 }catch(e){if(gen===stamp){if(e.message==='PORTAL_LINK_REQUIRED'){location.assign('/account.html#finance');return;}const link=document.createElement('a');link.href='/finance/';link.textContent='Gunakan login Finance biasa';feedback.replaceChildren('Login terpusat belum berhasil. ',link);}}
 finally{busy=false;endConnecting(finance);}
});

hr.addEventListener('click',async e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!auth.currentUser||(!pending&&access?.hrSso!==true))return;
 if(access&&access.hrSso!==true)return;
 e.preventDefault();if(busy)return;busy=true;const user=auth.currentUser,stamp=gen;
 showConnecting(hr,'HR');
 try{
  const result=access||await pending;if(gen!==stamp||auth.currentUser!==user)return;
  if(result?.hrSso!==true){location.assign('/hr/');return;}
  await openHR(user,result,{isCurrent:()=>gen===stamp&&auth.currentUser===user});if(gen===stamp&&auth.currentUser===user)location.assign('/hr/');
 }catch(e){if(gen===stamp){if(e.message==='PORTAL_LINK_REQUIRED'){location.assign('/account.html#hr');return;}const link=document.createElement('a');link.href='/hr/';link.textContent='Gunakan login HR biasa';feedback.replaceChildren('Login terpusat belum berhasil. ',link);}}
 finally{busy=false;endConnecting(hr);}
});

gudang.addEventListener('click',async e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!auth.currentUser||(!pending&&access?.gudangSso!==true))return;
 if(access&&access.gudangSso!==true)return;
 e.preventDefault();if(busy)return;busy=true;const user=auth.currentUser,stamp=gen;
 showConnecting(gudang,'Gudang');
 try{
  const result=access||await pending;if(gen!==stamp||auth.currentUser!==user)return;
  if(result?.gudangSso!==true){location.assign('/gudang/');return;}
  await openGudang(user,result,{isCurrent:()=>gen===stamp&&auth.currentUser===user});if(gen===stamp&&auth.currentUser===user)location.assign('/gudang/');
 }catch(e){if(gen===stamp){if(e.message==='PORTAL_LINK_REQUIRED'){location.assign('/account.html#gudang');return;}const link=document.createElement('a');link.href='/gudang/';link.textContent='Gunakan login Gudang biasa';feedback.replaceChildren('Login terpusat belum berhasil. ',link);}}
 finally{busy=false;endConnecting(gudang);}
});
