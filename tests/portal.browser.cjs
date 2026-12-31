const {chromium}=require(process.env.BCI_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base='https://mobile.test',types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BCI_CHROME?{executablePath:process.env.BCI_CHROME}:{})});
 try{for(const width of [320,360,390,768,1024,1440]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.context().route('**/*',route=>{
   const u=new URL(route.request().url());if(u.hostname==='www.gstatic.com')return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:u.pathname.endsWith('firebase-app.js')?'export const initializeApp=()=>({})':'export const getAuth=()=>({currentUser:null}),onAuthStateChanged=(a,fn)=>fn(null),signInWithEmailAndPassword=()=>{},setPersistence=()=>{},browserSessionPersistence={},signOut=()=>{},sendPasswordResetEmail=()=>{}'});if(u.href==='https://starliteindonesia.com/payment-billing/confirmation-payment')return route.fulfill({contentType:'text/html',body:'<title>Simulasi Konfirmasi Pembayaran</title><h1>Konfirmasi Pembayaran</h1>'});if(u.origin!==base)return route.abort();
   if(u.pathname==='/management.html'||/^\/(invoice|project|finance|gudang|hr|administrasi|followup)\/$/.test(u.pathname))return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Simulasi navigasi</title><h1>Simulasi aplikasi</h1>'});
   const f=path.join('public',u.pathname==='/'?'index.html':u.pathname.slice(1));if(!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:''});return route.fulfill({contentType:types[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)});
  });
  await page.goto(base);await page.locator('main').waitFor();await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  assert.equal(await page.locator('.app').count(),12);assert.equal(await page.locator('#central-account').evaluate(e=>e.getBoundingClientRect().height>=44),true);assert.equal(await page.locator(':root').evaluate(e=>getComputedStyle(e).getPropertyValue('--bci-hit').trim()),'44px');assert.equal(await page.locator('#central-account').getAttribute('href'),'/account.html');assert.equal(await page.locator('#central-account').evaluate(e=>getComputedStyle(e).color),'rgb(22, 61, 121)','primary account button remains legible');
  assert.equal(await page.locator('a[href="/project/"]').count(),1);
  const pay=page.locator('.external-section a[href="https://starliteindonesia.com/payment-billing/confirmation-payment"]');
  assert.equal(await pay.count(),1);assert.equal(await pay.getAttribute('target'),'_blank');assert.equal(await pay.getAttribute('rel'),'noopener noreferrer');assert.equal(await pay.innerText(),'Starlite Payment Billing');
  assert.equal(await page.locator('.external-section .app').count(),4);
  const popupWait=page.waitForEvent('popup');await pay.click();const popup=await popupWait;await popup.waitForURL('https://starliteindonesia.com/payment-billing/confirmation-payment');await popup.getByRole('heading',{name:'Konfirmasi Pembayaran'}).waitFor();assert.equal(popup.url(),'https://starliteindonesia.com/payment-billing/confirmation-payment');await popup.close();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'overflow at '+width);
  for(const app of await page.locator('.app:visible').all()){const box=await app.boundingBox();assert(box&&box.width>=44&&box.height>=44);}
  assert.deepEqual(errors,[]);
  if(process.env.BCI_UI_DIR&&[390,768,1024,1440].includes(width)){fs.mkdirSync(process.env.BCI_UI_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.BCI_UI_DIR,width+'-portal.png'),animations:'disabled',fullPage:true});}
  assert.equal(await page.locator('.legacy-section').getAttribute('open'),null); for(const app of ['invoice','project','finance','gudang','hr','administrasi','followup']){
   if(['project','finance','gudang','hr'].includes(app)&&!await page.locator('.legacy-section').evaluate(x=>x.open))await page.locator('.legacy-section summary').click();
   await page.locator('a[href="/'+app+'/"]').click();await page.getByRole('heading',{name:'Simulasi aplikasi'}).waitFor();assert.equal(new URL(page.url()).pathname,'/'+app+'/');await page.goBack();
  }
  if(!await page.locator('.legacy-section').evaluate(x=>x.open))await page.locator('.legacy-section summary').click();await page.locator('.app[href="/management.html"]').click();await page.getByRole('heading',{name:'Simulasi aplikasi'}).waitFor();assert.equal(new URL(page.url()).pathname,'/management.html');
  await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
