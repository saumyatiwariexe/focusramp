import {SITES} from './core.mjs';
const site=new URL(location.href).searchParams.get('site');
const $=id=>document.getElementById(id);
const currentTab = await chrome.tabs.getCurrent();
async function send(type,more={}) { const result=await chrome.runtime.sendMessage({type,site,tabId:currentTab?.id,...more}); if(!result?.ok) throw new Error(result?.error || 'FocusRamp did not respond. Reload this page.'); return result; }
function error(e){$('error').textContent=e.message;}
async function begin(){
  if(!SITES[site]) throw new Error('Unknown site. Open FocusRamp settings to choose a supported site.');
  $('intro').textContent=new URL(location.href).searchParams.get('reason')==='expired'
    ? `Your time on ${SITES[site].name} is up. Leave now, or take a ten-second pause before choosing more time.`
    : `You were opening ${SITES[site].name}. You can leave immediately, or continue after a ten-second pause.`;
  const state=await send('begin');
  if(state.disabled){$('ready').textContent='Your plan is off or this site is no longer selected. Open settings to manage your plan.';$('countdown').hidden=true;return;}
  $('budget').textContent=`Today's suggested budget: ${state.budget} minutes. You've granted ${state.granted} minutes today. Granted minutes are not measured browsing time.`;
  $('minutes').value = state.budget-state.granted < 5 ? '1' : '5';
  const tick=()=>{const seconds=Math.max(0,Math.ceil((state.started+10000-Date.now())/1000));$('countdown').textContent=seconds;if(seconds===0){$('continue').disabled=false;$('continue').textContent=`Continue to ${SITES[site].name}`;$('ready').textContent='Your pause is complete. The choice is yours.';clearInterval(timer);}};
  const timer=setInterval(tick,250);tick();
}
$('leave').addEventListener('click',async()=>{try{await send('leave');}catch{if(currentTab?.id)await chrome.tabs.update(currentTab.id,{url:'chrome://newtab/'});else location.replace('options.html');}});
$('continue').addEventListener('click',async()=>{ $('continue').disabled=true;try{await send('continue',{minutes:Number($('minutes').value)});}catch(e){error(e);$('continue').disabled=false;} });
begin().catch(error);
