import {auth,observe,login,reset,exit} from './central-auth.js';
import {centralAccess,openProject,closeLinkedProject,openFinance,closeLinkedFinance,openHR,closeLinkedHR,openGudang,closeLinkedGudang,openPayment,closeLinkedPayment,openAdministrasi,closeLinkedAdministrasi} from './central-session.js?v=8';
const $=id=>document.getElementById(id);
let gen=0,access=null,busy=false;
const shortcutCards=Object.freeze({'operasional-0':'followup','starlite-0':'topology','starlite-1':'partner','starlite-2':'saleskit','starlite-3':'starliteBilling'});
function setShortcuts(value={}){
 for(const [id,key] of Object.entries(shortcutCards))$(id).hidden=value[key]!==true;
 for(const id of ['operasional','starlite'])$(id).hidden=!$(id).querySelector('.account-links a:not([hidden])');
}
function workCards(){
 const visible=!!$('work-cards').querySelector('a:not([hidden])');
 $('work-cards').hidden=!visible;$('workspace-title').hidden=!visible;
 return visible;
}
function msg(value,kind=''){const el=$('login-message');el.textContent=value;el.className=kind;}
function loginBusy(value){$('submit').disabled=value;$('reset-password').disabled=value;$('login-form').setAttribute('aria-busy',String(value));}
async function verify(user){
 const current=++gen;access=null;setShortcuts();$('work-cards').hidden=true;$('workspace-title').hidden=true;for(const id of ['management-link','admin-link','project-link','project-fallback','finance-link','finance-pair','finance-fallback','hr-link','hr-pair','hr-fallback','gudang-link','gudang-pair','gudang-fallback','payment-link','payment-pair','payment-fallback','administrasi-link','administrasi-pair','administrasi-fallback'])$(id).hidden=true;
 $('project-feedback').textContent='';$('finance-feedback').textContent='';$('finance-pair-status').textContent='';$('finance-pair-form').reset();$('hr-feedback').textContent='';$('hr-pair-status').textContent='';$('hr-pair-form').reset();$('gudang-feedback').textContent='';$('gudang-pair-status').textContent='';$('gudang-pair-form').reset();$('administrasi-pair-form').reset();$('administrasi-feedback').textContent='';$('administrasi-pair-status').textContent='';$('payment-pair-form').reset();$('payment-feedback').textContent='';$('payment-pair-status').textContent='';$('account').hidden=!user;$('login').hidden=!!user;$('logout').hidden=!user;const sessionLoading=$('session-loading');if(sessionLoading)sessionLoading.hidden=true;
 $('identity').textContent=user?.email||'';if(!user){$('account').removeAttribute('aria-busy');$('retry-access').disabled=false;return;}
 $('access-status').textContent='Memeriksa akses…';$('account').setAttribute('aria-busy','true');$('retry-access').disabled=true;
 const result=await centralAccess(user);
 if(current!==gen||auth.currentUser!==user)return;
 $('account').removeAttribute('aria-busy');$('retry-access').disabled=false;access=result;$('management-link').hidden=!result.management;$('admin-link').hidden=!result.admin;$('project-link').hidden=!result.project;
 $('finance-link').hidden=!result.financeSso;if(result.financeSso&&location.hash==='#finance')showPair();
 $('hr-link').hidden=!result.hrSso;if(result.hrSso&&location.hash==='#hr')showHRPair();
 $('gudang-link').hidden=!result.gudangSso;if(result.gudangSso&&location.hash==='#gudang')showGudangPair();
 $('payment-link').hidden=!(result.paymentSso||result.shortcuts?.invoiceApplicant);
 $('invoice-note').textContent=result.paymentSso?'Kelola tagihan & pembayaran':'Pengajuan tagihan';
 if(result.paymentSso&&location.hash==='#payment')showPaymentPair();
 $('administrasi-link').hidden=!(result.administrasiSso||result.shortcuts?.administrasiPublic);
 $('administrasi-note').textContent=result.administrasiSso?'Administrasi internal':'Layanan & pengajuan';
 if(result.administrasiSso&&location.hash==='#administrasi')showAdministrasiPair();
 $('project-note').textContent=result.projectSso?'Dokumentasi proyek':'Login Project masih terpisah';
 setShortcuts(result.shortcuts);const hasWork=workCards();
 $('access-status').textContent=result.unavailable?'Akses belum dapat diperiksa. Coba kembali.':(hasWork||!$('operasional').hidden||!$('starlite').hidden)?'':'Belum ada aplikasi yang diizinkan. Hubungi administrator.';
}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();loginBusy(true);msg('Memeriksa akun…');try{await login($('email').value.trim(),$('password').value);$('password').value='';$('password').type='password';$('toggle-password').textContent='Lihat';$('toggle-password').setAttribute('aria-pressed','false');msg('');}catch{msg('Tidak dapat masuk. Periksa email, password dan koneksi.','error');}finally{loginBusy(false);}});
$('toggle-password').addEventListener('click',()=>{const show=$('password').type==='password';$('password').type=show?'text':'password';$('toggle-password').textContent=show?'Sembunyikan':'Lihat';$('toggle-password').setAttribute('aria-pressed',String(show));$('toggle-password').setAttribute('aria-label',show?'Sembunyikan password':'Tampilkan password');});
$('reset-password').addEventListener('click',async()=>{const email=$('email');if(!email.reportValidity())return;loginBusy(true);try{await reset(email.value.trim());msg('Jika email terdaftar, tautan reset dikirim. Periksa kotak masuk dan spam.','success');}catch{msg('Permintaan belum berhasil. Coba lagi nanti.','error');}finally{loginBusy(false);}});
$('retry-access').addEventListener('click',()=>verify(auth.currentUser));
$('project-link').addEventListener('click',async e=>{
 if(access?.project!==true){e.preventDefault();return;}if(access?.projectSso!==true)return;e.preventDefault();if(busy)return;const user=auth.currentUser,stamp=gen;busy=true;
 $('project-feedback').textContent='Menghubungkan akun ke Project…';$('project-fallback').hidden=true;
 try{await openProject(user,access,{isCurrent:()=>gen===stamp&&auth.currentUser===user});if(gen===stamp&&auth.currentUser===user)location.assign('/project/');}
 catch{if(gen===stamp){$('project-feedback').textContent='Login terpusat Project belum berhasil.';$('project-fallback').hidden=false;}}
 finally{busy=false;}
});
function showPair(){$('administrasi-pair-form').reset();$('administrasi-pair').hidden=true;$('payment-pair-form').reset();$('payment-pair').hidden=true;$('gudang-pair-form').reset();$('gudang-pair').hidden=true;$('hr-pair-form').reset();$('hr-pair').hidden=true;$('finance-pair').hidden=false;$('finance-fallback').hidden=false;$('finance-pair-status').textContent='';$('finance-email').focus();}
const financeMessage=code=>({PORTAL_LINK_CONFLICT:'Akun sudah terhubung ke akun BCI atau Finance lain. Hubungi administrator Finance untuk memutus koneksi lama.',PORTAL_ACCESS_DENIED:'Akses tidak disetujui. Akun Admin Finance harus ditautkan oleh admin BCI yang aktif.',INVALID_CREDENTIALS:'Email atau password Finance tidak sesuai.',TOO_MANY_ATTEMPTS:'Terlalu banyak percobaan. Coba lagi nanti.',PORTAL_UNAVAILABLE:'Koneksi akun BCI belum tersedia. Login Finance biasa tetap dapat digunakan.'})[code]||'Koneksi Finance belum berhasil. Coba kembali atau gunakan login biasa.';
async function launchFinance(credentials=null){
 if(busy||access?.financeSso!==true)return;const user=auth.currentUser,stamp=gen;busy=true;$('finance-pair-submit').disabled=true;
 $('finance-feedback').textContent=credentials?'Memeriksa akun Finance…':'Menghubungkan akun ke Finance…';$('finance-pair-status').textContent='';
 try{await openFinance(user,access,{credentials,isCurrent:()=>gen===stamp&&auth.currentUser===user});if(gen===stamp&&auth.currentUser===user){$('finance-pair-form').reset();location.assign('/finance/');}}
 catch(e){if(gen===stamp){$('finance-feedback').textContent='';$('finance-fallback').hidden=false;if(e.message==='PORTAL_LINK_REQUIRED'){showPair();}else if(credentials){$('finance-pair-status').textContent=financeMessage(e.message);}else{$('finance-feedback').textContent=financeMessage(e.message);}}}
 finally{$('finance-password').value='';$('finance-pair-submit').disabled=false;busy=false;}
}
$('finance-link').addEventListener('click',e=>{if(access?.financeSso!==true){e.preventDefault();return;}e.preventDefault();launchFinance();});
$('finance-pair-form').addEventListener('submit',e=>{e.preventDefault();launchFinance({email:$('finance-email').value.trim(),password:$('finance-password').value});});
$('finance-pair-cancel').addEventListener('click',()=>{if(busy)return;$('finance-pair-form').reset();$('finance-pair').hidden=true;location.hash='';});
function showHRPair(){$('administrasi-pair-form').reset();$('administrasi-pair').hidden=true;$('payment-pair-form').reset();$('payment-pair').hidden=true;$('gudang-pair-form').reset();$('gudang-pair').hidden=true;$('finance-pair-form').reset();$('finance-pair').hidden=true;$('hr-pair').hidden=false;$('hr-fallback').hidden=false;$('hr-pair-status').textContent='';$('hr-email').focus();}
const hrMessage=code=>({PORTAL_LINK_CONFLICT:'Akun sudah terhubung ke akun BCI atau HR lain. Hubungi administrator HR untuk memutus koneksi lama.',PORTAL_ACCESS_DENIED:'Akses tidak disetujui. Akun Admin HR harus ditautkan oleh admin BCI yang aktif.',INVALID_CREDENTIALS:'Email atau password HR tidak sesuai.',TOO_MANY_ATTEMPTS:'Terlalu banyak percobaan. Coba lagi nanti.',PORTAL_UNAVAILABLE:'Koneksi akun BCI belum tersedia. Login HR biasa tetap dapat digunakan.'})[code]||'Koneksi HR belum berhasil. Coba kembali atau gunakan login biasa.';
async function launchHR(credentials=null){
 if(busy||access?.hrSso!==true)return;const user=auth.currentUser,stamp=gen;busy=true;$('hr-pair-submit').disabled=true;
 $('hr-feedback').textContent=credentials?'Memeriksa akun HR…':'Menghubungkan akun ke HR…';$('hr-pair-status').textContent='';
 try{await openHR(user,access,{credentials,isCurrent:()=>gen===stamp&&auth.currentUser===user});if(gen===stamp&&auth.currentUser===user){$('hr-pair-form').reset();location.assign('/hr/');}}
 catch(e){if(gen===stamp){$('hr-feedback').textContent='';$('hr-fallback').hidden=false;if(e.message==='PORTAL_LINK_REQUIRED'){showHRPair();}else if(credentials){$('hr-pair-status').textContent=hrMessage(e.message);}else{$('hr-feedback').textContent=hrMessage(e.message);}}}
 finally{$('hr-password').value='';$('hr-pair-submit').disabled=false;busy=false;}
}
$('hr-link').addEventListener('click',e=>{if(access?.hrSso!==true){e.preventDefault();return;}e.preventDefault();launchHR();});
$('hr-pair-form').addEventListener('submit',e=>{e.preventDefault();launchHR({email:$('hr-email').value.trim(),password:$('hr-password').value});});
$('hr-pair-cancel').addEventListener('click',()=>{if(busy)return;$('hr-pair-form').reset();$('hr-pair').hidden=true;location.hash='';});
function showGudangPair(){$('administrasi-pair-form').reset();$('administrasi-pair').hidden=true;$('payment-pair-form').reset();$('payment-pair').hidden=true;$('hr-pair-form').reset();$('hr-pair').hidden=true;$('finance-pair-form').reset();$('finance-pair').hidden=true;$('gudang-pair').hidden=false;$('gudang-fallback').hidden=false;$('gudang-pair-status').textContent='';$('gudang-email').focus();}
const gudangMessage=code=>({PORTAL_LINK_CONFLICT:'Akun sudah terhubung ke akun BCI atau Gudang lain. Hubungi administrator Gudang untuk memutus koneksi lama.',PORTAL_ACCESS_DENIED:'Akses tidak disetujui. Akun Admin Gudang harus ditautkan oleh admin BCI yang aktif.',INVALID_CREDENTIALS:'Email atau password Gudang tidak sesuai.',TOO_MANY_ATTEMPTS:'Terlalu banyak percobaan. Coba lagi nanti.',PORTAL_UNAVAILABLE:'Koneksi akun BCI belum tersedia. Login Gudang biasa tetap dapat digunakan.'})[code]||'Koneksi Gudang belum berhasil. Coba kembali atau gunakan login biasa.';
async function launchGudang(credentials=null){
 if(busy||access?.gudangSso!==true)return;const user=auth.currentUser,stamp=gen;busy=true;$('gudang-pair-submit').disabled=true;
 $('gudang-feedback').textContent=credentials?'Memeriksa akun Gudang…':'Menghubungkan akun ke Gudang…';$('gudang-pair-status').textContent='';
 try{await openGudang(user,access,{credentials,isCurrent:()=>gen===stamp&&auth.currentUser===user});if(gen===stamp&&auth.currentUser===user){$('gudang-pair-form').reset();location.assign('/gudang/');}}
 catch(e){if(gen===stamp){$('gudang-feedback').textContent='';$('gudang-fallback').hidden=false;if(e.message==='PORTAL_LINK_REQUIRED'){showGudangPair();}else if(credentials){$('gudang-pair-status').textContent=gudangMessage(e.message);}else{$('gudang-feedback').textContent=gudangMessage(e.message);}}}
 finally{$('gudang-password').value='';$('gudang-pair-submit').disabled=false;busy=false;}
}
$('gudang-link').addEventListener('click',e=>{if(access?.gudangSso!==true){e.preventDefault();return;}e.preventDefault();launchGudang();});
$('gudang-pair-form').addEventListener('submit',e=>{e.preventDefault();launchGudang({email:$('gudang-email').value.trim(),password:$('gudang-password').value});});
$('gudang-pair-cancel').addEventListener('click',()=>{if(busy)return;$('gudang-pair-form').reset();$('gudang-pair').hidden=true;location.hash='';});
function showPaymentPair(){$('administrasi-pair-form').reset();$('administrasi-pair').hidden=true;$('gudang-pair-form').reset();$('gudang-pair').hidden=true;$('hr-pair-form').reset();$('hr-pair').hidden=true;$('finance-pair-form').reset();$('finance-pair').hidden=true;$('payment-pair').hidden=false;$('payment-fallback').hidden=false;$('payment-pair-status').textContent='';$('payment-email').focus();}
const paymentMessage=code=>({PORTAL_LINK_CONFLICT:'Akun sudah terhubung ke akun BCI atau Payment lain. Hubungi administrator Payment untuk memutus koneksi lama.',PORTAL_ACCESS_DENIED:'Akses tidak disetujui. Akun Admin Payment harus ditautkan oleh admin BCI yang aktif.',INVALID_CREDENTIALS:'Email atau password Payment tidak sesuai.',TOO_MANY_ATTEMPTS:'Terlalu banyak percobaan. Coba lagi nanti.',PORTAL_UNAVAILABLE:'Koneksi akun BCI belum tersedia. Login Payment biasa tetap dapat digunakan.'})[code]||'Koneksi Payment belum berhasil. Coba kembali atau gunakan login biasa.';
async function launchPayment(credentials=null){
 if(busy||access?.paymentSso!==true)return;const user=auth.currentUser,stamp=gen;busy=true;$('payment-pair-submit').disabled=true;
 $('payment-feedback').textContent=credentials?'Memeriksa akun Payment…':'Menghubungkan akun ke Payment…';$('payment-pair-status').textContent='';
 try{await openPayment(user,access,{credentials,isCurrent:()=>gen===stamp&&auth.currentUser===user});if(gen===stamp&&auth.currentUser===user){$('payment-pair-form').reset();location.assign('/invoice/');}}
 catch(e){if(gen===stamp){$('payment-feedback').textContent='';$('payment-fallback').hidden=false;if(e.message==='PORTAL_LINK_REQUIRED'){showPaymentPair();}else if(credentials){$('payment-pair-status').textContent=paymentMessage(e.message);}else{$('payment-feedback').textContent=paymentMessage(e.message);}}}
 finally{$('payment-password').value='';$('payment-pair-submit').disabled=false;busy=false;}
}
$('payment-link').addEventListener('click',e=>{if(access?.paymentSso!==true){if(access?.shortcuts?.invoiceApplicant!==true)e.preventDefault();return;}e.preventDefault();launchPayment();});
$('payment-pair-form').addEventListener('submit',e=>{e.preventDefault();launchPayment({email:$('payment-email').value.trim(),password:$('payment-password').value});});
$('payment-pair-cancel').addEventListener('click',()=>{if(busy)return;$('payment-pair-form').reset();$('payment-pair').hidden=true;location.hash='';});
function showAdministrasiPair(){$('gudang-pair-form').reset();$('gudang-pair').hidden=true;$('payment-pair-form').reset();$('payment-pair').hidden=true;$('hr-pair-form').reset();$('hr-pair').hidden=true;$('finance-pair-form').reset();$('finance-pair').hidden=true;$('administrasi-pair').hidden=false;$('administrasi-fallback').hidden=false;$('administrasi-pair-status').textContent='';$('administrasi-email').focus();}
const administrasiMessage=code=>({PORTAL_LINK_CONFLICT:'Akun sudah terhubung ke akun BCI atau Administrasi lain. Hubungi administrator Administrasi untuk memutus koneksi lama.',PORTAL_ACCESS_DENIED:'Akses tidak disetujui. Akun Admin Administrasi harus ditautkan oleh admin BCI yang aktif.',INVALID_CREDENTIALS:'Email atau password Administrasi tidak sesuai.',TOO_MANY_ATTEMPTS:'Terlalu banyak percobaan. Coba lagi nanti.',PORTAL_UNAVAILABLE:'Koneksi akun BCI belum tersedia. Login Administrasi biasa tetap dapat digunakan.'})[code]||'Koneksi Administrasi belum berhasil. Coba kembali atau gunakan login biasa.';
async function launchAdministrasi(credentials=null){
 if(busy||access?.administrasiSso!==true)return;const user=auth.currentUser,stamp=gen;busy=true;$('administrasi-pair-submit').disabled=true;
 $('administrasi-feedback').textContent=credentials?'Memeriksa akun Administrasi…':'Menghubungkan akun ke Administrasi…';$('administrasi-pair-status').textContent='';
 try{await openAdministrasi(user,access,{credentials,isCurrent:()=>gen===stamp&&auth.currentUser===user});if(gen===stamp&&auth.currentUser===user){$('administrasi-pair-form').reset();location.assign('/administrasi/');}}
 catch(e){if(gen===stamp){$('administrasi-feedback').textContent='';$('administrasi-fallback').hidden=false;if(e.message==='PORTAL_LINK_REQUIRED'){showAdministrasiPair();}else if(credentials){$('administrasi-pair-status').textContent=administrasiMessage(e.message);}else{$('administrasi-feedback').textContent=administrasiMessage(e.message);}}}
 finally{$('administrasi-password').value='';$('administrasi-pair-submit').disabled=false;busy=false;}
}
$('administrasi-link').addEventListener('click',e=>{if(access?.administrasiSso!==true){if(access?.shortcuts?.administrasiPublic!==true)e.preventDefault();return;}e.preventDefault();launchAdministrasi();});
$('administrasi-pair-form').addEventListener('submit',e=>{e.preventDefault();launchAdministrasi({email:$('administrasi-email').value.trim(),password:$('administrasi-password').value});});
$('administrasi-pair-cancel').addEventListener('click',()=>{if(busy)return;$('administrasi-pair-form').reset();$('administrasi-pair').hidden=true;location.hash='';});
$('logout').addEventListener('click',async()=>{if(busy)return;busy=true;$('logout').disabled=true;try{gen++;access=null;setShortcuts();$('account').hidden=true;$('session-loading').hidden=false;await Promise.allSettled([closeLinkedProject(auth.currentUser),closeLinkedFinance(),closeLinkedHR(),closeLinkedGudang(),closeLinkedPayment(),closeLinkedAdministrasi()]);await exit();}catch{ await verify(auth.currentUser);$('access-status').textContent='Tidak dapat keluar. Coba lagi.';}finally{busy=false;$('logout').disabled=false;}});
for(const [id,key] of Object.entries(shortcutCards))$(id).addEventListener('click',e=>{if(access?.shortcuts?.[key]!==true)e.preventDefault();});
for(const [id,key] of [['management-link','management'],['admin-link','admin']])$(id).addEventListener('click',e=>{if(access?.[key]!==true)e.preventDefault();});
// Immediately conceal all cards when exiting, including during native cleanup.
observe(verify);

window.addEventListener('pageshow',event=>{if(event.persisted)verify(auth.currentUser);});
window.addEventListener('pagehide',event=>{if(event.persisted){gen++;access=null;setShortcuts();$('work-cards').hidden=true;$('workspace-title').hidden=true;$('account').hidden=true;$('login').hidden=true;$('session-loading').hidden=false;}});
