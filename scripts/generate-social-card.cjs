const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
 try{const page=await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
 await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#e9f2e4;color:#173e30;font-family:Segoe UI,sans-serif;overflow:hidden}.frame{position:absolute;inset:24px;border:1px solid #b9d0b3;border-radius:28px}.brand{position:absolute;left:78px;top:70px;font-size:32px;font-weight:800;letter-spacing:-.05em}.brand span{display:inline-grid;place-items:center;width:35px;height:35px;border-radius:9px;background:#1b5339;color:white;margin-right:10px}h1{position:absolute;left:78px;top:170px;font-size:72px;line-height:1.06;letter-spacing:-.065em;margin:0;max-width:750px}.accent{color:#80ae74}p{position:absolute;left:80px;bottom:65px;font-size:23px;color:#4e6d59}.circle{position:absolute;width:600px;height:600px;border:96px solid #c8e0c1;border-radius:50%;right:-200px;top:-230px}.dot{position:absolute;width:170px;height:170px;border-radius:50%;background:#b6d2aa;right:54px;bottom:65px}</style></head><body><div class="circle"></div><div class="dot"></div><div class="frame"></div><div class="brand"><span>◫</span> FocusRamp</div><h1>Less scrolling.<br>More of your<br><span class="accent">next chapter.</span></h1><p>Free focus tools for adult students · Local by design</p></body></html>`);
 await page.screenshot({path:path.resolve('dist/landing-assets/social-card.png')});
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
