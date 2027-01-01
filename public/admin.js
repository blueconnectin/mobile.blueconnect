import {SHORTCUTS,defaultShortcuts} from './shortcut-access.js';
import {PROFILE_ROLES} from './profile-provision.js';
import {APPLICATION_ROLES,inheritedPolicies} from './app-access.js';
import {initializeApp,deleteApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,setPersistence,inMemoryPersistence,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
const config={apiKey:'AIzaSyAGyE8As4XjSDUI6Z-as__kZ4D6y88k2ag',authDomain:'blue-connect-mobile.firebaseapp.com',projectId:'blue-connect-mobile',appId:'1:325049467863:web:06434f6240e35ad786c192'};
const auth=getAuth(initializeApp(config));
const $=id=>document.getElementById(id);
const message=text=>{$('message').textContent=text;const feedback=$('create-feedback');if($('create-dialog')?.open&&feedback){feedback.textContent=text;feedback.hidden=!text;}};
const errors={INVALID_SHORTCUT_POLICY:'Pilihan kartu layanan tidak valid.',SHORTCUT_POLICY_UNAVAILABLE:'Pengaturan kartu layanan belum tersedia.',INVALID_PROFILE_PROVISION:'Pilih peran yang tersedia dan NIP yang benar untuk profil HR.',PROFILE_PROVISION_UNAVAILABLE:'Pembuatan profil aplikasi belum diaktifkan.',PROFILE_IDENTITY_INVALID:'Nama atau email akun belum sesuai.',PROFILE_IDENTITY_CONFLICT:'Email digunakan oleh beberapa akun BCI.',INVALID_APP_POLICY:'Pilihan hak akses tidak valid.',ACCESS_POLICY_UNAVAILABLE:'Pusat hak akses belum siap.',TARGET_USER_INACTIVE:'Aktifkan akun pegawai sebelum menyimpan akses.',ADMIN_ROLE_REQUIRES_PORTAL_ADMIN:'Peran Admin hanya tersedia bagi administrator BCI yang terdaftar.',PASSWORD_ADMIN_NOT_CONFIGURED:'Pengaturan password akun existing memerlukan koneksi Firebase Admin pada server.',INVALID_PASSWORD:'Password harus 8–128 karakter.',PASSWORD_ADMIN_AUTH_FAILED:'Koneksi Firebase Admin belum berhasil. Periksa kredensial server.',PASSWORD_UPDATE_FAILED:'Firebase menolak perubahan password. Periksa izin akun layanan dan kebijakan password.',PASSWORD_UPDATE_UNCONFIRMED:'Hasil perubahan password belum terkonfirmasi. Coba login dengan password baru sebelum mengulang.',PROJECT_RESPONSE_NOT_JSON:'Backend Project mengirim halaman web, bukan respons API. Periksa deployment Apps Script dan akses web app.',PROJECT_GOOGLE_AUTH_REQUIRED:'Apps Script Project memerlukan otorisasi Google. Jalankan authorizePortalConnection_ sebagai pemilik deployment dan setujui izinnya.',PROJECT_ADMIN_AUTH_FAILED:'Backend Project belum berhasil memvalidasi akun admin melalui Mobile. Periksa izin koneksi Apps Script dan akses akun admin.',PROJECT_USER_NOT_FOUND:'ID akun Project tidak ditemukan. Periksa USER_ID pada sheet USERS.',PROJECT_ACCOUNT_ROLE_OR_STATUS_CHANGED:'Peran atau status akun Project tidak sesuai. Pastikan akun AKTIF dan perannya sama dengan usulan.',PROJECT_BACKEND_OUTDATED:'Deployment backend Project belum menyediakan fungsi verifikasi. Periksa deployment Apps Script terbaru.',PROJECT_UPSTREAM_REJECTED:'Server Project menolak permintaan. Periksa akses deployment Apps Script.',VERIFICATION_REQUIRED:'Klik Verifikasi lagi; hasil verifikasi berlaku 5 menit dan hanya untuk admin yang memeriksa.',PROJECT_ROLE_MISMATCH:'Peran akun Project berbeda dari usulan. Batalkan dan buat permintaan dengan peran akun yang benar.',PROJECT_ACCOUNT_CHANGED:'Identitas akun berubah setelah diperiksa. Verifikasi ulang.',PROJECT_VERIFICATION_FAILED:'Project belum dapat memverifikasi akun. Pastikan ID, peran, status aktif, dan deployment backend benar.',PROJECT_CONNECTION_FAILED:'Koneksi Project gagal. Coba Verifikasi kembali.',EXISTING_LINK_REASSIGNMENT_BLOCKED:'Pegawai sudah memiliki hubungan akun lain. Pemindahan hubungan perlu penanganan khusus.',PAYMENT_CONNECTOR_NOT_READY:'Konektor Payment belum diaktifkan.',ADMIN_REQUIRED:'Akun Anda tidak memiliki akses administrator.',DATABASE_NOT_CONFIGURED:'Penyimpanan pengaturan belum diaktifkan. Ikuti panduan aktivasi administrator.',ACCESS_DENIED:'Akses akun dinonaktifkan.',USER_ALREADY_EXISTS:'Pengguna sudah terdaftar.',REQUEST_ALREADY_PENDING:'Sudah ada pengaturan koneksi yang menunggu verifikasi.',ACCOUNT_ALREADY_LINKED:'Akun lama telah dihubungkan ke pengguna lain.',CONFLICT_REFRESH_REQUIRED:'Data berubah. Muat ulang sebelum menyimpan.',ADMIN_DEACTIVATION_REQUIRES_CONFIGURATION:'Akun administrator dilindungi. Ubah penetapan admin melalui konfigurasi pemilik.'};
let generation=0,busy=false,authCycle=0;
let policyUsers=[],policyReady=false,profileReady=false,shortcutReady=false;
async function api(path,body){
 if(!auth.currentUser)throw Error('Silakan login melalui portal.');
 const token=await auth.currentUser.getIdToken();
 const response=await fetch('/api/admin/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store'});
 let data;try{data=await response.json();}catch{
 const status=Number.isInteger(response.status)?response.status:0;
 const ray=response.headers?.get('cf-ray')||'';
 const reference=/^[a-f0-9]{16,32}(?:-[A-Z]{3})?$/i.test(ray)?' · Referensi '+ray:'';
 throw Error('Respons server tidak dapat dibaca [HTTP '+status+reference+']. Muat ulang halaman dan coba kembali. Jika tetap gagal, kirim tangkapan layar pesan ini.');
 }
 if(!data || typeof data!=='object' || Array.isArray(data))throw Error('Format respons API tidak sesuai [HTTP '+response.status+'].');
 if(!response.ok){const code=typeof data.error==='string' && /^[A-Z_]{1,80}$/.test(data.error)?data.error:'';throw Error((errors[code]||'Permintaan gagal. Periksa data dan coba lagi.')+(code?' ['+code+']':''));}return data;
}
function node(tag,text){const el=document.createElement(tag);el.textContent=text;return el;}
const appLabels={project:'Project',finance:'Finance',hr:'HR',gudang:'Gudang & Material',payment:'Invoice',administrasi:'Administrasi',management:'Dashboard Manajemen'};
const appIcons={project:'project-v1.webp',finance:'finance-v1.webp',hr:'hr-v2.webp',gudang:'gudang-v1.webp',payment:'invoice-v1.webp',administrasi:'administrasi-v2.webp',management:'management-v1.svg'};
const roleLabels={PEMOHON:'Pemohon',PUBLIK:'Publik',ADMIN:'Admin',HR:'HR',EMPLOYEE:'Pegawai',MANAGER:'Atasan',FINANCE:'Finance',GUDANG:'Gudang',STAF:'Staf',READER:'Pembaca',OPERATOR:'Operator',UPLOADER:'Uploader',SUPERVISOR:'Supervisor',PLANNING:'Planning',PROJEK:'Project'};
function updatePolicyCounts(){
 const counts={assigned:0,blocked:0,inherit:0};
 for(const app of Object.keys(APPLICATION_ROLES)){
  const select=$('policy-'+app);if(!select)continue;
  const mode=select.value==='DENY'?'blocked':select.value==='INHERIT'?'inherit':'assigned';counts[mode]++;
 }
 for(const [mode,count] of Object.entries(counts))$('count-'+mode).textContent=String(count);
}
function renderProvisionOptions(reset=false){
 const wrap=$('profile-provision'),list=$('profile-provision-list'),user=policyUsers.find(u=>u.uid===$('access-user').value);
 if(!wrap||!list)return;
 const previous=reset?{}:Object.fromEntries([...list.querySelectorAll('.profile-option')].map(row=>[row.dataset.app,{role:row.dataset.role,checked:row.querySelector('input[type=checkbox]').checked,nip:row.querySelector('input[type=text]')?.value||''}]));
 list.replaceChildren();wrap.hidden=!profileReady||!user?.active;if(wrap.hidden)return;
 for(const [app,roles] of Object.entries(PROFILE_ROLES)){
  const role=$('policy-'+app)?.value;if(!roles.includes(role))continue;
  const row=node('div','');row.className='profile-option';row.dataset.app=app;row.dataset.role=role;
  const label=node('label',''),checkbox=node('input','');checkbox.type='checkbox';checkbox.id='provision-'+app;checkbox.checked=previous[app]?.role===role&&previous[app]?.checked===true;label.append(checkbox,node('span',appLabels[app]+' · '+(roleLabels[role]||role)));row.append(label);
  if(app==='hr'&&role!=='HR'){
   const nipLabel=node('label','NIP pegawai (sesuai data HR)');nipLabel.className='profile-nip';const nip=node('input','');nip.type='text';nip.id='provision-nip-hr';nip.pattern='BCI-[0-9]{4}-[0-9]{4}';nip.placeholder='BCI-2026-0001';nip.maxLength=13;nip.value=previous[app]?.role===role?previous[app].nip:'';
   const state=()=>{nipLabel.hidden=!checkbox.checked;nip.required=checkbox.checked;nip.disabled=!checkbox.checked;};checkbox.addEventListener('change',state);state();nipLabel.append(nip);row.append(nipLabel);
  }
  list.append(row);
 }
 $('profile-provision-empty').hidden=!!list.children.length;
}
function selectedProvision(){return Object.fromEntries([...$('profile-provision-list').querySelectorAll('.profile-option')].filter(row=>row.querySelector('input[type=checkbox]').checked).map(row=>[row.dataset.app,{nip:row.querySelector('input[type=text]')?.value.trim()||''}]));}
function renderPolicyControls(){
 const uid=$('access-user').value,user=policyUsers.find(u=>u.uid===uid),grid=$('access-policy-grid');grid.replaceChildren();
 if(!user)return;
 $('access-identity').textContent=user.email||'';
 const policy=user.appPolicies||inheritedPolicies();const shortcuts=user.shortcuts||defaultShortcuts(user.portalAdmin===true);
 const selectedPayment=shortcutReady&&policy.payment==='DENY'&&shortcuts.invoiceApplicant?'PEMOHON':policy.payment;
 const selectedAdministration=shortcutReady&&policy.administrasi==='DENY'&&shortcuts.administrasiPublic?'PUBLIK':policy.administrasi;
 for(const [app,roles] of Object.entries(APPLICATION_ROLES)){
  const card=node('div','');card.className='access-policy-card';
  const icon=node('img','');icon.src='/icons/apps/'+appIcons[app];icon.alt='';icon.width=40;icon.height=40;
  const label=node('label',appLabels[app]);label.htmlFor='policy-'+app;
  const select=node('select','');select.id='policy-'+app;select.setAttribute('aria-label','Akses '+app);
  const choices=[['INHERIT','Ikuti izin lama'],['DENY','Blokir BCI'],...(app==='payment'&&shortcutReady?[['PEMOHON','Pemohon']]:[]),...(app==='administrasi'&&shortcutReady?[['PUBLIK','Publik']]:[]),...roles.filter(r=>r!=='ADMIN'||app==='project'||user.portalAdmin===true).map(r=>[r,roleLabels[r]||r])];
  for(const [value,text] of choices){const option=node('option',text);option.value=value;select.append(option);}
  const selected=app==='payment'?selectedPayment:app==='administrasi'?selectedAdministration:policy[app];if(!choices.some(([value])=>value===selected)){const option=node('option','Peran lama tidak tersedia');option.value=selected;option.disabled=true;select.append(option);}
  select.value=selected;select.disabled=!user.active;const state=()=>{card.dataset.mode=select.value==='DENY'?'blocked':select.value==='INHERIT'?'inherit':'assigned';};select.addEventListener('change',()=>{state();updatePolicyCounts();renderProvisionOptions();});state();
  card.append(icon,label,select);grid.append(card);
 }
 renderShortcutControls(user,shortcuts);
 updatePolicyCounts();renderProvisionOptions(true);$('access-save').disabled=!user.active;$('access-feedback').textContent=user.active?'':'Akun pegawai sedang nonaktif.';
}
const shortcutLabels={followup:'Follow-up',topology:'Cek Topology AI',partner:'Dashboard Mitra',saleskit:'Saleskit',starliteBilling:'Starlite Payment Billing'};
const shortcutIcons={followup:'followup-v1.webp',topology:'customer-lookup-v1.webp',partner:'partner-native-v1.svg',saleskit:'sales-native-v1.png',starliteBilling:'starlite-payment-v1.svg'};
function renderShortcutControls(user,values){
 const wrap=$('shortcut-access'),grid=$('shortcut-grid');grid.replaceChildren();wrap.hidden=!shortcutReady;if(!shortcutReady)return;
 for(const key of SHORTCUTS.filter(k=>!['invoiceApplicant','administrasiPublic'].includes(k))){
  const card=node('div','');card.className='access-policy-card';card.dataset.mode=values[key]?'assigned':'blocked';
  const icon=node('img','');icon.src='/icons/apps/'+shortcutIcons[key];icon.alt='';icon.width=40;icon.height=40;
  const label=node('label',shortcutLabels[key]);label.htmlFor='shortcut-'+key;
  const select=node('select','');select.id='shortcut-'+key;select.setAttribute('aria-label','Tampilkan '+shortcutLabels[key]);select.disabled=!user.active;
  for(const [value,label] of [['true','Tampilkan'],['false','Sembunyikan']]){const opt=node('option',label);opt.value=value;select.append(opt);}
  select.value=String(values[key]===true);select.addEventListener('change',()=>card.dataset.mode=select.value==='true'?'assigned':'blocked');
  card.append(icon,label,select);grid.append(card);
 }
}
function currentShortcuts(){
 const user=policyUsers.find(u=>u.uid===$('access-user').value);
 const prior=user?.shortcuts||defaultShortcuts(user?.portalAdmin===true);
 const priorNative=user?.appPolicies||inheritedPolicies();
 const administrationValue=$('policy-administrasi').value;
 const priorAdministration=priorNative.administrasi==='DENY'&&prior.administrasiPublic?'PUBLIK':priorNative.administrasi;
 // Legacy accounts could have both native and public visibility. Keep that
 // stored visibility intact unless the administrator changes the unified choice.
 const administrationPublic=administrationValue===priorAdministration?prior.administrasiPublic===true:administrationValue==='PUBLIK';
 return Object.fromEntries(SHORTCUTS.map(key=>[key,key==='invoiceApplicant'?$('policy-payment').value==='PEMOHON':key==='administrasiPublic'?administrationPublic:$('shortcut-'+key).value==='true']));
}
function nativePoliciesFromControls(){return Object.fromEntries(Object.keys(APPLICATION_ROLES).map(app=>[app,['PEMOHON','PUBLIK'].includes($('policy-'+app).value)?'DENY':$('policy-'+app).value]));}
function loadPolicyUsers(data){
 const previous=$('access-user').value;policyUsers=data.users||[];policyReady=data.policyReady===true;profileReady=data.profileProvisionReady===true;shortcutReady=data.shortcutReady===true;
 $('access-center').hidden=false;$('policy-unavailable').hidden=policyReady;$('access-form').hidden=!policyReady||policyUsers.length===0;
 $('access-user').replaceChildren();
 for(const user of policyUsers){const option=node('option',user.name+(policyUsers.filter(v=>v.name===user.name).length>1&&user.email?' • '+user.email:''));option.value=user.uid;$('access-user').append(option);}
 if(policyUsers.some(u=>u.uid===previous))$('access-user').value=previous;
 if(policyReady&&policyUsers.length)renderPolicyControls();
}
$('access-user').addEventListener('change',renderPolicyControls);
$('access-reset').addEventListener('click',renderPolicyControls);
$('access-form').addEventListener('submit',event=>{
 event.preventDefault();const user=policyUsers.find(row=>row.uid===$('access-user').value);
 if(!policyReady||!user?.active)return;
 const policies=nativePoliciesFromControls();const shortcuts=shortcutReady?currentShortcuts():null;const provision=profileReady?selectedProvision():{};const preparing=Object.keys(provision);
 if(!confirm('Simpan perubahan akses login BCI untuk '+user.name+'? '+(preparing.length?'Siapkan profil baru saat login pertama: '+preparing.map(a=>appLabels[a]).join(', ')+'. Akun lama tidak diambil alih. ':'Peran harus cocok dengan akun aplikasi. ')+'Sesi lama tidak otomatis dicabut.'))return;
 action(async()=>{await api('app-access',{uid:user.uid,revision:user.revision,policies,confirmed:true,...(shortcuts?{shortcuts}:{}),...(preparing.length?{provision}:{})});await load();$('access-feedback').textContent=preparing.length?'Izin pembuatan profil disiapkan. Pegawai dapat membuka aplikasi saat login.':'Hak akses berhasil disimpan.';message($('access-feedback').textContent);},$('access-feedback'));
});
let directoryUsers=[],selectedUid='',filterMode='all';
function avatarFor(user){const avatar=node('span',(user.name||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase());avatar.className='user-avatar';avatar.dataset.color=String([...user.uid].reduce((n,c)=>n+c.charCodeAt(0),0)%4);return avatar;}
function statusPill(user){const el=node('span',user.active?'Aktif':'Nonaktif');el.className='status-pill';el.dataset.active=String(user.active);return el;}
function renderDirectory(users){
 directoryUsers=users;const list=$('users');list.replaceChildren();const active=users.filter(u=>u.active).length;
 $('total-users').textContent=String(users.length)+(users.length===200?'+':'');$('active-users').textContent=String(active);$('inactive-users').textContent=String(users.length-active);$('active-bar').style.flex=String(active);$('inactive-bar').style.flex=String(users.length-active);
 const query=$('user-search').value.trim().toLocaleLowerCase('id');
 const visible=users.filter(u=>(filterMode==='all'||u.active===(filterMode==='active'))&&(!query||[u.name,u.email].some(v=>String(v||'').toLocaleLowerCase('id').includes(query))));
 $('list-count').textContent=users.length===200?'Maks. 200 akun':visible.length===users.length?'':visible.length+' dari '+users.length;$('list-empty').hidden=visible.length>0;$('list-empty').textContent=users.length?'Tidak ada pengguna yang sesuai.':'Belum ada pengguna terdaftar. Tambahkan pengguna untuk memulai.';
 for(const user of visible){const row=node('article','');row.className='directory-row';const btn=node('button','');btn.type='button';btn.className='user-row-button';btn.dataset.uid=user.uid;btn.setAttribute('aria-pressed',String(user.uid===selectedUid));const identity=node('span','');identity.className='row-identity';identity.append(node('strong',user.name),node('small',user.email||'Email belum tercatat'));btn.append(avatarFor(user),identity,statusPill(user));btn.addEventListener('click',()=>selectUser(user.uid,true));row.append(btn);list.append(row);}
}
function selectUser(uid,open){
 const user=directoryUsers.find(u=>u.uid===uid);if(!user||open&&busy)return;if(open&&uid!==selectedUid&&!discardPolicyChanges())return;selectedUid=uid;
 $('user-detail').hidden=false;if(open){$('directory-view').classList.add('detail-open');if(!matchMedia('(min-width:950px)').matches){$('user-detail').scrollIntoView({block:'start'});$('back-list').focus({preventScroll:true});}}
 document.querySelectorAll('.user-row-button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.uid===uid)));
 const profile=$('selected-profile');profile.replaceChildren();const meta=node('div','');meta.append(node('h2',user.name),node('p',user.email||'Email belum tercatat'));profile.append(avatarFor(user),meta,statusPill(user));
 $('access-user').value=uid;if(policyReady)renderPolicyControls();
 const box=$('user-actions');box.replaceChildren();box.append(node('h3','Pengaturan akun'));const projectInfo=node('p',user.project_user_id?'Project terhubung · '+user.project_user_id:'Project belum terhubung');projectInfo.className='project-connection-info';box.append(projectInfo);
 const link=node('button','Hubungkan akun aplikasi');link.type='button';link.className='secondary';link.addEventListener('click',()=>{if(busy||!discardPolicyChanges())return;showView('connections');$('link-uid').value=uid;$('link-uid').focus();});box.append(link);
  const button=node('button',user.active?'Nonaktifkan':'Aktifkan');button.className='secondary';button.addEventListener('click',()=>action(async()=>{if(!confirm('Ubah status akses portal untuk '+user.name+'? Sesi Project/Payment yang sudah berjalan belum otomatis dicabut.'))return;await api('user-status',{uid:user.uid,active:!user.active,revision:user.revision});await load();message('Status pengguna disimpan.');}));box.append(button);
  const passwordForm=node('form',''),passwordInput=node('input',''),passwordLabel=node('label','Password baru (minimal 8 karakter)'),passwordButton=node('button','Atur password'),passwordFeedback=node('p','');
  passwordInput.type='password';passwordInput.autocomplete='new-password';passwordInput.minLength=8;passwordInput.maxLength=128;passwordInput.required=true;passwordLabel.append(passwordInput);passwordButton.type='submit';passwordFeedback.setAttribute('role','status');passwordForm.append(passwordLabel,passwordButton,passwordFeedback);
  passwordForm.addEventListener('submit',event=>{event.preventDefault();action(async()=>{
   if(!confirm('Ganti password akun '+user.name+'?'))return;
   const password=passwordInput.value;passwordInput.value='';
   const result=await api('user-password',{uid:user.uid,password,confirmed:true});
   passwordFeedback.textContent='Password berhasil diubah.'+(result.auditRecorded===false?' Pencatatan riwayat perubahan gagal.':'');
  },passwordFeedback);}); const details=node('details','');details.append(node('summary','Ubah sandi'),passwordForm);box.append(details);
}
function policyDirty(){const user=policyUsers.find(u=>u.uid===selectedUid);if(!policyReady||!user?.active)return false;const original=user.appPolicies||inheritedPolicies();return (profileReady&&Object.keys(selectedProvision()).length>0)||Object.keys(APPLICATION_ROLES).some(app=>nativePoliciesFromControls()[app]!==original[app])||(shortcutReady&&SHORTCUTS.some(k=>currentShortcuts()[k]!==(user.shortcuts||defaultShortcuts(user.portalAdmin===true))[k]));}
function discardPolicyChanges(){if(!policyDirty())return true;if(!confirm('Ada perubahan hak akses yang belum disimpan. Abaikan perubahan?'))return false;renderPolicyControls();return true;}
function showView(view){for(const [id,active] of [['directory-view',view==='directory'],['connections-view',view==='connections'],['history-view',view==='history']])$(id).hidden=!active;document.querySelectorAll('.workspace-tabs button').forEach(b=>{if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});}
$('user-search').addEventListener('input',()=>renderDirectory(directoryUsers));
document.querySelectorAll('.directory-filters button').forEach(b=>b.addEventListener('click',()=>{filterMode=b.dataset.filter;document.querySelectorAll('.directory-filters button').forEach(v=>v.setAttribute('aria-pressed',String(v===b)));renderDirectory(directoryUsers);}));
document.querySelectorAll('.workspace-tabs button').forEach(b=>b.addEventListener('click',()=>{if(busy||!discardPolicyChanges())return;showView(b.dataset.view);if(b.dataset.view==='directory')$('directory-view').classList.remove('detail-open');}));
$('back-list').addEventListener('click',()=>{if(busy||!discardPolicyChanges())return;$('directory-view').classList.remove('detail-open');document.querySelector('.user-row-button[aria-pressed=true]')?.focus();});
$('add-user').addEventListener('click',()=>{if(!busy&&discardPolicyChanges())$('create-dialog').showModal();});
$('close-create').addEventListener('click',()=>{if(!busy){$('user-password').value='';$('create-dialog').close();}});
$('create-dialog').addEventListener('close',()=>{$('user-password').value='';$('create-feedback').hidden=true;$('create-feedback').textContent='';});
$('create-dialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
async function load(){
 const current=++generation;
 const [data,log]=await Promise.all([api('users'),api('audit')]);if(current!==generation)return;
 $('admin-content').hidden=false;loadPolicyUsers(data);$('users').replaceChildren();$('link-uid').replaceChildren();$('requests').replaceChildren();$('audit').replaceChildren();
  renderDirectory(data.users);
  for(const user of data.users){const option=node('option',user.name+' — '+(user.email||user.uid));option.value=user.uid;$('link-uid').append(option);}
  $('pending-count').textContent=String(data.requests.length);$('pending-count').hidden=!data.requests.length;
  $('add-user').hidden=false;
  if(selectedUid&&data.users.some(u=>u.uid===selectedUid))selectUser(selectedUid,false);
  else if(data.users.length&&matchMedia('(min-width:950px)').matches)selectUser(data.users[0].uid,false);
  else {selectedUid='';$('user-detail').hidden=true;$('directory-view').classList.remove('detail-open');}
 for(const item of data.requests){const box=node('article','');box.append(node('p',(appLabels[item.application]||item.application)+' · '+(data.users.find(u=>u.uid===item.uid)?.name||item.uid)+' · '+(item.mode==='link'?'Hubungkan '+item.legacy_id:'Profil baru')+' · '+item.requested_role+' · Menunggu verifikasi'));if(item.application==='project'){
 const verify=node('button','Verifikasi akun');verify.className='secondary';
 const preview=node('div','');preview.setAttribute('role','status');preview.setAttribute('aria-live','polite');
 verify.addEventListener('click',()=>action(async()=>{
  const data=await api('verify-project-link',{id:item.id});preview.replaceChildren();
  if(data.status==='applied'){await load();message('Hubungan akun sudah diterapkan.');return;}
  const profile=data.profile;
  preview.append(node('p','Pegawai: '+data.employee.name),node('p','Akun Project: '+profile.username+' · '+profile.userId),node('p','Nama: '+profile.name+' · Peran: '+profile.role+' · Status: '+profile.status));
  if(item.mode==='new')preview.append(node('p','Profil baru akan dibuat saat diterapkan.'));
  const apply=node('button','Terapkan hubungan akun');const applyFeedback=node('p','');applyFeedback.setAttribute('role','status');
  apply.addEventListener('click',()=>action(async()=>{
   if(!confirm('Hubungkan '+data.employee.name+' ke '+profile.username+' ('+profile.role+')? Riwayat akun tujuan akan dapat diakses sesuai peran.')){applyFeedback.textContent='Penerapan dibatalkan.';return;}
   await api('apply-project-link',{id:item.id,confirmed:true});await load();message('Hubungan akun Project berhasil diterapkan. Kembali ke portal dan klik Periksa akses kembali.');
  },applyFeedback));preview.append(apply,applyFeedback);message('Periksa identitas akun sebelum menerapkan. Verifikasi berlaku 5 menit.');
 },preview));box.append(verify,preview);
 }
 const cancel=node('button','Batalkan pengaturan');cancel.className='secondary';cancel.addEventListener('click',()=>action(async()=>{await api('cancel-request',{id:item.id});await load();message('Pengaturan dibatalkan. Anda dapat membuat pengaturan pengganti.');}));box.append(cancel);$('requests').append(box);}
 if(!data.requests.length)$('requests').append(node('p','Tidak ada koneksi yang menunggu verifikasi.'));
 if(!log.events.length)$('audit').append(node('p','Belum ada riwayat pengaturan.'));
 for(const item of log.events){
  const target=data.users.find(u=>u.uid===item.target_uid);
  if(item.action==='SET_APP_ACCESS'){
   let changes=[];try{const detail=JSON.parse(item.detail);changes=Object.keys(APPLICATION_ROLES).filter(a=>detail.before[a]!==detail.after[a]).map(a=>appLabels[a]+': '+(roleLabels[detail.after[a]]||({INHERIT:'Ikuti izin aplikasi',DENY:'Diblokir'}[detail.after[a]])||'Diperbarui'));if(detail.shortcutsBefore&&detail.shortcutsAfter)changes.push(...SHORTCUTS.filter(k=>detail.shortcutsBefore[k]!==detail.shortcutsAfter[k]).map(k=>(shortcutLabels[k]||(k==='administrasiPublic'?'Administrasi Publik':'Invoice Pemohon'))+': '+(detail.shortcutsAfter[k]?'Tampilkan':'Sembunyikan')));}catch{}
   $('audit').append(node('p',item.created_at+' · Hak akses '+(target?.name||'pegawai')+(changes.length?' · '+changes.join('; '):'')));
  }else if(item.action==='PREPARE_APP_PROFILE'){
   let app='',role='';try{const detail=JSON.parse(item.detail);app=appLabels[detail.app]||'';role=roleLabels[detail.role]||'';}catch{}
   $('audit').append(node('p',item.created_at+' · Izin profil '+(target?.name||'pegawai')+(app?' · '+app+' ('+role+')':'')));
  }else $('audit').append(node('p',item.created_at+' · '+item.action+' · '+(target?.name||item.target_uid)));
 }

}
async function action(fn,feedback){if(busy)return;busy=true;if(feedback)feedback.textContent='Memproses permintaan…';const controls=[...document.querySelectorAll('button, input, select')].map(el=>[el,el.disabled]);controls.forEach(([el])=>el.disabled=true);try{await fn();}catch(e){const text=e.message||'Permintaan gagal.';message(text);if(feedback)feedback.textContent=text;}finally{busy=false;controls.forEach(([el,wasDisabled])=>el.disabled=wasDisabled);const selected=policyUsers.find(u=>u.uid===$('access-user').value);if(selected){$('access-save').disabled=!selected.active;for(const app of Object.keys(APPLICATION_ROLES)){const select=$('policy-'+app);if(select)select.disabled=!selected.active;}for(const key of SHORTCUTS){const select=$('shortcut-'+key);if(select)select.disabled=!selected.active;}}}}
$('refresh').addEventListener('click',()=>{if(discardPolicyChanges())action(load);});
$('create-mode').addEventListener('change',()=>{$('uid-field').hidden=$('create-mode').value==='new';$('user-uid').required=$('create-mode').value==='existing';$('password-field').hidden=$('create-mode').value==='existing';$('user-password').required=$('create-mode').value==='new';$('user-password').value='';});
$('new-project').addEventListener('change',()=>{$('new-role-field').hidden=!$('new-project').checked;$('project-note').hidden=!$('new-project').checked;});
$('user-form').addEventListener('submit',event=>{event.preventDefault();action(async()=>{
 // Verify administrator and database readiness before creating an Auth identity.
 await api('users');
 const projectRequested=$('new-project').checked,projectRole=$('new-project-role').value;
 const email=$('user-email').value.trim(),name=$('user-name').value.trim();let uid=$('user-uid').value.trim(),created=false;
 if($('create-mode').value==='new'){
  const secondary=initializeApp(config,'provision-'+crypto.randomUUID());const secondaryAuth=getAuth(secondary);
  try{await setPersistence(secondaryAuth,inMemoryPersistence);const password=$('user-password').value;if(password.length<8||password.length>128)throw Error('Password harus 8–128 karakter.');const result=await createUserWithEmailAndPassword(secondaryAuth,email,password);uid=result.user.uid;created=true;$('user-password').value='';await signOut(secondaryAuth);}finally{await deleteApp(secondary);}
 }
 try{await api('users',{uid,email,name,active:true,projectRequested});}catch(error){if(created){$('create-mode').value='existing';$('uid-field').hidden=false;$('user-uid').required=true;$('password-field').hidden=true;$('user-password').required=false;$('user-uid').value=uid;message('Akun Firebase sudah dibuat, tetapi penyimpanan akses belum terkonfirmasi. UID: '+uid+'. Muat ulang daftar sebelum mencoba mendaftarkan akun existing.');return;}throw error;}
 let projectReady=false,projectError='';
 if(projectRequested){
  try{
   message('Akun Mobile tersimpan. Menyiapkan akses Project…');
   const request=await api('link-requests',{uid,application:'project',mode:'new',role:projectRole,confirmed:true});
   await api('verify-project-link',{id:request.id});
   await api('apply-project-link',{id:request.id,confirmed:true});
   projectReady=true;
  }catch(error){projectError=error.message||'Koneksi Project gagal.';}
 }
 
 $('create-dialog').close();$('user-form').reset();$('password-field').hidden=false;$('user-password').required=true;$('uid-field').hidden=true;$('user-uid').required=false;$('new-role-field').hidden=true;$('project-note').hidden=true;await load();message((created?'Akun dibuat dengan password yang ditentukan admin. Sampaikan password kepada pegawai secara pribadi.':'Pengguna existing berhasil didaftarkan.')+(projectReady?' Akses Project aktif dengan profil baru.':projectRequested?' Akun Mobile tersimpan, tetapi akses Project belum selesai: '+projectError+' Lanjutkan permintaan di bagian Hubungkan akun; jangan buat akun Mobile ulang.':''));
 });});
function roles(){const payment=$('application').value==='payment';$('role').replaceChildren();for(const role of payment?['REVIEW_REQUIRED']:['UPLOADER','OPERATOR','SUPERVISOR','PLANNING','PROJEK','ADMIN']){const option=node('option',payment?'Ditentukan setelah pemeriksaan Payment':role);option.value=role;$('role').append(option);}}
$('application').addEventListener('change',roles);roles();
$('link-mode').addEventListener('change',()=>{const linked=$('link-mode').value==='link';$('legacy-field').hidden=!linked;$('legacy-id').required=linked;});
$('link-form').addEventListener('submit',event=>{event.preventDefault();action(async()=>{await api('link-requests',{uid:$('link-uid').value,application:$('application').value,mode:$('link-mode').value,legacyId:$('legacy-id').value,role:$('role').value,confirmed:$('confirmed').checked});await load();message('Pengaturan tersimpan sebagai menunggu verifikasi. Belum ada perubahan pada akun atau transaksi aplikasi tujuan.');});});
onAuthStateChanged(auth,async user=>{const cycle=++authCycle;generation++;policyUsers=[];policyReady=false;profileReady=false;shortcutReady=false;$('shortcut-access').hidden=true;$('shortcut-grid').replaceChildren();$('profile-provision').hidden=true;$('profile-provision-list').replaceChildren();$('access-policy-grid').replaceChildren();$('access-user').replaceChildren();$('link-uid').replaceChildren();$('access-identity').textContent='';$('admin-content').hidden=true;$('add-user').hidden=true;if($('create-dialog').open){$('user-password').value='';$('create-dialog').close();}selectedUid='';directoryUsers=[];filterMode='all';$('user-search').value='';$('users').replaceChildren();$('selected-profile').replaceChildren();$('user-actions').replaceChildren();$('requests').replaceChildren();$('audit').replaceChildren();$('directory-view').classList.remove('detail-open');showView('directory');document.querySelectorAll('.directory-filters button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter==='all')));if(!user){message('Silakan login melalui portal terlebih dahulu.');return;}message('');while(busy&&cycle===authCycle)await new Promise(resolve=>setTimeout(resolve,30));if(cycle!==authCycle)return;action(async()=>{await load();if(cycle===authCycle)message('');});});
