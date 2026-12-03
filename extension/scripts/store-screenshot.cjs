const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const path = require('node:path');
const fs = require('node:fs');

(async () => {
  const root = path.resolve('extension');
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH, headless: true});
  try {
    const context = await browser.newContext({viewport: {width: 1280, height: 800}, deviceScaleFactor: 1});
    await context.route('https://focusramp.test/**', async route => {
      const file = path.resolve(root, '.' + new URL(route.request().url()).pathname);
      if (!file.startsWith(root + path.sep)) return route.fulfill({status: 403, body: ''});
      try {
        const contentType = ({'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png'})[path.extname(file)] || 'text/plain';
        await route.fulfill({body: fs.readFileSync(file), contentType});
      } catch { await route.fulfill({status: 404, body: ''}); }
    });
    await context.addInitScript(() => {
      const config = {enabled: false, adult: false, rampEnabled: true, touchDelay: false, slowScroll: false, grayscale: false, scrollCounting: false, sites: ['youtube', 'instagram', 'reddit'], examDate: '', baseBudget: 45, minBudget: 15};
      window.chrome = {runtime: {sendMessage: async message => message.type === 'read' ? {ok: true, config, days: {}} : {ok: true}}, storage: {local: {get: async () => ({}), remove: async () => {}}, onChanged: {addListener: () => {}}}};
    });
    const page = await context.newPage();
    await page.goto('https://focusramp.test/options.html');
    await page.locator('#ramp').filter({hasText: 'budget'}).waitFor();
    const out = path.resolve(root, 'store-assets', 'screenshot-options-1280x800.png');
    fs.mkdirSync(path.dirname(out), {recursive: true});
    await page.screenshot({path: out, fullPage: false});
    console.log(out);
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
