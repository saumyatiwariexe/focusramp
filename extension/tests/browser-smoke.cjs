// Run manually with PLAYWRIGHT_MODULE pointing to a locally installed playwright-core.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const extension=path.resolve(__dirname,'..');
 const context=await chromium.launchPersistentContext(path.join(extension,'.browser-profile',String(Date.now())),{
   executablePath:process.env.CHROMIUM_PATH,
   channel:process.env.CHROMIUM_PATH ? undefined : 'chromium',headless:true,
   args:['--enable-extensions',`--disable-extensions-except=${extension}`,`--load-extension=${extension}`]
 });
 try{
  const worker=context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  const id=new URL(worker.url()).host;
  const userId='84c95279-6680-4f90-89f0-857b0a8e98b5';
  const page=await context.newPage(); const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`chrome-extension://${id}/options.html`);
  await page.locator('#account-title').filter({hasText:'Sign in'}).waitFor();
  assert.equal(await page.locator('#plan').isVisible(),false);
  // This is a local intervention smoke fixture, not an authentication test.
  // Seed a prior saved session to exercise offline use without a live project.
  await page.evaluate(async userId=>{
    await new Promise((resolve,reject)=>{
      const request=indexedDB.open('focusramp-account',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('tokens');
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{const db=request.result,tx=db.transaction('tokens','readwrite');tx.objectStore('tokens').put({userId,accessToken:'fixture',refreshToken:'fixture',expiresAt:Date.now()+3600000},'current');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};
    });
  },userId);
  await page.evaluate(()=>chrome.runtime.sendMessage({type:'account-changed'}));
  await page.reload();
  await page.locator('#ramp').filter({hasText:'budget'}).waitFor();
  assert.equal(await page.locator('#enabled').isChecked(),false);
  await page.locator('#adult').check();await page.locator('#enabled').check();
  await page.getByRole('button',{name:'Save my plan'}).click();
  await page.locator('#status').filter({hasText:'Plan saved'}).waitFor();
  const target=await context.newPage(); target.on('pageerror',e=>errors.push(e.message));
  await target.goto('https://www.reddit.com/').catch(e=>{if(!e.message.includes('ERR_BLOCKED_BY_CLIENT')&&!e.message.includes('ERR_ABORTED'))throw e;});
  await target.waitForURL(`chrome-extension://${id}/pause.html?site=reddit`);
  await target.locator('#budget').filter({hasText:'suggested budget'}).waitFor();
  assert.equal(await target.locator('#continue').isDisabled(),true);
  await target.reload();
  await target.locator('#continue').waitFor();
  await target.locator('#continue').waitFor({state:'visible'});
  await target.waitForFunction(()=>!document.getElementById('continue').disabled);
  await target.locator('#minutes').selectOption('1');
  // Serve harmless content at the allowed destination so external network errors
  // cannot hide whether an already-open tab is interrupted by the real alarm.
  await target.route('https://www.reddit.com/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><body><h1>Allowed website test fixture</h1></body></html>'}));
  const allowanceStarted=Date.now();
  await target.locator('#continue').click();
  await target.waitForURL('https://www.reddit.com/',{waitUntil:'commit'}).catch(error=>{if(target.url()!=='https://www.reddit.com/')throw error;});
  await target.getByRole('heading',{name:'Allowed website test fixture'}).waitFor();
  const storage=await worker.evaluate(()=>chrome.storage.local.get(null));
  const day=Object.values(storage[`user:${userId}`].days)[0];
  assert.equal(day.attempted,1);assert.equal(day.continued,1);assert.equal(day.grantedMinutes,1);
  const rules=await worker.evaluate(()=>chrome.declarativeNetRequest.getSessionRules());assert.equal(rules.length,1);
  const unrelated=await context.newPage();await unrelated.goto('about:blank');
  console.log('Waiting for the real one-minute allowance alarm; no reload or simulated clock.');
  await target.waitForURL(`chrome-extension://${id}/pause.html?site=reddit&reason=expired`,{timeout:90000,waitUntil:'domcontentloaded'});
  assert.ok(Date.now()-allowanceStarted>=59000,'The real allowance must last approximately one minute');
  assert.match(await target.locator('#intro').innerText(),/time.*up/i);
  await target.locator('#budget').filter({hasText:'suggested budget'}).waitFor();
  assert.equal(await target.locator('#continue').isDisabled(),true,'Expiry must start a fresh pause');
  await target.screenshot({path:path.join(extension,'tests','allowance-expired.png'),fullPage:true});
  assert.equal(unrelated.url(),'about:blank','Unrelated tabs must not be redirected');
  assert.deepEqual(await worker.evaluate(()=>chrome.declarativeNetRequest.getSessionRules()),[]);
  const expiredStorage=await worker.evaluate(()=>chrome.storage.local.get(null));
  const expiredDay=Object.values(expiredStorage[`user:${userId}`].days)[0];assert.equal(expiredDay.attempted,2);assert.equal(expiredDay.continued,1);
  console.log('PASS real one-minute alarm redirected the existing tab back to a fresh pause without navigation.');
  const second=await context.newPage();await second.goto('https://www.instagram.com/').catch(()=>{});
  await second.waitForURL(`chrome-extension://${id}/pause.html?site=instagram`);
  await second.locator('#budget').filter({hasText:'suggested budget'}).waitFor();
  await second.locator('#leave').click();await second.waitForURL(url=>url.href.startsWith('chrome://newtab/')||url.href.startsWith('chrome://new-tab-page/'),{waitUntil:'commit'});
  await page.reload();await page.locator('#ramp').filter({hasText:'budget'}).waitFor();
  await page.screenshot({path:path.join(extension,'tests','options-desktop.png'),fullPage:true});
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.join(extension,'tests','options-mobile.png'),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  page.on('dialog',dialog=>dialog.accept());await page.locator('#delete').click();
  await page.locator('#account-title').filter({hasText:'Sign in'}).waitFor();
  assert.equal((await worker.evaluate(()=>chrome.storage.local.get(null)))[`user:${userId}`],undefined);
  assert.deepEqual(await worker.evaluate(()=>chrome.declarativeNetRequest.getDynamicRules()),[]);
  assert.deepEqual(await worker.evaluate(()=>chrome.declarativeNetRequest.getSessionRules()),[]);
  assert.deepEqual(errors,[]);
  console.log('PASS real Chromium extension: default off, opt-in save, network redirect, 10s pause, reload deduplication, tab allowance/continue, real one-minute expiry interrupts existing tab, unrelated tab unaffected, fresh expiry pause, second-tab leave, desktop/mobile rendering, deletion and rule cleanup.');
 }finally{await context.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
