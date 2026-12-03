const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');

(async () => {
  const root = path.resolve('extension');
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH, headless: true});
  try {
    const context = await browser.newContext({viewport:{width:1280,height:900}});
    await context.route('https://focusramp.test/**', async route => {
      const file = path.resolve(root, '.' + new URL(route.request().url()).pathname);
      if (!file.startsWith(root + path.sep)) return route.fulfill({status:403,body:''});
      if (path.basename(file) === 'cloud-config.mjs') return route.fulfill({contentType:'text/javascript',body:`export const CLOUD = Object.freeze({supabaseUrl:'https://example.supabase.co/',publishableKey:'sb_publishable_${'A'.repeat(24)}',emailDeliveryEnabled:false});`});
      try {
        const contentType = ({'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'})[path.extname(file)] || 'text/plain';
        await route.fulfill({body:fs.readFileSync(file),contentType});
      } catch {await route.fulfill({status:404,body:''});}
    });
    await context.addInitScript(() => {
      const config = {enabled:false,adult:false,rampEnabled:true,touchDelay:false,slowScroll:false,grayscale:false,scrollCounting:false,sites:['youtube','instagram','reddit'],examDate:'',baseBudget:45,minBudget:15};
      window.__state = {config:JSON.parse(localStorage.getItem('test-config') || 'null') || config,days:{}};
      window.chrome = {
        runtime:{
          onMessage:{addListener:()=>{}},
          sendMessage:async message => {
            if (message.type === 'read') return {ok:true,authenticated:localStorage.getItem('test-signed-in') === '1',...window.__state};
            if (message.type === 'save') {window.__state.config=message.config;localStorage.setItem('test-config',JSON.stringify(message.config));return {ok:true,config:message.config};}
            if (message.type === 'effects-off') {for(const key of ['touchDelay','slowScroll','grayscale','scrollCounting']) window.__state.config[key]=false;return {ok:true};}
            if (message.type === 'content-config') return {ok:true,active:true,preferences:{touchDelay:true,slowScroll:true,grayscale:true,scrollCounting:true},scrolls:0};
            if (message.type === 'scroll-burst') return {ok:true,counted:true,scrolls:1};
            if (message.type === 'legacy-status') return {ok:true,available:false};
            return {ok:true};
          },
          openOptionsPage:()=>{}
        },
        storage:{onChanged:{addListener:()=>{}},local:{get:async()=>({}),set:async()=>{},remove:async()=>{}}},
        permissions:{request:async()=>true,remove:async()=>true}
      };
    });
    const errors = [];
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('https://focusramp.test/options.html');
    await page.locator('#account-title').filter({hasText:'Sign in'}).waitFor();
    assert.equal(await page.locator('#plan').isVisible(),false);
    assert.equal(await page.locator('#sync-google').isVisible(),true);
    assert.equal(await page.locator('#sync-signup').isVisible(),false);
    fs.mkdirSync('artifacts',{recursive:true});
    await page.screenshot({path:path.resolve('artifacts/extension-login-1280.png')});

    const popup = await context.newPage();
    popup.on('pageerror', error => errors.push(error.message));
    await popup.goto('https://focusramp.test/popup.html');
    await popup.locator('#mode').filter({hasText:'Sign in'}).waitFor();
    assert.equal(await popup.locator('#off').isVisible(),false);

    await page.evaluate(async () => {
      localStorage.setItem('test-signed-in','1');
      await new Promise((resolve,reject) => {
        const request=indexedDB.open('focusramp-account',1);
        request.onupgradeneeded=()=>request.result.createObjectStore('tokens');
        request.onerror=()=>reject(request.error);
        request.onsuccess=()=>{
          const db=request.result,tx=db.transaction('tokens','readwrite');
          tx.objectStore('tokens').put({userId:'84c95279-6680-4f90-89f0-857b0a8e98b5',accessToken:'demo',refreshToken:'demo',expiresAt:Date.now()+3600000},'current');
          tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);
        };
      });
    });
    await page.reload();
    await page.locator('#ramp').filter({hasText:'budget'}).waitFor();
    assert.equal(await page.locator('#plan').isVisible(),true);
    for(const width of [1000,390]) {
      await page.setViewportSize({width,height:900});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      await page.screenshot({path:path.resolve(`artifacts/extension-options-${width}.png`),fullPage:true});
    }
    await page.locator('#adult').check();
    await page.locator('#enabled').check();
    await page.locator('#grayscale').check();
    await page.locator('#scrollCounting').check();
    await page.getByRole('button',{name:/Save my plan/}).click();
    await page.locator('#status').filter({hasText:'Plan saved'}).waitFor();
    assert.equal(await page.evaluate(()=>window.__state.config.grayscale),true);

    await popup.reload();
    await popup.locator('#effects-status').filter({hasText:'2 on'}).waitFor();
    await popup.locator('#off').click();
    await popup.locator('#effects-status').filter({hasText:'Off'}).waitFor();

    const feed=await context.newPage();
    feed.on('pageerror', error => errors.push(error.message));
    await feed.goto('https://focusramp.test/popup.html');
    await feed.setContent('<!doctype html><html><body style="height:2200px"><a href="#sample" id="sample">Sample link</a><div style="height:2000px"></div></body></html>');
    await feed.addScriptTag({path:path.resolve('extension/content.js')});
    await feed.waitForFunction(()=>Boolean(document.querySelector('[data-focusramp-pill]')));
    assert.equal(await feed.locator('html').getAttribute('data-focusramp-gray'),'1');
    await feed.locator('[data-focusramp-pill]').evaluate(el=>el.shadowRoot.querySelector('button').click());
    await feed.waitForFunction(()=>!document.querySelector('[data-focusramp-pill]'));
    assert.equal(await feed.locator('html').getAttribute('data-focusramp-gray'),null);
    assert.deepEqual(errors,[]);
    console.log('PASS extension UI: signed-out gate, signed-in responsive plan, save, popup, content pill and grayscale switch.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
