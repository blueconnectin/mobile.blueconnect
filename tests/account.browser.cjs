const {chromium}=require(process.env.BCI_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='https://mobile.test',types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
const firebaseApp='export const initializeApp=()=>({});';
const firebaseAuth=`let listener;const user={uid:'demo',email:'user@example.test',getIdToken:async()=> 'fake'};const auth={currentUser:sessionStorage.getItem('mock-auth')?user:null};export const getAuth=()=>auth;export const browserSessionPersistence={};export const setPersistence=async()=>{};export const onAuthStateChanged=(a,fn)=>{listener=fn;fn(auth.currentUser)};export const signInWithEmailAndPassword=async()=>{auth.currentUser=user;sessionStorage.setItem('mock-auth','1');listener(user)};export const signOut=async()=>{sessionStorage.removeItem('mock-auth');auth.currentUser=null;listener(null)};export const sendPasswordResetEmail=async()=>{};`;
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.BCI_CHROME?{executablePath:process.env.BCI_CHROME}:{})});try{for(const width of [320,390,768,1440]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));let portal=false,management=true,enabled=false,exchanges=0,logout=0,accessChecks=0,delayAccess=false;
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.hostname==='www.gstatic.com')return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:u.pathname.endsWith('firebase-app.js')?firebaseApp:firebaseAuth});
  if(u.origin!==origin)return route.abort();
  if(u.pathname==='/api/account/access'){accessChecks++;if(delayAccess)await new Promise(r=>setTimeout(r,400));return route.fulfill({json:{uid:'demo',member:portal,management,admin:portal,project:portal,projectSso:portal&&enabled,unavailable:false}});}
  if(u.pathname==='/api/me'||u.pathname==='/api/management/access')throw Error('Redundant legacy access request');
  if(u.pathname==='/project/api/rpc'){const body=route.request().postDataJSON();if(body.method==='logoutSession'){logout++;return route.fulfill({json:{ok:true,result:{success:true}}});}exchanges++;assert.equal(body.method,'loginWithPortal');return route.fulfill({json:{ok:true,result:{success:true,token:'native-fake',user:{userId:'linked',role:'ADMIN'}}}});}
  if(u.pathname==='/project/')return route.fulfill({contentType:'text/html',body:'<h1>Simulasi Project</h1>'});
  if(u.pathname==='/management.html')return route.fulfill({contentType:'text/html',body:'<h1>Simulasi Manajemen</h1>'});
  const f=path.join('public',u.pathname==='/'?'index.html':u.pathname.slice(1));if(!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:''});return route.fulfill({contentType:types[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)});
 });
 await page.goto(origin);await page.locator('#central-account').click();await page.locator('#login').waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'login overflow '+width);
 if(process.env.BCI_UI_DIR&&[390,1440].includes(width)){fs.mkdirSync(process.env.BCI_UI_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.BCI_UI_DIR,width+'-account-login.png'),fullPage:true,animations:'disabled'});}
 await page.locator('#email').fill('user@example.test');await page.locator('#reset-password').click();await page.locator('#login-message.success').waitFor();await page.locator('#password').fill('synthetic');await page.locator('#submit').click();await page.locator('#management-link').waitFor();
 assert.equal(await page.locator('#project-link').isVisible(),false);assert.equal(await page.locator('#admin-link').isVisible(),false);
 portal=true;await page.locator('#retry-access').click();await page.locator('#project-link').waitFor();assert.match(await page.locator('#project-note').innerText(),/terpisah/);
 await page.locator('#project-link').click();await page.getByRole('heading',{name:'Simulasi Project'}).waitFor();assert.equal(exchanges,0);
 enabled=true;await page.goto(origin+'/account.html');await page.waitForFunction(()=>document.getElementById('project-note').textContent.includes('Terhubung'));
 if(process.env.BCI_UI_DIR&&[390,1440].includes(width))await page.screenshot({path:path.join(process.env.BCI_UI_DIR,width+'-account-authorized.png'),fullPage:true,animations:'disabled'});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'account overflow '+width);
 const checks=accessChecks;await page.locator('#project-link').click();await page.getByRole('heading',{name:'Simulasi Project'}).waitFor();assert.equal(exchanges,1);assert.equal(accessChecks,checks,'Project click has no duplicated authorization preflight');assert.equal(await page.evaluate(()=>localStorage.getItem('MOBILE_PROJECT_SESSION_TOKEN')),'native-fake');
 delayAccess=true;await page.goto(origin);await page.waitForFunction(()=>document.getElementById('central-account').textContent.includes('Akun BCI')&&!document.getElementById('central-account').textContent.includes('Masuk'));await page.locator('a[href="/project/"]').click();await page.getByRole('heading',{name:'Simulasi Project'}).waitFor();assert.equal(exchanges,2,'Click during access check still opens SSO instead of racing to manual login');delayAccess=false;
 await page.goto(origin+'/account.html');await page.locator('#management-link').waitFor();await page.locator('#logout').click();await page.locator('#login').waitFor();assert.equal(logout,1);assert.equal(await page.evaluate(()=>localStorage.getItem('MOBILE_PROJECT_SESSION_TOKEN')),null);
 assert.deepEqual(errors,[]);await page.close();
 }}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
