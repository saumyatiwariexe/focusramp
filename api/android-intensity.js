// Android asks for a bounded Gemini choice only after the user's local allowance.
// The Gemini key lives in Vercel; no key or model response is embedded in the APK.
const {createHash,randomBytes}=require('node:crypto');

const DEFAULT_MODEL='gemini-3.5-flash-lite';
const REQUIRED=['schema','consent','adultConfirmed','day','selectedMinutes','budgetMinutes','overageMinutes','scrolls','pauses','continued','left'];
const EEA=new Set(['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IS','IE','IT','LV','LI','LT','LU','MT','NL','NO','PL','PT','RO','SK','SI','ES','SE','GB','CH']);
const DAY_MS=86400000;

function validDay(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN;
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value?+date/DAY_MS:NaN;
}
function integer(value,min,max){return Number.isSafeInteger(value)&&value>=min&&value<=max;}
function validate(body,stamp=Date.now()){
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==REQUIRED.length||REQUIRED.some(key=>!Object.hasOwn(body,key)))throw new Error('Invalid aggregate fields.');
  if(body.schema!==1||body.consent!==true||body.adultConfirmed!==true)throw new Error('Adult consent is required.');
  const day=validDay(body.day);
  if(!Number.isFinite(day)||Math.abs(day-Math.floor(stamp/DAY_MS))>1)throw new Error('Invalid local day.');
  for(const [name,min,max] of [['selectedMinutes',0,1440],['budgetMinutes',1,1440],['overageMinutes',0,1440],['scrolls',0,100000],['pauses',0,10000],['continued',0,10000],['left',0,10000]]){
    if(!integer(body[name],min,max))throw new Error('Invalid '+name+'.');
  }
  if(body.overageMinutes!==Math.max(0,body.selectedMinutes-body.budgetMinutes))throw new Error('Inconsistent allowance overage.');
  if(body.overageMinutes===0)throw new Error('Gemini intensity starts only after the allowance is exceeded.');
  if(body.continued+body.left>body.pauses)throw new Error('Inconsistent pause outcomes.');
  return {day:body.day,selectedMinutes:body.selectedMinutes,budgetMinutes:body.budgetMinutes,overageMinutes:body.overageMinutes,scrolls:body.scrolls,pauses:body.pauses,continued:body.continued,left:body.left};
}

function createLimiter({salt=randomBytes(32),perIp=3,global=90,cooldownMs=60000}={}){
  const recent=new Map();let day='',used=0;
  return function consume(ip,stamp){
    const currentDay=new Date(stamp).toISOString().slice(0,10);
    if(currentDay!==day){day=currentDay;used=0;recent.clear();}
    const hash=createHash('sha256').update(salt).update(String(ip)).digest('hex');
    const state=recent.get(hash)||{count:0,last:0};
    if(used>=global)return {allowed:false,retryAfter:Math.max(1,Math.ceil((Date.parse(currentDay+'T00:00:00Z')+DAY_MS-stamp)/1000))};
    if(state.count>=perIp)return {allowed:false,retryAfter:Math.max(1,Math.ceil((Date.parse(currentDay+'T00:00:00Z')+DAY_MS-stamp)/1000))};
    if(state.last&&stamp-state.last<cooldownMs)return {allowed:false,retryAfter:Math.max(1,Math.ceil((cooldownMs-(stamp-state.last))/1000))};
    recent.set(hash,{count:state.count+1,last:stamp});used++;
    return {allowed:true,remaining:perIp-state.count-1};
  };
}
const sharedLimiter=createLimiter();

