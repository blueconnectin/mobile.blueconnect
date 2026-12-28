const {chromium}=require(process.env.BCI_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='https://mobile.test',types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.png':'image/png','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
const firebaseApp='export const initializeApp=()=>({});';
const firebaseAuth=`let listener;const user={email:'manager@example.test',getIdToken:async()=> 'fake'};const auth={currentUser:null};export const getAuth=()=>auth;export const browserSessionPersistence={};export const setPersistence=async()=>{};export const onAuthStateChanged=(a,fn)=>{listener=fn;fn(null)};export const signInWithEmailAndPassword=async()=>{auth.currentUser=user;listener(user)};export const signOut=async()=>{auth.currentUser=null;listener(null)};`;
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.BCI_CHROME?{executablePath:process.env.BCI_CHROME}:{})});try{
 for(const width of [320,390,768,1440]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));let allowed=false,requestCount=0;
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.hostname==='www.gstatic.com')return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:u.pathname.endsWith('firebase-app.js')?firebaseApp:firebaseAuth});
  if(u.origin!==origin)return route.abort();
  if(u.pathname==='/api/management/access')return route.fulfill({status:allowed?200:403,json:allowed?{allowed:true}:{error:'ADMIN_REQUIRED'}});
  if(u.pathname.endsWith('/api/management-summary')){requestCount++;const id=u.pathname.split('/')[1];if(id==='project')return route.fulfill({status:401,json:{error:'SOURCE_AUTH'}});const isMoney=id==='finance';return route.fulfill({json:{source:id,scope:'Simulasi data uji',asOf:new Date().toISOString(),warning:id==='gudang',metrics:[{label:isMoney?'Saldo kas tercatat':'Total tercatat',value:isMoney?200000000:18,kind:isMoney?'money':'count'},{label:'Perlu perhatian',value:4,kind:'count'}],chart:{type:'compare',values:[{label:'Masuk',value:18},{label:'Keluar',value:4}],kind:'count'}}});}
  const f=path.join('public',u.pathname==='/'?'index.html':u.pathname.slice(1));if(!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:''});return route.fulfill({contentType:types[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)});
 });
 await page.goto(origin+'/management.html');await page.locator('#email').fill('manager@example.test');await page.locator('#password').fill('synthetic');await page.locator('#submit').click();await page.locator('#denied').waitFor();assert.equal(requestCount,0,'no data before access');
 allowed=true;await page.locator('#retry-access').click();await page.waitForFunction(()=>document.getElementById('connected').textContent==='6/7'&&!document.getElementById('refresh').disabled);
 assert.equal(await page.locator('.source-card').count(),7);assert.equal(await page.locator('.source-card .status').filter({hasText:'Perlu login'}).count(),1);const over=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>innerWidth+1).map(el=>[el.tagName,el.className,Math.round(el.getBoundingClientRect().right)]));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'overflow '+width+' '+JSON.stringify(over));
 await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));assert.deepEqual(errors,[]);
 if(process.env.BCI_UI_DIR&&[390,1440].includes(width)){fs.mkdirSync(process.env.BCI_UI_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.BCI_UI_DIR,width+'-management.png'),animations:'disabled',fullPage:true});}
 await page.locator('#logout').click();await page.locator('#login').waitFor();assert.equal(await page.locator('.metric').count(),0);await page.close();
 } }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
