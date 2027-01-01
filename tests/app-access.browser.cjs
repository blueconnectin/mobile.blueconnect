const {chromium}=require(process.env.BCI_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='https://mobile-access.test',types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
const app='export const initializeApp=()=>({});export const deleteApp=async()=>{};';
const auth='const user={getIdToken:async()=> "synthetic-admin"};const state={currentUser:user};export const getAuth=()=>state;export const onAuthStateChanged=(auth,fn)=>fn(user);export const createUserWithEmailAndPassword=async()=>{throw Error("No real writes")};export const setPersistence=async()=>{};export const inMemoryPersistence={};export const signOut=async()=>{};';
const inherited=()=>Object.fromEntries(['project','finance','hr','gudang','payment','administrasi','management'].map(a=>[a,'INHERIT']));
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.BCI_CHROME?{executablePath:process.env.BCI_CHROME}:{})});try{
 for(const width of [320,360,390,768,1024,1440]){
  const page=await browser.newPage({viewport:{width,height:950}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());let enabled=true,authorized=false,writes=0,shortcutsReady=false;
  const staff={uid:'demo-staff',name:'Pegawai Contoh',email:'pegawai@example.test',active:true,revision:1,portalAdmin:false,appPolicies:{...inherited(),project:'OPERATOR',hr:'EMPLOYEE',finance:'DENY',payment:'DENY',administrasi:'DENY',management:'DENY'}};
  const admin={uid:'demo-admin',name:'Admin Contoh',email:'admin@example.test',active:true,revision:1,portalAdmin:true,appPolicies:inherited()};
  const inactive={uid:'demo-disabled',name:'Akun Nonaktif',email:'nonaktif@example.test',active:false,revision:1,portalAdmin:false,appPolicies:inherited()};
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.hostname==='www.gstatic.com')return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:u.pathname.endsWith('firebase-app.js')?app:auth});
   if(u.origin!==origin)return route.abort();
   if(u.pathname.startsWith('/api/admin/')){
    if(!authorized)return route.fulfill({status:403,json:{error:'ADMIN_REQUIRED'}});
    if(route.request().method()==='POST'){
     const b=route.request().postDataJSON();assert.equal(u.pathname,'/api/admin/app-access');assert.equal(b.uid,staff.uid);assert.equal(b.revision,staff.revision);assert.equal(b.confirmed,true);assert.equal(b.policies.gudang,'GUDANG');if(shortcutsReady){assert.equal(b.policies.payment,'DENY');assert.equal(b.policies.administrasi,writes===1?'DENY':'STAF');assert.deepEqual(b.shortcuts,{invoiceApplicant:true,followup:true,administrasiPublic:writes===1,topology:false,partner:false,saleskit:false,starliteBilling:true});staff.shortcuts=b.shortcuts;}else assert.deepEqual(b.provision,{hr:{nip:'BCI-2026-0001'},gudang:{nip:''}});writes++;staff.appPolicies=b.policies;staff.revision++;return route.fulfill({json:{success:true}});
    }
    return route.fulfill({json:u.pathname.endsWith('/users')?{users:[staff,admin,inactive],requests:[],policyReady:enabled,profileProvisionReady:enabled,shortcutReady:shortcutsReady}:{events:[]}});
   }
   const f=path.join('public',u.pathname.slice(1));return fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({contentType:types[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)}):route.fulfill({status:404,body:''});
  });
  await page.goto(origin+'/admin.html');await page.waitForFunction(()=>document.getElementById('message').textContent.includes('ADMIN_REQUIRED'));assert.equal(await page.locator('#access-center').isVisible(),false);
  authorized=true;enabled=false;await page.reload();await page.locator('.user-row-button').first().click();await page.locator('#policy-unavailable').waitFor();assert.equal(await page.locator('#access-form').isVisible(),false);
  enabled=true;await page.reload();await page.locator('.user-row-button').first().waitFor();
  assert.equal(await page.locator('#total-users').innerText(),'3');assert.equal(await page.locator('#active-users').innerText(),'2');assert.equal(await page.locator('#inactive-users').innerText(),'1');
  await page.locator('#user-search').fill('pegawai@example.test');assert.equal(await page.locator('.user-row-button').count(),1);await page.locator('#user-search').fill('');
  await page.locator('[data-filter=inactive]').click();assert.equal(await page.locator('.user-row-button').count(),1);assert.equal(await page.locator('.user-row-button').getAttribute('data-uid'),inactive.uid);await page.locator('[data-filter=all]').click();
  await page.locator('.user-row-button').first().click();await page.locator('#access-form').waitFor();
  assert.equal(await page.locator('#access-user').inputValue(),staff.uid);
  assert.equal(await page.locator('#policy-hr').inputValue(),'EMPLOYEE');
  assert.equal(await page.locator('#policy-finance option[value=ADMIN]').count(),0);
  assert.equal(await page.locator('#policy-project option[value=ADMIN]').count(),1);
  assert.equal(await page.locator('#policy-finance').inputValue(),'DENY');
  assert.equal(await page.locator('#access-policy-grid select').count(),7);
  if(width<950)await page.locator('#back-list').click();await page.locator('.user-row-button[data-uid=demo-admin]').click();assert.equal(await page.locator('#policy-finance option[value=ADMIN]').count(),1);
  if(width<950)await page.locator('#back-list').click();await page.locator('.user-row-button[data-uid=demo-disabled]').click();assert(await page.locator('#policy-hr').isDisabled());assert(await page.locator('#access-save').isDisabled());
  if(width<950)await page.locator('#back-list').click();await page.locator('.user-row-button[data-uid=demo-staff]').click();await page.locator('#policy-gudang').selectOption('GUDANG');await page.locator('#access-reset').click();assert.equal(await page.locator('#policy-gudang').inputValue(),'INHERIT');
  await page.locator('#policy-gudang').selectOption('GUDANG');
  await page.locator('#provision-hr').check();await page.locator('#provision-nip-hr').fill('BCI-2026-0001');await page.locator('#provision-gudang').check();
  assert.equal(await page.locator('#count-assigned').innerText(),'3');assert.equal(await page.locator('#count-blocked').innerText(),'4');assert.equal(await page.locator('#count-inherit').innerText(),'0');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'overflow '+width);
  for(const control of await page.locator('#access-form select:visible,#access-save,#access-reset').all()){const box=await control.boundingBox();assert(box&&box.height>=44&&box.width>=44);}
  for(const row of await page.locator('.access-policy-card').all()){const label=await row.locator('label').boundingBox(),select=await row.locator('select').boundingBox(),box=await row.boundingBox();assert(label&&select&&box);assert(label.x+label.width<=select.x+1,'role select beside label '+width);assert(Math.abs((label.y+label.height/2)-(select.y+select.height/2))<=2,'label and role centered '+width+' '+JSON.stringify({label,select,box}));assert(box.height<=78,'compact row '+width);}
  if(process.env.BCI_UI_DIR&&[390,768,1440].includes(width)){fs.mkdirSync(process.env.BCI_UI_DIR,{recursive:true});await page.locator('#access-center').screenshot({path:path.join(process.env.BCI_UI_DIR,width+'-access-center.png'),animations:'disabled'});}
  await page.locator('#access-save').click();await page.waitForFunction(()=>document.getElementById('access-feedback').textContent.includes('Izin pembuatan profil disiapkan'));
  assert.equal(writes,1);assert.equal(await page.locator('#policy-gudang').inputValue(),'GUDANG');
  if(width<950)await page.locator('#back-list').click();await page.locator('#user-search').fill('tidak-ada');assert.equal(await page.locator('#list-empty').isVisible(),true);await page.locator('#user-search').fill('');
  await page.locator('#add-user').click();assert.equal(await page.locator('#create-dialog').isVisible(),true);await page.locator('#user-password').fill('synthetic-password');await page.locator('#close-create').click();assert.equal(await page.locator('#user-password').inputValue(),'');assert.equal(writes,1);
  shortcutsReady=true;staff.shortcuts={invoiceApplicant:false,followup:false,administrasiPublic:true,topology:false,partner:false,saleskit:false,starliteBilling:false};await page.reload();await page.locator('.user-row-button[data-uid=demo-staff]').click();await page.locator('#shortcut-access').waitFor();assert.equal(await page.locator('#shortcut-grid select').count(),5);
  assert.equal(await page.locator('#policy-payment option[value=PEMOHON]').count(),1);assert.equal(await page.locator('#policy-administrasi option[value=PUBLIK]').count(),1);assert.equal(await page.locator('#policy-administrasi').inputValue(),'PUBLIK','existing public permission preserved');assert.equal(await page.locator('#shortcut-administrasiPublic').count(),0);
  await page.locator('#policy-payment').selectOption('PEMOHON');await page.locator('#shortcut-followup').selectOption('true');await page.locator('#shortcut-starliteBilling').selectOption('true');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'shortcut admin overflow '+width);
  for(const select of await page.locator('#shortcut-grid select').all()){const box=await select.boundingBox();assert(box&&box.height>=44);}
  if(process.env.BCI_UI_DIR&&[390,768,1440].includes(width))await page.locator('#access-center').screenshot({path:path.join(process.env.BCI_UI_DIR,width+'-shortcut-access.png'),animations:'disabled'});
  await page.locator('#access-save').click();await page.waitForFunction(()=>document.getElementById('access-feedback').textContent.includes('Hak akses berhasil disimpan'));assert.equal(writes,2);assert.equal(await page.locator('#policy-payment').inputValue(),'PEMOHON');assert.equal(await page.locator('#shortcut-followup').inputValue(),'true');assert.equal(await page.locator('#policy-administrasi').inputValue(),'PUBLIK');
  await page.locator('#policy-administrasi').selectOption('STAF');await page.locator('#access-save').click();await page.waitForFunction(()=>document.getElementById('access-feedback').textContent.includes('Hak akses berhasil disimpan'));assert.equal(writes,3);assert.equal(await page.locator('#policy-administrasi').inputValue(),'STAF');
  assert.deepEqual(errors,[]);await page.close();console.log('PASS per-user access '+width);
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