async function timedFetch(fetcher,url,options,timeoutMs){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{return await fetcher(url,{...options,signal:controller.signal});}finally{clearTimeout(timer);}
}
function modelLevel(json){
  const parts=json?.candidates?.[0]?.content?.parts;
  const value=parts?.filter(part=>!part.thought&&typeof part.text==='string').map(part=>part.text).join('');
  if(!value||value.length>300)throw new Error('Invalid model output.');
  const result=JSON.parse(value);
  if(!result||typeof result!=='object'||Array.isArray(result)||Object.keys(result).length!==1||!integer(result.level,1,3))throw new Error('Invalid model level.');
  return result.level;
}
function explain(level){
  return ['','A light pause fits the selected-app use observed today.','A moderate pause fits the selected-app use observed today.','A stronger pause fits the selected-app use observed today.'][level];
}
function safetyCap(data){
  if(data.overageMinutes<5&&data.scrolls<20)return 1;
  if(data.overageMinutes<20&&data.scrolls<100)return 2;
  return 3;
}
function makeHandler({env=process.env,fetcher=fetch,now=Date.now,consume=sharedLimiter}={}){
  return async function handler(req,res){
    const respond=(code,data)=>{res.setHeader('Cache-Control','no-store');return res.status(code).json(data);};
    if(req.method!=='POST'){res.setHeader('Allow','POST');return respond(405,{code:'method',error:'Use POST.'});}
    if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return respond(415,{code:'content_type',error:'Send JSON.'});
    if(req.headers.origin){let allowed;try{allowed=new URL(env.PUBLIC_SITE_ORIGIN||(env.VERCEL_PROJECT_PRODUCTION_URL?'https://'+env.VERCEL_PROJECT_PRODUCTION_URL:'')).origin;}catch{return respond(403,{code:'origin',error:'This origin is not allowed.'});}if(req.headers.origin!==allowed)return respond(403,{code:'origin',error:'This origin is not allowed.'});}
    const country=env.VERCEL==='1'?req.headers['x-vercel-ip-country']:env.NODE_ENV==='test'?env.GEMINI_TEST_COUNTRY:null;
    const allowedCountries=(env.GEMINI_ALLOWED_COUNTRIES||'IN').split(',').map(value=>value.trim().toUpperCase());
    if(typeof country!=='string'||!/^[A-Z]{2}$/.test(country)||EEA.has(country)||!allowedCountries.includes(country))return respond(403,{code:'region',error:'AI intensity is unavailable in this region.'});
    if(!env.GEMINI_API_KEY)return respond(503,{code:'not_configured',error:'AI intensity is not configured on this deployment.'});
    let data;try{if(JSON.stringify(req.body||'').length>2048)throw new Error();data=validate(typeof req.body==='string'?JSON.parse(req.body):req.body,now());}catch{return respond(400,{code:'invalid_aggregates',error:'Send valid numeric usage totals with adult consent.'});}
    // Vercel replaces x-forwarded-for with the requester's IP. No raw IP is retained.
    const ip=env.VERCEL==='1'?req.headers['x-forwarded-for']:env.NODE_ENV==='test'?req.headers['x-test-ip']:null;
    if(typeof ip!=='string'||!ip||ip.length>100)return respond(503,{code:'quota_unavailable',error:'AI request limits are unavailable.'});
    const quota=consume(ip,now());if(!quota.allowed){res.setHeader('Retry-After',String(quota.retryAfter));return respond(429,{code:'quota',error:'AI request limit reached. Try later.',retryAfter:quota.retryAfter});}
    const model=env.GEMINI_MODEL||DEFAULT_MODEL;
    if(!/^gemini-[a-z0-9.-]+$/.test(model))return respond(503,{code:'model',error:'AI model is not configured correctly.'});
    const system='You choose a voluntary intervention intensity for an adult study tool. The user already exceeded their own selected-app allowance. Use only numeric aggregate inputs. Levels: 1 light, 2 moderate, 3 strongest bounded effect. Do not infer addiction, emotions, grades, or attention. Scroll events are not Reel or Short counts. Avoid choosing level 3 from one isolated signal; consider overage, scrolling, and how often the user continues or leaves a pause. Never choose a hard lock. Return only JSON {"level":1}, {"level":2}, or {"level":3}.';
    try{
      const response=await timedFetch(fetcher,`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':env.GEMINI_API_KEY},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:JSON.stringify(data)}]}],generationConfig:{temperature:0.1,maxOutputTokens:80,responseMimeType:'application/json'}})},12000);
      if(!response.ok)return respond(response.status===429?429:503,{code:response.status===429?'provider_quota':'provider_unavailable',error:'AI provider is unavailable. Local controls remain active.'});
      let level;try{level=Math.min(modelLevel(await response.json()),safetyCap(data));}catch{return respond(502,{code:'invalid_model_output',error:'AI decision could not be read. Local controls remain active.'});}
      return respond(200,{level,reason:explain(level),model,generatedAt:new Date(now()).toISOString()});
    }catch{return respond(503,{code:'provider_timeout',error:'AI request timed out. Local controls remain active.'});}
  };
}
module.exports=makeHandler();
module.exports.makeHandler=makeHandler;
module.exports.validate=validate;
module.exports.createLimiter=createLimiter;
module.exports.modelLevel=modelLevel;
module.exports.safetyCap=safetyCap;
