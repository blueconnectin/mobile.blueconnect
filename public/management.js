import {closeLinkedProject,closeLinkedFinance} from './central-session.js?v=3';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,setPersistence,browserSessionPersistence,signOut,sendPasswordResetEmail} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
const config={apiKey:'AIzaSyAGyE8As4XjSDUI6Z-as__kZ4D6y88k2ag',authDomain:'blue-connect-mobile.firebaseapp.com',projectId:'blue-connect-mobile',appId:'1:325049467863:web:06434f6240e35ad786c192'};
const auth=getAuth(initializeApp(config)),$=id=>document.getElementById(id);
const sources=[['finance','Finance','finance-v1.webp'],['hr','HR','hr-v2.webp'],['gudang','Gudang & Material','gudang-v1.webp'],['invoice','Payment Request','invoice-v1.webp'],['followup','Follow-up Pembayaran','followup-v1.webp'],['project','Project','project-v1.webp'],['administrasi','Administrasi','administrasi-v2.webp']];
const node=(tag,klass,text)=>{const e=document.createElement(tag);if(klass)e.className=klass;if(text!==undefined)e.textContent=text;return e;};
const num=new Intl.NumberFormat('id-ID',{maximumFractionDigits:0}),rp=new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0});
const time=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'});
const cards=new Map(),results=new Map();let gen=0,loading=false,lastRun=0,allowed=false;
const groups=[['Keuangan',['finance','invoice']],['Pelanggan & operasional',['followup','project','gudang']],['SDM & administrasi',['hr','administrasi']]];
const priorityRules=[
 ['finance','Tagihan lewat tempo'],['invoice','Menunggu persetujuan'],['followup','Belum ditindaklanjuti'],['followup','Menunggu verifikasi bayar'],['gudang','Stok menipis'],['project','Belum lengkap'],['hr','Kontrak berakhir 30 hari'],['hr','Kontrak telah berakhir'],['administrasi','Pengajuan perlu diproses']
];
function format(v,kind){return v===null?'–':kind==='money'?rp.format(v):num.format(v);}
function makeCard(id,name,icon){
 const card=node('article','source-card');card.dataset.source=id;card.id='source-'+id;
 const head=node('div','source-head'),title=node('div','source-title'),img=node('img');img.src='/icons/apps/'+icon;img.alt='';title.append(img,node('h3','',name));
 const status=node('span','status','Memuat…');head.append(title,status);
 const scope=node('p','scope'),content=node('div','source-content'),foot=node('div','source-footer'),link=node('a','','Buka aplikasi →');link.href='/'+id+'/';foot.append(link);card.append(head,scope,content,foot);cards.set(id,{card,status,scope,content,foot,link});return card;
}
function build(){
 $('sources').replaceChildren();cards.clear();results.clear();
 $('priorities').replaceChildren(node('p','empty','Memuat ringkasan…'));$('notice').hidden=true;
 for(const [label,ids] of groups){const group=node('section','source-group'),grid=node('div','group-grid');group.append(node('h2','group-title',label),grid);for(const id of ids){grid.append(makeCard(...sources.find(s=>s[0]===id)));} $('sources').append(group);}
}
function renderPriorities(done=false){
 const wrap=$('priorities'),list=[];
 for(const [id,label] of priorityRules){const d=results.get(id),m=d?.metrics.find(x=>x.label===label);if(!m||typeof m.value!=='number'||m.value<=0)continue;
  const link=node('a','priority-card'),body=node('div','priority-body');link.href='#source-'+id;const title=sources.find(s=>s[0]===id)[1];
  body.append(node('small','',title),node('strong','',format(m.value,m.kind)),node('span','',label));
  if(d.warning)body.append(node('small','','Data perlu ditinjau'));
  const indicator=node('span','priority-indicator');indicator.setAttribute('aria-hidden','true');link.append(indicator,body,node('span','priority-arrow','›'));list.push(link);
 }
 wrap.replaceChildren(...list);
 if(!list.length)wrap.append(node('p','empty',done?(results.size?'Tidak ada indikator tindak lanjut yang terdeteksi dari sumber terhubung.':'Belum ada data yang dapat ditampilkan.'):'Memuat ringkasan…'));
}
function renderChart(data){
 const chart=node('div','chart'),values=data.chart.values,kind=data.chart.kind;
 chart.append(node('p','chart-title',data.source==='finance'?'Arus kas bulan berjalan':data.source==='project'?'Kelengkapan dokumentasi':data.source==='followup'?'Progres tagihan aktif':'Pergerakan material'));
 if(data.chart.type==='progress'&&values.every(v=>v.value>=0)){
  const total=values.reduce((a,b)=>a+b.value,0),track=node('div','progress-track'),legend=node('div','legend');
  for(const [i,v] of values.entries()){const part=node('span',i===1?'secondary-segment':'');part.style.flexBasis=(total?v.value/total*100:0)+'%';if(v.value>0)track.append(part);const entry=node('span'),dot=node('i');dot.setAttribute('aria-hidden','true');entry.append(dot,document.createTextNode(v.label+' '),node('strong','',format(v.value,kind)));legend.append(entry);}
  track.setAttribute('aria-hidden','true');chart.append(track,legend);
 }else{
  const max=Math.max(1,...values.map(x=>Math.abs(x.value)));
  for(const item of values){const row=node('div','bar-row'),p=node('progress');p.max=max;p.value=Math.abs(item.value);p.setAttribute('aria-label',item.label+' '+format(item.value,kind));row.append(node('span','',item.label),p,node('strong','',format(item.value,kind)));chart.append(row);}
 }
 return chart;
}
function setCard(id,data,error){
 const c=cards.get(id);c.content.replaceChildren();c.status.className='status';c.scope.textContent='';c.scope.hidden=false;c.link.textContent='Buka aplikasi →';
 if(!data){c.scope.hidden=true;c.status.textContent=error==='SOURCE_AUTH'?'Perlu login':error==='SOURCE_SCOPE'?'PO belum didukung':'Tidak tersedia';c.status.classList.add('warning');c.content.append(node('p','empty',error==='SOURCE_AUTH'?'Masuk ke aplikasi untuk melihat data ini.':error==='SOURCE_SCOPE'?'Periksa PO aktif di aplikasi Project.':'Data belum tersedia. Coba muat ulang.'));return;}
 results.set(id,data);c.status.textContent=data.warning?'Perlu ditinjau':'Terhubung';c.status.classList.add(data.warning?'warning':'ready');c.scope.textContent=data.scope;const metrics=node('div','metrics');
 for(const [i,m] of data.metrics.entries()){const block=node('div','metric'+(m.kind==='money'?' money-metric':'')+(i===0?' lead':''));block.append(node('span','',m.label),node('strong','',format(m.value,m.kind)));metrics.append(block);}c.content.append(metrics);
 if(data.chart)c.content.append(renderChart(data));
 if(data.warning)c.content.append(node('p','quality','Sumber menandai data belum lengkap. Periksa aplikasi asli.'));
}
async function request(path,user,extra={}){
 const token=await user.getIdToken();const response=await fetch(path,{headers:{Authorization:'Bearer '+token,...extra},credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(110000)});
 const data=await response.json();if(!response.ok)throw Error(data.error||'SERVICE_UNAVAILABLE');return data;
}
function credentials(id){try{if(id==='project'){const token=localStorage.getItem('MOBILE_PROJECT_SESSION_TOKEN');return token?{'X-Management-Project-Session':token}:{};}if(id==='followup'){const value=JSON.parse(localStorage.getItem('bci-mobile-followup-v1')||'null');return value?.connection?.token?{'X-Followup-Key':value.connection.token}:{};}}catch{}return {};}
async function refresh(){
 const user=auth.currentUser;if(!user||!allowed||loading)return;const current=++gen;loading=true;$('refresh').disabled=true;lastRun=Date.now();
 build();$('connected').textContent='–';$('attention').textContent='–';$('last-update').textContent='–';
 // Recheck administrator access on every refresh; never show old metrics after failure.
 try{await request('/api/management/access',user);}catch{if(current===gen){allowed=false;$('dashboard').hidden=true;$('denied').hidden=false;$('denied-message').textContent='Akses tidak dapat diverifikasi. Periksa kembali atau masuk ulang.';loading=false;$('refresh').disabled=false;}return;}
 let good=0,attention=0,disconnected=0;
 await Promise.all(sources.map(async ([id])=>{let data,error;try{data=await request('/'+id+'/api/management-summary',user,credentials(id));}catch(e){error=e.message;}if(current!==gen||auth.currentUser!==user)return;
 if(data){good++;if(data.warning)attention++;}else{attention++;disconnected++;}setCard(id,data,error);renderPriorities();$('connected').textContent=good+'/7';$('attention').textContent=attention;
 }));
 if(current===gen){renderPriorities(true);$('notice').hidden=disconnected===0;$('notice').textContent=disconnected?'Beberapa sumber belum tersedia. Buka aplikasi yang memerlukan login, lalu kembali.':'';$('last-update').textContent=time.format(new Date());$('refresh').disabled=false;loading=false;}
}
async function verify(user){
 gen++;loading=false;allowed=false;build();$('dashboard').hidden=true;$('denied').hidden=true;$('login').hidden=!!user;$('logout').hidden=!user;
 if(!user)return;const current=gen;
 try{await request('/api/management/access',user);}catch{if(current===gen){$('denied').hidden=false;$('denied-message').textContent='Hak akses manajemen belum dapat diverifikasi. Hubungi pengelola akun atau coba lagi.';}return;}
 if(current!==gen)return;allowed=true;$('dashboard').hidden=false;$('period').textContent=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date());refresh();
}
function loginMessage(text,kind=''){const el=$('login-message');el.textContent=text;el.className=kind;}
function loginBusy(busy){$('submit').disabled=busy;$('reset-password').disabled=busy;}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();loginBusy(true);loginMessage('Memeriksa akun…');try{await setPersistence(auth,browserSessionPersistence);await signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);$('password').value='';$('password').type='password';$('toggle-password').textContent='Lihat';$('toggle-password').setAttribute('aria-pressed','false');$('toggle-password').setAttribute('aria-label','Tampilkan password');loginMessage('');}catch{loginMessage('Tidak dapat masuk. Periksa email, password dan koneksi.','error');}finally{loginBusy(false);}});
$('toggle-password').addEventListener('click',()=>{const show=$('password').type==='password';$('password').type=show?'text':'password';$('toggle-password').textContent=show?'Sembunyikan':'Lihat';$('toggle-password').setAttribute('aria-pressed',String(show));$('toggle-password').setAttribute('aria-label',show?'Sembunyikan password':'Tampilkan password');});
$('reset-password').addEventListener('click',async()=>{const email=$('email');if(!email.reportValidity())return;loginBusy(true);loginMessage('Memproses permintaan…');try{await sendPasswordResetEmail(auth,email.value.trim());loginMessage('Jika email terdaftar, tautan reset dikirim. Periksa kotak masuk dan spam.','success');}catch(e){if(e?.code==='auth/user-not-found'){loginMessage('Jika email terdaftar, tautan reset dikirim. Periksa kotak masuk dan spam.','success');}else loginMessage('Permintaan belum berhasil. Coba lagi nanti.','error');}finally{loginBusy(false);}});
$('logout').addEventListener('click',async()=>{await Promise.allSettled([closeLinkedProject(auth.currentUser),closeLinkedFinance()]);await signOut(auth);});$('retry-access').addEventListener('click',()=>verify(auth.currentUser));$('refresh').addEventListener('click',refresh);
onAuthStateChanged(auth,verify);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-lastRun>20000)refresh();});
setInterval(()=>{if(document.visibilityState==='visible'&&Date.now()-lastRun>120000)refresh();},15000);
