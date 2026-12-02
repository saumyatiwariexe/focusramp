const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const path=require('node:path');const fs=require('node:fs');const assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve('dist');
 const server=require('node:http').createServer((req,res)=>{
  const requested=path.resolve(root,'.'+(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));
  if(!requested.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(requested,(error,data)=>{if(error){res.writeHead(404).end();return;}res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml'})[path.extname(requested)]||'application/octet-stream');res.end(data);});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-proxy-server','--proxy-bypass-list=<-loopback>']});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:1080},acceptDownloads:true});
  await context.route('https://focusramp.test/**',async route=>{const url=new URL(route.request().url());const requested=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!requested.startsWith(root+path.sep))return route.fulfill({status:403,body:''});try{const body=fs.readFileSync(requested);await route.fulfill({status:200,body,contentType:({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.ttf':'font/ttf','.png':'image/png'})[path.extname(requested)]||'application/octet-stream'});}catch{return route.fulfill({status:404,body:''});}});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('https://focusramp.test/app.html');
  fs.mkdirSync(path.resolve('artifacts'),{recursive:true});
  assert.equal(await page.evaluate(()=>localStorage.getItem('focusramp.web.v1')),null,'A new profile must not contain seeded activity');
  for(const id of ['stats-total-minutes','stats-total-sessions','stats-streak','stats-active-days'])assert.equal(await page.locator(`#${id}`).innerText(),'0',`${id} must start empty`);
  await page.screenshot({path:path.resolve('artifacts/web-empty-desktop.png'),fullPage:true});
  await page.locator('#setup-plan').click();
  await page.locator('#exam-name').fill('Semester finals');
  const date=new Date();date.setDate(date.getDate()+7);const exam=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  await page.locator('#exam-date').fill(exam);await page.locator('#adult-consent').check();
  await page.getByRole('button',{name:'Save my plan'}).click();
  await page.locator('#budget-value').filter({hasText:'30 min'}).waitFor();
  await page.locator('#focus-task').fill('Revise chapter 3');await page.locator('#start-session').click();
  const end=await page.evaluate(()=>JSON.parse(localStorage.getItem('focusramp.web.v1')).activeSession.end);
  await page.reload();await page.locator('#end-session').waitFor();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('focusramp.web.v1')).activeSession.end),end);
  await page.locator('#end-session').click();assert.equal(await page.locator('#sessions-completed').innerText(),'0');
  await page.locator('a.nav-link[data-view=tools]').click();
  await page.locator('#try-pause').click();assert.equal(await page.locator('#continue-pause').isDisabled(),true);
  await page.locator('#leave-pause').click();assert.equal(await page.locator('#pauses-left').innerText(),'1');
  await page.locator('#try-pause').click();await page.waitForFunction(()=>!document.getElementById('continue-pause').disabled);
  await page.locator('#continue-pause').click();assert.equal(await page.locator('#pauses-tried').innerText(),'2');
  await page.locator('a.nav-link[data-view=today]').click();
  await page.locator('#toast').waitFor({state:'hidden'});await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:path.resolve('artifacts/web-desktop.png'),fullPage:true});
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.resolve('artifacts/web-mobile.png'),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  // Synthetic analytics live only in this isolated test profile; never in shipped files.
  const originalState=await page.evaluate(()=>localStorage.getItem('focusramp.web.v1'));
  const fixtureDays=await page.evaluate(()=>{
    const key='focusramp.web.v1',state=JSON.parse(localStorage.getItem(key)),today=new Date();
    const fixtures=[{offset:2,minutes:15},{offset:1,minutes:25},{offset:0,minutes:45}].map(({offset,minutes})=>{
      const d=new Date(today);d.setDate(d.getDate()-offset);if(offset)d.setHours(12,0,0,0);else d.setTime(Date.now()-1000);
      return {day:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,minutes,time:d.getTime()};
    });
    state.events=fixtures.map(({minutes,time})=>({type:'session-completed',minutes,time,label:'Synthetic browser QA fixture'}));
    state.events.push({type:'demo-continue',minutes:50,time:Date.now()-1000,label:'Synthetic demo excluded from focus totals'},{type:'session-ended',minutes:15,time:Date.now()-1000,label:'Synthetic early end excluded'});
    state.activeSession=null;localStorage.setItem(key,JSON.stringify(state));return fixtures;
  });
  await page.reload();
  for(const [id,value]of Object.entries({'stats-total-minutes':'85','stats-total-sessions':'3','stats-streak':'3','stats-active-days':'3'}))assert.equal(await page.locator(`#${id}`).innerText(),value,`${id} must exclude demo and incomplete sessions`);
  for(const {day,minutes}of fixtureDays){const cell=page.locator(`.heatmap-cell[data-date="${day}"]`);assert.equal(await cell.getAttribute('data-minutes'),String(minutes));}
  const columns=await page.locator('.week-column[data-date]').evaluateAll(nodes=>nodes.map(node=>({day:node.dataset.date,minutes:Number(node.dataset.minutes)})));
  assert.equal(columns.length,7);for(const column of columns)assert.equal(column.minutes,fixtureDays.find(d=>d.day===column.day)?.minutes||0);
  await page.locator(`.heatmap-cell[data-date="${fixtureDays[0].day}"]`).click();
  assert.match(await page.locator('#heatmap-range').innerText(),/15/);
  await page.locator('#week-previous').click();assert.equal(await page.locator('#week-next').isDisabled(),false);
  await page.locator('#week-next').click();assert.equal(await page.locator('#week-next').isDisabled(),true);
  await page.setViewportSize({width:1440,height:1080});await page.evaluate(()=>scrollTo(0,0));
  await page.screenshot({path:path.resolve('artifacts/web-stats-fixture-desktop.png'),fullPage:true});
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.resolve('artifacts/web-stats-fixture-mobile.png'),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.evaluate(raw=>localStorage.setItem('focusramp.web.v1',raw),originalState);await page.reload();
  await page.locator('a.nav-link[data-view=privacy]').click();
  const downloadPromise=page.waitForEvent('download');await page.locator('#export-data').click();const download=await downloadPromise;
  const data=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(data.plan.examName,'Semester finals');assert.ok(data.events.some(e=>e.type==='demo-continue'));
  const other=await context.newPage();await other.goto('https://focusramp.test/app.html#plan');
  await other.locator('#exam-name').fill('Unsaved draft');
  await page.locator('a.nav-link[data-view=tools]').click();await page.locator('#try-pause').click();await page.locator('#leave-pause').click();
  assert.equal(await other.locator('#exam-name').inputValue(),'Unsaved draft');
  await page.evaluate(()=>{const key='focusramp.web.v1',s=JSON.parse(localStorage.getItem(key)),end=Date.now()-1000;s.activeSession={start:end-15*60000,end,minutes:15,task:'Expired timer QA'};localStorage.setItem(key,JSON.stringify(s));});
  await Promise.all([page.reload(),other.reload()]);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('focusramp.web.v1')).events.filter(e=>e.type==='session-completed').length===1);
  await page.waitForTimeout(1200);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('focusramp.web.v1')).events.filter(e=>e.type==='session-completed').length),1);
  await page.evaluate(()=>{const key='focusramp.web.v1',s=JSON.parse(localStorage.getItem(key)),end=Date.now()+3000;s.activeSession={start:end-15*60000,end,minutes:15,task:'Deletion race QA'};localStorage.setItem(key,JSON.stringify(s));});
  await page.reload();
  await other.locator('a.nav-link[data-view=tools]').click();await other.locator('#try-pause').click();
  await other.locator('#pause-dialog').waitFor({state:'visible'});
  await page.locator('a.nav-link[data-view=privacy]').click();
  await page.evaluate(()=>new Promise(resolve=>{navigator.locks.request('focusramp.web.v1',()=>new Promise(release=>{window.releaseTestLock=release;resolve();}));}));
  await page.locator('#delete-data').click();await page.locator('#confirm-delete').click();
  await page.waitForTimeout(3500);await page.evaluate(()=>window.releaseTestLock());
  await other.locator('#pause-dialog').waitFor({state:'hidden'});
  await page.waitForTimeout(1200);
  assert.equal(await page.evaluate(()=>localStorage.getItem('focusramp.web.v1')),null);
  assert.equal(await page.locator('#first-run').isVisible(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS web browser: onboarding, exam ramp, timer reload/early end, demo immediate leave/10s continue, export, delete, cross-tab draft preservation, expired timer completes exactly once, queued deletion before expiry does not resurrect data and closes pending pause, desktop/mobile no overflow; no page errors.');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
