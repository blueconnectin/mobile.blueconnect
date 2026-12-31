const {chromium}=require(process.env.BCI_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='https://mobile-admin.test',types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.ico':'image/x-icon'};
const app='export const initializeApp=()=>({});export const deleteApp=async()=>{};';
const auth=`const user={getIdToken:async()=> 'test-token'};const state={currentUser:user};export const getAuth=()=>state;export const onAuthStateChanged=(auth,fn)=>fn(user);export const createUserWithEmailAndPassword=async()=>{throw Error('No writes')};export const setPersistence=async()=>{};export const inMemoryPersistence={};export const signOut=async()=>{};`;
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.BCI_CHROME?{executablePath:process.env.BCI_CHROME}:{})});try{
 for(const width of [360,390,768,1024,1440]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];let authorized=false,writes=0;page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
 const u=new URL(route.request().url());if(u.hostname==='www.gstatic.com')return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:u.pathname.endsWith('firebase-app.js')?app:auth});
 if(u.origin!==origin)return route.abort();
 if(u.pathname.startsWith('/api/admin/')){
 if(route.request().method()!=='GET'){writes++;return route.fulfill({status:400,json:{error:'NO_WRITES'}})}
 if(!authorized)return route.fulfill({status:403,json:{error:'ADMIN_REQUIRED'}});
 return route.fulfill({json:u.pathname.endsWith('/users')?{users:[{uid:'u1',name:'Nama Pegawai Sangat Panjang untuk Pengujian Tata Letak',email:'nama.pegawai.sangat.panjang@example.test',active:true,project_user_id:'synthetic-project-12345678901234567890'},{uid:'u2',name:'Akun Uji',email:'uji@example.test',active:false}],requests:[{id:'r1',application:'project',uid:'u1',mode:'link',legacy_id:'ID-SIMULASI-PANJANG-1234567890',requested_role:'OPERATOR'}]}:{events:[{created_at:'2026-12-30',action:'Uji',target_uid:'synthetic-u1'}]}})
 }
 const f=path.join('public',u.pathname.slice(1));return fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({contentType:types[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)}):route.fulfill({status:404,body:''})
 });
 await page.goto(origin+'/admin.html');await page.waitForFunction(()=>document.getElementById('message').textContent.includes('ADMIN_REQUIRED'));assert.equal(await page.locator('#admin-content').isVisible(),false);
 authorized=true;await page.reload();await page.locator('#users article').first().waitFor();assert.equal(await page.locator('#users article').count(),2);
 await page.locator('#add-user').click();await page.locator('#create-mode').selectOption('existing');assert.equal(await page.locator('#uid-field').isVisible(),true);assert.equal(await page.locator('#password-field').isVisible(),false);await page.locator('#create-mode').selectOption('new');assert.equal(await page.locator('#password-field').isVisible(),true);
 await page.locator('#new-project').check();assert.equal(await page.locator('#new-role-field').isVisible(),true);await page.locator('#new-project').uncheck();
 await page.locator('#close-create').click();await page.locator('[data-view=connections]').click();assert.equal(await page.locator('#link-form').isVisible(),true);assert.equal(await page.locator('#requests article').count(),1);await page.locator('[data-view=history]').click();assert.equal(await page.locator('#audit p').isVisible(),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'admin overflow '+width);
 await page.locator('[data-view=directory]').click();const overflow=await page.locator('#users article').evaluateAll(es=>es.map(e=>e.scrollWidth-e.clientWidth));assert.ok(overflow.every(v=>v<3),'long user card overflow '+width+' '+overflow);
 assert.equal(writes,0);assert.deepEqual(errors,[]);
 if(process.env.BCI_UI_DIR&&[390,768,1440].includes(width)){fs.mkdirSync(process.env.BCI_UI_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.BCI_UI_DIR,width+'-admin.png'),fullPage:true,animations:'disabled'});}
 await page.close();console.log('PASS central admin '+width)
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
