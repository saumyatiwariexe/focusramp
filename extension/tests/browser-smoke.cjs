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
   args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`]
 });
 try{
  const worker=context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  const id=new URL(worker.url()).host;
  const page=await context.newPage(); const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`chrome-extension://${id}/options.html`);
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
  await target.locator('#continue').click();
  await target.waitForURL('https://www.reddit.com/',{waitUntil:'commit'}).catch(error=>{if(target.url()!=='https://www.reddit.com/')throw error;});
  const storage=await worker.evaluate(()=>chrome.storage.local.get(null));
  const day=Object.values(storage.days)[0];
  assert.equal(day.attempted,1);assert.equal(day.continued,1);assert.equal(day.grantedMinutes,1);
  const rules=await worker.evaluate(()=>chrome.declarativeNetRequest.getSessionRules());assert.equal(rules.length,1);
  const second=await context.newPage();await second.goto('https://www.instagram.com/').catch(()=>{});
  await second.waitForURL(`chrome-extension://${id}/pause.html?site=instagram`);
  await second.locator('#budget').filter({hasText:'suggested budget'}).waitFor();
  await second.locator('#leave').click();await second.waitForURL(url=>url.href.startsWith('chrome://newtab/')||url.href.startsWith('chrome://new-tab-page/'),{waitUntil:'commit'});
  await page.reload();await page.locator('#ramp').filter({hasText:'budget'}).waitFor();
  await page.screenshot({path:path.join(extension,'tests','options-desktop.png'),fullPage:true});
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.join(extension,'tests','options-mobile.png'),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  page.on('dialog',dialog=>dialog.accept());await page.locator('#delete').click();
  await page.locator('#status').filter({hasText:'All local data deleted'}).waitFor();
  assert.deepEqual(await worker.evaluate(()=>chrome.storage.local.get(null)),{});
  assert.deepEqual(await worker.evaluate(()=>chrome.declarativeNetRequest.getDynamicRules()),[]);
  assert.deepEqual(await worker.evaluate(()=>chrome.declarativeNetRequest.getSessionRules()),[]);
  assert.deepEqual(errors,[]);
  console.log('PASS real Chromium extension: default off, opt-in save, network redirect, 10s pause, reload deduplication, tab allowance/continue, second-tab leave, desktop/mobile rendering, deletion and rule cleanup.');
 }finally{await context.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
