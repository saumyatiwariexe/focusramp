import {requireAccount,localDataKey,userId,cloudConfig,accessToken,verifyAccount} from './auth.mjs';
import {localDay,daysUntil,restoreState} from './logic.mjs';
import {webDays} from './cloud-sync.mjs';
const account=await requireAccount(),$=id=>document.getElementById(id),cacheKey=`focusramp.ai.${account.userId}.v1`;
let busy=false,controller=null;
function status(message){$('ai-status').textContent=message;}
function payload(){let state;try{const raw=localStorage.getItem(localDataKey(account.userId));if(raw)state=restoreState(raw);}catch{}const today=localDay(),p=state?.plan;const rows=webDays(state?.events||[]);const floor=new Date();floor.setDate(floor.getDate()-6);const start=localDay(floor);return {schema:1,consent:true,adultConfirmed:true,today,includeCompanions:$('ai-companions').checked,plan:p?{daysUntilExam:daysUntil(p.examDate)<0?null:daysUntil(p.examDate),baseBudget:p.baseBudget,minBudget:p.minBudget,rampEnabled:p.rampEnabled}:null,days:Object.entries(rows).filter(([date])=>date>=start&&date<=today).map(([date,row])=>({date,...row})).sort((a,b)=>a.date.localeCompare(b.date))};}
function present(result,cached=false){$('ai-summary').textContent=result.summary;$('ai-suggestions').replaceChildren();for(const item of result.suggestions){const row=document.createElement('li'),title=document.createElement('strong'),action=document.createElement('p'),reason=document.createElement('small');title.textContent=item.title;action.textContent=item.action;reason.textContent=item.reason;row.append(title,action,reason);$('ai-suggestions').append(row);}$('ai-generated').textContent=`${cached?'Saved suggestion':'Generated'} ${new Date(result.generatedAt).toLocaleString()} / ${result.model}. AI suggestions may be mistaken; use your own judgment.`;$('ai-result').hidden=false;$('ai-clear').hidden=false;}
function safeResult(value){return value&&typeof value.summary==='string'&&value.summary.length<=600&&Array.isArray(value.suggestions)&&value.suggestions.length>=1&&value.suggestions.length<=3&&value.suggestions.every(x=>typeof x?.title==='string'&&typeof x?.action==='string'&&typeof x?.reason==='string'&&x.title.length<=100&&x.action.length<=300&&x.reason.length<=300)&&typeof value.model==='string'&&value.model.length<=80&&Number.isFinite(Date.parse(value.generatedAt));}
function clear(){controller?.abort();try{localStorage.removeItem(cacheKey);}catch{}$('ai-result').hidden=true;$('ai-clear').hidden=true;$('ai-summary').textContent='';$('ai-suggestions').replaceChildren();status('Saved AI suggestions cleared.');}
$('ai-consent').addEventListener('change',()=>{$('ai-generate').disabled=!$('ai-consent').checked||busy;if(!$('ai-consent').checked){controller?.abort();$('ai-result').hidden=true;status('AI is off. No totals are sent without your next request.');}});
$('ai-clear').addEventListener('click',clear);window.addEventListener('focusramp:localdeleted',clear);window.addEventListener('storage',event=>{if((event.key===localDataKey(account.userId)||event.key===cacheKey)&&event.newValue===null)clear();});
$('ai-generate').addEventListener('click',async()=>{
 if(busy||!$('ai-consent').checked||userId()!==account.userId)return;
 const data=payload(),fingerprint=JSON.stringify(data);
 try{const cached=JSON.parse(localStorage.getItem(cacheKey)||'null');if(cached?.fingerprint===fingerprint&&Date.now()-cached.savedAt>=0&&Date.now()-cached.savedAt<900000&&safeResult(cached.result)){present(cached.result,true);status('Reused recent suggestions. No new data was sent.');return;}}catch{}
 if(!navigator.onLine){status('Connect to request new suggestions. Matching saved suggestions remain available offline.');return;}
 busy=true;$('ai-generate').disabled=true;status('Reviewing your totals...');$('ai-result').hidden=true;controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),30000);
 try{
  const config=await cloudConfig(),verified=await verifyAccount(config);if(verified?.offline||userId()!==account.userId)throw new Error('Connect and sign in to request new suggestions.');
  if(!$('ai-consent').checked||controller.signal.aborted)throw new Error('AI request canceled.');
  const response=await fetch(new URL('./api/insights',location.href),{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await accessToken(config)}`},body:JSON.stringify(data),signal:controller.signal,cache:'no-store'});const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error||'AI suggestions are unavailable on this deployment.');
  if(userId()!==account.userId||!$('ai-consent').checked)return;if(!safeResult(result))throw new Error('The suggestions could not be read reliably.');
  try{localStorage.setItem(cacheKey,JSON.stringify({fingerprint,savedAt:Date.now(),result}));}catch{}
  present(result);status('Suggestions ready. Your settings are unchanged.');
 }catch(error){status(error.name==='AbortError'?'Request canceled or timed out. No settings were changed.':error.message);}
 finally{clearTimeout(timeout);busy=false;controller=null;$('ai-generate').disabled=!$('ai-consent').checked;}
});
