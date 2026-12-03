const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');

(async () => {
  const root = path.resolve('extension');
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH, headless: true});
  try {
    const context = await browser.newContext({viewport: {width: 1280, height: 800}, deviceScaleFactor: 1});
    await context.route('https://focusramp.test/**', async route => {
      const file = path.resolve(root, '.' + new URL(route.request().url()).pathname);
      if (!file.startsWith(root + path.sep)) return route.fulfill({status: 403, body: ''});
      if (path.basename(file) === 'cloud-config.mjs') return route.fulfill({contentType:'text/javascript',body:`export const CLOUD = Object.freeze({supabaseUrl:'https://example.supabase.co/',publishableKey:'sb_publishable_${'A'.repeat(24)}',emailDeliveryEnabled:false});`});
      try {
        const contentType = ({'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png'})[path.extname(file)] || 'text/plain';
        await route.fulfill({body: fs.readFileSync(file), contentType});
      } catch { await route.fulfill({status: 404, body: ''}); }
    });
    await context.addInitScript(() => {
      const config = {enabled: false, adult: false, rampEnabled: true, touchDelay: false, slowScroll: false, grayscale: false, scrollCounting: false, sites: ['youtube', 'instagram', 'reddit'], examDate: '', baseBudget: 45, minBudget: 15};
      window.chrome = {runtime: {sendMessage: async message => message.type === 'read' ? {ok: true, authenticated: localStorage.getItem('demo-signedin') === '1', config, days: {}} : {ok: true}}, storage: {local: {get: async () => ({}), remove: async () => {}}, onChanged: {addListener: () => {}}}};
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('https://focusramp.test/options.html');
    await page.locator('#account-title').filter({hasText: 'Sign in'}).waitFor();
    assert.equal(await page.locator('#plan').isVisible(), false);
    const out = path.resolve(root, 'store-assets', 'screenshot-login-1280x800.png');
    fs.mkdirSync(path.dirname(out), {recursive: true});
    await page.screenshot({path: out, fullPage: false});
    await page.evaluate(async () => {
      localStorage.setItem('demo-signedin', '1');
      await new Promise((resolve, reject) => {
        const request = indexedDB.open('focusramp-account', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('tokens');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result, tx = db.transaction('tokens', 'readwrite');
          tx.objectStore('tokens').put({userId:'84c95279-6680-4f90-89f0-857b0a8e98b5',accessToken:'demo',refreshToken:'demo',expiresAt:Date.now()+3600000}, 'current');
          tx.oncomplete = () => {db.close();resolve();}; tx.onerror = () => reject(tx.error);
        };
      });
    });
    await page.reload();
    await page.locator('#ramp').filter({hasText: 'budget'}).waitFor();
    assert.equal(await page.locator('#plan').isVisible(), true);
    await page.setViewportSize({width:390,height:800});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.setViewportSize({width:1280,height:800});
    const planOut = path.resolve(root, 'store-assets', 'screenshot-plan-1280x800.png');
    await page.screenshot({path: planOut, fullPage: false});
    assert.deepEqual(errors, []);
    console.log(out, planOut);
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
