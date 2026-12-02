import {dayKey} from './core.mjs';
const $=id=>document.getElementById(id);
async function send(type){const result=await chrome.runtime.sendMessage({type});if(!result?.ok)throw new Error(result?.error||'FocusRamp did not respond');return result;}
async function load(){const {config,days}=await send('read'),today=days[dayKey()]||{};const effects=['touchDelay','slowScroll','grayscale','scrollCounting'].filter(key=>config[key]);$('mode').textContent=config.enabled?'Pauses on':'Pauses off';$('pauses').textContent=today.attempted||0;$('scrolls').textContent=today.scrollBursts||0;$('effects-status').textContent=effects.length?`${effects.length} on`:'Off';$('off').hidden=!effects.length;}
$('settings').addEventListener('click',()=>chrome.runtime.openOptionsPage());$('off').addEventListener('click',async()=>{try{await send('effects-off');await load();}catch(e){$('error').textContent=e.message;}});load().catch(e=>{$('error').textContent=e.message;});
