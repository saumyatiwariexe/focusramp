const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve('dist');
const user='11111111-1111-4111-8111-111111111111';
const jwt=['eyJhbGciOiJIUzI1NiJ9',Buffer.from(JSON.stringify({sub:user})).toString('base64url'),'signature'].join('.');
const records=[];
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  try {
    const context=await browser.newContext();
    await context.route('https://focusramp.test/**',async route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/cloud-config.json')return route.fulfill({json:{supabaseUrl:'https://example.supabase.co',publishableKey:'sb_publishable_01234567890123456789'}});
      const file=path.resolve(root,'.'+url.pathname);
      if(!file.startsWith(root+path.sep))return route.fulfill({status:403,body:''});
      try {await route.fulfill({status:200,body:fs.readFileSync(file),contentType:({'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.png':'image/png'})[path.extname(file)]||'text/plain'});}
      catch{return route.fulfill({status:404,body:''});}
    });
    await context.route('https://example.supabase.co/**',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.pathname==='/auth/v1/token')return route.fulfill({json:{access_token:jwt,refresh_token:'refresh',expires_in:3600,user:{id:user}}});
      if(url.pathname==='/rest/v1/focusramp_records'){
        if(req.headers().authorization!==`Bearer ${jwt}`||req.headers().apikey!=='sb_publishable_01234567890123456789')return route.fulfill({status:401,json:{message:'Unauthorized'}});
        if(req.method()==='GET')return route.fulfill({json:records});
        if(req.method()==='POST'){
          const row=req.postDataJSON();
          if(row.user_id!==user)return route.fulfill({status:403,json:{message:'Wrong owner'}});
          records.push({record_key:row.record_key,payload:row.payload,revision:row.revision,updated_at:new Date().toISOString()});
          return route.fulfill({json:[records.at(-1)]});
        }
      }
      return route.fulfill({status:404,json:{message:'Unexpected request'}});
    });
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('https://focusramp.test/app.html#privacy');
    await page.getByLabel('Email',{exact:true}).fill('student@example.com');
    await page.getByLabel('Password',{exact:true}).fill('password123');
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await page.getByRole('button',{name:'Sync now'}).click();
    await page.getByText('Sync complete. Local history remains available offline.').waitFor();
    assert.equal(records.length,1);
    assert.match(records[0].record_key,/^source#web#/);
    assert.deepEqual(errors,[]);
    console.log('PASS Supabase dashboard mock: sign in, authorized manual sync, no page errors.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
