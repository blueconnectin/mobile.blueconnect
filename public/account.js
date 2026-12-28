import {auth,observe,login,reset,exit} from './central-auth.js';
import {centralAccess,openProject,closeLinkedProject} from './central-session.js?v=2';
const $=id=>document.getElementById(id);
let gen=0,access=null,busy=false;
function msg(value,kind=''){const el=$('login-message');el.textContent=value;el.className=kind;}
function loginBusy(value){$('submit').disabled=value;$('reset-password').disabled=value;}
async function verify(user){
 const current=++gen;access=null;for(const id of ['management-link','admin-link','project-link','project-fallback'])$(id).hidden=true;
 $('project-feedback').textContent='';$('account').hidden=!user;$('login').hidden=!!user;$('logout').hidden=!user;
 $('identity').textContent=user?.email||'';if(!user)return;
 $('access-status').textContent='Memeriksa akses…';
 const result=await centralAccess(user);
 if(current!==gen||auth.currentUser!==user)return;
 access=result;$('management-link').hidden=!result.management;$('admin-link').hidden=!result.admin;$('project-link').hidden=!result.project;
 $('project-note').textContent=result.projectSso?'Terhubung dengan akun BCI':'Login Project masih terpisah';
 $('access-status').textContent=result.member||result.management?'Akun terverifikasi.':result.unavailable?'Akses belum dapat diperiksa. Coba kembali.':'Akun belum memiliki akses internal. Hubungi administrator.';
}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();loginBusy(true);msg('Memeriksa akun…');try{await login($('email').value.trim(),$('password').value);$('password').value='';$('password').type='password';$('toggle-password').textContent='Lihat';$('toggle-password').setAttribute('aria-pressed','false');msg('');}catch{msg('Tidak dapat masuk. Periksa email, password dan koneksi.','error');}finally{loginBusy(false);}});
$('toggle-password').addEventListener('click',()=>{const show=$('password').type==='password';$('password').type=show?'text':'password';$('toggle-password').textContent=show?'Sembunyikan':'Lihat';$('toggle-password').setAttribute('aria-pressed',String(show));$('toggle-password').setAttribute('aria-label',show?'Sembunyikan password':'Tampilkan password');});
$('reset-password').addEventListener('click',async()=>{const email=$('email');if(!email.reportValidity())return;loginBusy(true);try{await reset(email.value.trim());msg('Jika email terdaftar, tautan reset dikirim. Periksa kotak masuk dan spam.','success');}catch{msg('Permintaan belum berhasil. Coba lagi nanti.','error');}finally{loginBusy(false);}});
$('retry-access').addEventListener('click',()=>verify(auth.currentUser));
$('project-link').addEventListener('click',async e=>{
 if(access?.projectSso!==true)return;e.preventDefault();if(busy)return;const user=auth.currentUser,stamp=gen;busy=true;
 $('project-feedback').textContent='Menghubungkan akun ke Project…';$('project-fallback').hidden=true;
 try{await openProject(user,access,{isCurrent:()=>gen===stamp&&auth.currentUser===user});if(gen===stamp&&auth.currentUser===user)location.assign('/project/');}
 catch{if(gen===stamp){$('project-feedback').textContent='Login terpusat Project belum berhasil.';$('project-fallback').hidden=false;}}
 finally{busy=false;}
});
$('logout').addEventListener('click',async()=>{if(busy)return;busy=true;$('logout').disabled=true;try{gen++;try{await closeLinkedProject(auth.currentUser);}catch{}await exit();}catch{ $('access-status').textContent='Tidak dapat keluar. Coba lagi.';}finally{busy=false;$('logout').disabled=false;}});
observe(verify);
