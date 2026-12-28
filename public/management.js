import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,setPersistence,browserSessionPersistence,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
const config={apiKey:'AIzaSyAGyE8As4XjSDUI6Z-as__kZ4D6y88k2ag',authDomain:'blue-connect-mobile.firebaseapp.com',projectId:'blue-connect-mobile',appId:'1:325049467863:web:06434f6240e35ad786c192'};
const auth=getAuth(initializeApp(config)),$=id=>document.getElementById(id);
const sources=[['finance','Finance','finance-v1.webp'],['hr','HR','hr-v2.webp'],['gudang','Gudang & Material','gudang-v1.webp'],['invoice','Payment Request','invoice-v1.webp'],['followup','Follow-up Pembayaran','followup-v1.webp'],['project','Project','project-v1.webp'],['administrasi','Administrasi','administrasi-v2.webp']];
const node=(tag,klass,text)=>{const e=document.createElement(tag);if(klass)e.className=klass;if(text!==undefined)e.textContent=text;return e;};
const num=new Intl.NumberFormat('id-ID',{maximumFractionDigits:0}),rp=new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0});
const time=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'});
const cards=new Map();let gen=0,loading=false,lastRun=0,allowed=false;
function format(v,kind){return v===null?'–':kind==='money'?rp.format(v):num.format(v);}
function build(){
 $('sources').replaceChildren();cards.clear();
 for(const [id,name,icon] of sources){const card=node('article','source-card');const head=node('div','source-head'),title=node('div','source-title'),img=node('img');img.src='/icons/apps/'+icon;img.alt='';title.append(img,node('h2','',name));const status=node('span','status','Memuat…');head.append(title,status);
 const scope=node('p','scope'),content=node('div'),foot=node('div','source-footer'),link=node('a','','Buka aplikasi →');link.href='/'+id+'/';foot.append(link);card.append(head,scope,content,foot);$('sources').append(card);cards.set(id,{card,status,scope,content,foot,link});
 }
}
function setCard(id,data,error){
 const c=cards.get(id);c.content.replaceChildren();c.status.className='status';c.scope.textContent='';c.link.textContent='Buka aplikasi →';
 if(!data){c.status.textContent=error==='SOURCE_AUTH'?'Perlu login':error==='SOURCE_SCOPE'?'PO belum didukung':'Tidak tersedia';c.status.classList.add('warning');c.content.append(node('p','empty',error==='SOURCE_AUTH'?'Buka aplikasi dan masuk dengan akun yang berwenang, lalu kembali.':error==='SOURCE_SCOPE'?'Periksa PO aktif di aplikasi Project untuk melihat progresnya.':'Data belum terkonfirmasi. Coba muat ulang.'));return;}
 c.status.textContent=data.warning?'Perlu ditinjau':'Terhubung';c.status.classList.add(data.warning?'warning':'ready');c.scope.textContent=data.scope;const metrics=node('div','metrics');
 for(const m of data.metrics){const block=node('div',m.kind==='money'?'metric money-metric':'metric');block.append(node('span','',m.label),node('strong','',format(m.value,m.kind)));metrics.append(block);}c.content.append(metrics);
 if(data.chart){const chart=node('div','chart'),max=Math.max(1,...data.chart.values.map(x=>x.value));for(const item of data.chart.values){const row=node('div','bar-row'),p=node('progress');p.max=max;p.value=item.value;p.setAttribute('aria-label',item.label+' '+format(item.value,data.chart.kind));row.append(node('span','',item.label),p);chart.append(row);}c.content.append(chart);}
 if(data.warning)c.content.append(node('p','quality','Sumber menandai data belum lengkap. Periksa di aplikasi asli.'));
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
 let good=0,attention=0;
 await Promise.all(sources.map(async ([id])=>{let data,error;try{data=await request('/'+id+'/api/management-summary',user,credentials(id));}catch(e){error=e.message;}if(current!==gen||auth.currentUser!==user)return;
 if(data){good++;if(data.warning)attention++;}else attention++;setCard(id,data,error);$('connected').textContent=good+'/7';$('attention').textContent=attention;
 }));
 if(current===gen){$('last-update').textContent=time.format(new Date());$('refresh').disabled=false;loading=false;}
}
async function verify(user){
 gen++;loading=false;allowed=false;build();$('dashboard').hidden=true;$('denied').hidden=true;$('login').hidden=!!user;$('logout').hidden=!user;
 if(!user)return;const current=gen;
 try{await request('/api/management/access',user);}catch{if(current===gen){$('denied').hidden=false;$('denied-message').textContent='Akses administrator portal belum dapat diverifikasi. Hubungi pengelola akun atau coba lagi.';}return;}
 if(current!==gen)return;allowed=true;$('dashboard').hidden=false;$('period').textContent=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date());refresh();
}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();$('submit').disabled=true;$('login-message').textContent='Memeriksa akun…';try{await setPersistence(auth,browserSessionPersistence);await signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);$('password').value='';$('login-message').textContent='';}catch{$('login-message').textContent='Tidak dapat masuk. Periksa email, password dan koneksi.';}finally{$('submit').disabled=false;}});
$('logout').addEventListener('click',()=>signOut(auth));$('retry-access').addEventListener('click',()=>verify(auth.currentUser));$('refresh').addEventListener('click',refresh);
onAuthStateChanged(auth,verify);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-lastRun>20000)refresh();});
setInterval(()=>{if(document.visibilityState==='visible'&&Date.now()-lastRun>120000)refresh();},15000);
