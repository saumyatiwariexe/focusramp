const test=require('node:test');
const assert=require('node:assert/strict');
const {makeHandler,validate,createLimiter,safetyCap}=require('../api/android-intensity.js');

const DAY='2026-12-03',STAMP=Date.parse(DAY+'T12:00:00Z');
const payload={schema:1,consent:true,adultConfirmed:true,day:DAY,selectedMinutes:45,budgetMinutes:30,overageMinutes:15,scrolls:80,pauses:5,continued:3,left:2};
const env={VERCEL:'1',GEMINI_API_KEY:'test-private-key',GEMINI_MODEL:'gemini-3.5-flash-lite',VERCEL_PROJECT_PRODUCTION_URL:'focusramp.vercel.app'};
function request(body=payload,headers={}){return {method:'POST',body,headers:{'content-type':'application/json','x-vercel-ip-country':'IN','x-forwarded-for':'203.0.113.7',...headers}};}
function response(){return {code:0,headers:{},data:null,setHeader(name,value){this.headers[name]=value;},status(code){this.code=code;return this;},json(data){this.data=data;return this;}};}
function provider(level=2){return {ok:true,status:200,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({level})}]}}]})};}

test('strict aggregate schema, exact overage, adult consent, and day bounds',()=>{
 assert.deepEqual(validate(payload,STAMP),{day:DAY,selectedMinutes:45,budgetMinutes:30,overageMinutes:15,scrolls:80,pauses:5,continued:3,left:2});
 for(const wrong of [{...payload,extra:'name'}, {...payload,consent:false},{...payload,adultConfirmed:false},{...payload,day:'2026-02-30'},{...payload,day:'2026-11-29'},{...payload,scrolls:-1},{...payload,selectedMinutes:45.2},{...payload,overageMinutes:14},{...payload,pauses:1}])assert.throws(()=>validate(wrong,STAMP));
});

test('method, JSON, origin, region, key, and malformed payload fail before provider call',async()=>{
 let calls=0;const fetcher=async()=>{calls++;return provider();};
 for(const [change,settings,code] of [
  [{method:'GET'},env,405],
  [{headers:{...request().headers,'content-type':'text/plain'}},env,415],
  [{headers:{...request().headers,origin:'https://evil.example'}},env,403],
  [{headers:{...request().headers,'x-vercel-ip-country':'GB'}},env,403],
  [{headers:{...request().headers,'x-vercel-ip-country':undefined}},env,403],
  [{}, {...env,GEMINI_API_KEY:''},503],
  [{body:{...payload,task:'secret'}},env,400],
  [{headers:{...request().headers,'x-forwarded-for':undefined}},env,503]
 ]){const req={...request(),...change},res=response();await makeHandler({env:settings,fetcher,now:()=>STAMP,consume:()=>({allowed:true,remaining:2})})(req,res);assert.equal(res.code,code);}
 assert.equal(calls,0);
});

test('native request without Origin gets a bounded level and sends numeric fields only',async()=>{
 let sent;const fetcher=async(url,options)=>{sent={url,options};return provider(3);};const res=response();
 await makeHandler({env,fetcher,now:()=>STAMP,consume:()=>({allowed:true,remaining:2})})(request(),res);
 assert.equal(res.code,200);assert.deepEqual(Object.keys(res.data).sort(),['generatedAt','level','model','reason']);assert.equal(res.data.level,2);assert.ok(res.data.reason.length<=160);assert.ok(!JSON.stringify(res.data).includes(env.GEMINI_API_KEY));
 assert.match(sent.url,/gemini-3\.5-flash-lite:generateContent$/);assert.equal(sent.options.headers['x-goog-api-key'],env.GEMINI_API_KEY);
 const input=JSON.parse(JSON.parse(sent.options.body).contents[0].parts[0].text);assert.deepEqual(input,validate(payload,STAMP));assert.ok(!JSON.stringify(input).includes('secret'));
});

test('safety caps prevent a strong effect from tiny overage and sparse scroll data',()=>{
 assert.equal(safetyCap({...payload,overageMinutes:1,scrolls:0}),1);
 assert.equal(safetyCap(payload),2);
 assert.equal(safetyCap({...payload,overageMinutes:30,scrolls:150}),3);
});

test('in-memory limits enforce cooldown, per-IP daily cap, and global cap within an instance',()=>{
 const quota=createLimiter({salt:Buffer.alloc(32),perIp:3,global:4,cooldownMs:60000});
 assert.equal(quota('203.0.113.7',STAMP).allowed,true);
 assert.equal(quota('203.0.113.7',STAMP+1000).allowed,false);
 assert.equal(quota('203.0.113.7',STAMP+60000).allowed,true);
 assert.equal(quota('203.0.113.7',STAMP+120000).allowed,true);
 assert.equal(quota('203.0.113.7',STAMP+180000).allowed,false);
 assert.equal(quota('203.0.113.8',STAMP+180000).allowed,true);
 assert.equal(quota('203.0.113.9',STAMP+180000).allowed,false);
 assert.equal(quota('203.0.113.7',STAMP+DAY_MS).allowed,true);
});

test('quota failure and provider failure never return a model decision',async()=>{
 const denied=response();await makeHandler({env,now:()=>STAMP,consume:()=>({allowed:false,retryAfter:60}),fetcher:async()=>{throw new Error('should not call');}})(request(),denied);
 assert.equal(denied.code,429);assert.equal(denied.headers['Retry-After'],'60');assert.equal(denied.data.level,undefined);
 const unavailable=response();await makeHandler({env,now:()=>STAMP,consume:()=>({allowed:true}),fetcher:async()=>({ok:false,status:429})})(request(),unavailable);
 assert.equal(unavailable.code,429);assert.equal(unavailable.data.level,undefined);
});

test('malformed or out-of-range Gemini output fails closed',async()=>{
 for(const text of ['{"level":0}','{"level":4}','{"level":"3"}','{"level":2,"html":"<script>"}','not json']){
  const res=response();await makeHandler({env,now:()=>STAMP,consume:()=>({allowed:true}),fetcher:async()=>({ok:true,status:200,json:async()=>({candidates:[{content:{parts:[{text}]}}]})})})(request(),res);
  assert.equal(res.code,502);assert.equal(res.data.level,undefined);
 }
});

const DAY_MS=86400000;
