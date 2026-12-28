import {auth,observe} from './central-auth.js';
import {centralAccess,openProject} from './central-session.js';
const account=document.getElementById('central-account'),project=document.querySelector('a[href="/project/"]');
let gen=0,access=null,busy=false;
const feedback=document.createElement('p');feedback.className='portal-project-feedback';feedback.setAttribute('role','status');feedback.hidden=true;project.closest('.app-section').append(feedback);
observe(async user=>{const stamp=++gen;access=null;feedback.hidden=true;account.firstChild.textContent='Masuk akun BCI ';
 if(!user)return;account.firstChild.textContent='Akun BCI ';
 const result=await centralAccess(user);
 if(gen===stamp&&auth.currentUser===user)access=result;
});
project.addEventListener('click',async e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||access?.projectSso!==true)return;
 e.preventDefault();if(busy)return;busy=true;const user=auth.currentUser,stamp=gen;
 feedback.hidden=false;feedback.textContent='Menghubungkan akun ke Project…';
 try{await openProject(user,access,{isCurrent:()=>gen===stamp&&auth.currentUser===user});if(gen===stamp&&auth.currentUser===user)location.assign('/project/');}
 catch{if(gen===stamp){const link=document.createElement('a');link.href='/project/';link.textContent='Gunakan login Project biasa';feedback.replaceChildren('Login terpusat belum berhasil. ',link);}}
 finally{busy=false;}
});
