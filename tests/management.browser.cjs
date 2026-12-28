const {chromium}=require(process.env.BCI_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='https://mobile.test',types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.png':'image/png','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
const firebaseApp='export const initializeApp=()=>({});';
const firebaseAuth=`let listener;const user={email:'manager@example.test',getIdToken:async()=> 'fake'};const auth={currentUser:null};export const getAuth=()=>auth;export const browserSessionPersistence={};export const setPersistence=async()=>{};export const onAuthStateChanged=(a,fn)=>{listener=fn;fn(null)};export const signInWithEmailAndPassword=async()=>{auth.currentUser=user;listener(user)};export const signOut=async()=>{auth.currentUser=null;listener(null)};export const sendPasswordResetEmail=async(a,email)=>{if(email!=='manager@example.test')throw Error('wrong email')};`;
const money=(label,value)=>({label,value,kind:'money'}),count=(label,value)=>({label,value,kind:'count'});
const fixtures={
 finance:[money('Saldo kas tercatat',208000000),money('Pemasukan bulan ini',243500000),money('Pengeluaran bulan ini',85500000),money('Tagihan belum lunas',24000000),money('Tagihan lewat tempo',6500000)],
 invoice:[count('Pengajuan bulan ini',32),count('Menunggu persetujuan',4),money('Disetujui belum dibayar',7500000),money('Terbayar bulan ini',50000000)],
 hr:[count('Pegawai aktif',48),count('Kontrak berakhir 30 hari',3),count('Kontrak telah berakhir',0),count('Kontrak perlu ditinjau',0)],
 gudang:[count('Material aktif',163),count('Stok menipis',8),count('Transaksi masuk',24),count('Transaksi keluar',92),count('Transfer',2)],
 followup:[count('Follow-up kumulatif',187),count('Tagihan aktif',1014),count('Belum ditindaklanjuti',864),count('Menunggu verifikasi bayar',12),count('Sudah bayar terverifikasi',34)],
 administrasi:[count('Pengajuan perlu diproses',2),count('Pengajuan disetujui',81),count('Surat tercatat',104)]
};
const charts={finance:{type:'compare',kind:'money',values:[{label:'Masuk',value:243500000},{label:'Keluar',value:85500000}]},gudang:{type:'compare',kind:'count',values:[{label:'Masuk',value:24},{label:'Keluar',value:92},{label:'Transfer',value:2}]},followup:{type:'progress',kind:'count',values:[{label:'Aktif ditindaklanjuti',value:150},{label:'Belum ditindaklanjuti',value:864}]}};
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.BCI_CHROME?{executablePath:process.env.BCI_CHROME}:{})});try{
 for(const width of [320,390,768,1440]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));let allowed=false,requestCount=0;
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.hostname==='www.gstatic.com')return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:u.pathname.endsWith('firebase-app.js')?firebaseApp:firebaseAuth});
  if(u.origin!==origin)return route.abort();
  if(u.pathname==='/api/management/access')return route.fulfill({status:allowed?200:403,json:allowed?{allowed:true}:{error:'ADMIN_REQUIRED'}});
  if(u.pathname.endsWith('/api/management-summary')){requestCount++;const id=u.pathname.split('/')[1];if(id==='project')return route.fulfill({status:401,json:{error:'SOURCE_AUTH'}});const isMoney=id==='finance';return route.fulfill({json:{source:id,scope:'Simulasi data uji',asOf:new Date().toISOString(),warning:id==='gudang',metrics:fixtures[id],chart:charts[id]||null}});}
  const f=path.join('public',u.pathname==='/'?'index.html':u.pathname.slice(1));if(!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:''});return route.fulfill({contentType:types[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)});
 });
 await page.goto(origin+'/management.html');await page.locator('#email').fill('manager@example.test');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'login overflow '+width);
 if(process.env.BCI_UI_DIR&&[390,1440].includes(width)){fs.mkdirSync(process.env.BCI_UI_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.BCI_UI_DIR,width+'-management-login.png'),animations:'disabled',fullPage:true});}
 await page.locator('#reset-password').click();await page.locator('#login-message.success').waitFor();
 await page.locator('#password').fill('synthetic');await page.locator('#toggle-password').click();assert.equal(await page.locator('#password').getAttribute('type'),'text');await page.locator('#toggle-password').click();assert.equal(await page.locator('#password').getAttribute('type'),'password');await page.locator('#submit').click();await page.locator('#denied').waitFor();assert.equal(requestCount,0,'no data before access');
 allowed=true;await page.locator('#retry-access').click();await page.waitForFunction(()=>document.getElementById('connected').textContent==='6/7'&&!document.getElementById('refresh').disabled);
 assert.equal(await page.locator('.source-card').count(),7);assert.equal(await page.locator('.source-group').count(),3);assert.equal(await page.locator('.priority-card').count(),7);if(width<=390){const wrapped=await page.locator('.money-metric:not(.lead) strong').evaluateAll(els=>els.filter(e=>e.getBoundingClientRect().height>parseFloat(getComputedStyle(e).lineHeight)+2).map(e=>e.textContent));assert.deepEqual(wrapped,[],'mobile currency wraps '+width);}assert.equal(await page.locator('.progress-track').count(),1);assert.equal(await page.locator('.priority-card').filter({hasText:'Kontrak telah berakhir'}).count(),0);assert.equal(await page.locator('.source-card .status').filter({hasText:'Perlu login'}).count(),1);const over=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>innerWidth+1).map(el=>[el.tagName,el.className,Math.round(el.getBoundingClientRect().right)]));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'overflow '+width+' '+JSON.stringify(over));
 await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));assert.deepEqual(errors,[]);
 if(process.env.BCI_UI_DIR&&[390,1440].includes(width)){fs.mkdirSync(process.env.BCI_UI_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.BCI_UI_DIR,width+'-management.png'),animations:'disabled',fullPage:true});}
 await page.locator('#logout').click();await page.locator('#login').waitFor();assert.equal(await page.locator('.metric').count(),0);assert.equal(await page.locator('.priority-card').count(),0);await page.close();
 } }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
