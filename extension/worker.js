import {SITES, DEFAULTS, settings, budget, dayKey, redirectRules, allowanceRule, cleanDays, isSiteUrl} from './core.mjs';
import {currentUserId} from './auth.mjs';
import {userStorageKey} from './account-local.mjs';
let queue = Promise.resolve();
function serial(fn) { const next = queue.then(fn); queue = next.catch(() => {}); return next; }
async function read() {
  const userId = await currentUserId();
  if (!userId) return {authenticated:false, userId:null, config:DEFAULTS, days:{}};
  const key = userStorageKey(userId), data = (await chrome.storage.local.get(key))[key] || {};
  return {authenticated:true, userId, config:settings(data.config && typeof data.config === 'object' ? data.config : DEFAULTS), days:cleanDays(data.days)};
}
async function writeUser(userId, update) {
  const key = userStorageKey(userId), prior = (await chrome.storage.local.get(key))[key] || {};
  await chrome.storage.local.set({[key]:{...prior,...update}});
}
async function requireUser() {
  const userId = await currentUserId();
  if (!userId) throw new Error('Sign in to use FocusRamp.');
  return userId;
}
async function syncRules(config) {
  const rules = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({removeRuleIds:rules.map(r=>r.id), addRules:redirectRules(config, chrome.runtime.getURL(''))});
}
async function refreshContentScripts() {
  if (!chrome.tabs.query) return;
  for (const tab of await chrome.tabs.query({})) if (Number.isInteger(tab.id)) {
    try { await chrome.tabs.sendMessage(tab.id,{type:'refresh-effects'}); } catch { /* No FocusRamp content script in this tab. */ }
  }
}
async function clearAllowance(tabId) {
  await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:[100000+tabId]});
  await chrome.storage.session.remove(`allow:${tabId}`);
  await chrome.alarms.clear(`allow:${tabId}`);
}
async function cleanup() {
  const all = await chrome.storage.session.get(null);
  for (const [key, value] of Object.entries(all)) if (key.startsWith('allow:') && value.expires <= Date.now()) await expireAllowance(Number(key.slice(6)));
}
async function expireAllowance(tabId) {
  const key = `allow:${tabId}`;
  const allowance = (await chrome.storage.session.get(key))[key];
  if (!allowance) return;
  if (allowance.userId !== await currentUserId()) {await clearAllowance(tabId);return;}
  // An old queued alarm must not revoke a newer allowance.
  if (allowance.expires > Date.now()) {
    await chrome.alarms.create(key, {when: allowance.expires});
    return;
  }
  await clearAllowance(tabId);
  const {config} = await read();
  if (!config.enabled || !config.sites.includes(allowance.site)) return;
  let tab;
  try { tab = await chrome.tabs.get(tabId); } catch { return; } // Closed tab.
  // Scoped host permissions can hide an unrelated pending URL. Fail open
  // rather than replacing a navigation whose destination we cannot verify.
  if (tab.status === 'loading' && !tab.pendingUrl) return;
  // Leave other sites alone, including a navigation already in progress.
  if (!isSiteUrl(tab.pendingUrl || tab.url, allowance.site)) return;
  await chrome.storage.session.remove(`attempt:${tabId}`);
  await chrome.tabs.update(tabId, {url: chrome.runtime.getURL(`pause.html?site=${allowance.site}&reason=expired`)});
}
async function initialize() {
  await chrome.storage.local.setAccessLevel?.({accessLevel:'TRUSTED_CONTEXTS'});
  const {userId,config} = await read();
  await syncRules(config);
  const all = await chrome.storage.session.get(null);
  for (const [key,value] of Object.entries(all)) if (key.startsWith('allow:') && value.userId !== userId) await clearAllowance(Number(key.slice(6)));
  await cleanup();
}
async function resetAccount() {
  const {config} = await read();
  await syncRules(config);
  const rules = await chrome.declarativeNetRequest.getSessionRules();
  await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:rules.map(r=>r.id)});
  await chrome.storage.session.clear(); await chrome.alarms.clearAll();
  await refreshContentScripts();
}
chrome.runtime.onInstalled.addListener(() => { serial(initialize).catch(console.error); });
chrome.runtime.onStartup.addListener(() => { serial(initialize).catch(console.error); });
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
chrome.alarms.onAlarm.addListener(alarm => { if (alarm.name.startsWith('allow:')) serial(()=>expireAllowance(Number(alarm.name.slice(6)))).catch(console.error); });
chrome.tabs.onRemoved.addListener(tabId => { serial(async()=>{await clearAllowance(tabId); await chrome.storage.session.remove(`attempt:${tabId}`);}).catch(console.error); });
async function increment(kind, minutes=0) {
  const {userId,days} = await read(); if (!userId) return; const key=dayKey();
  const day = days[key] || {attempted:0, continued:0, abandoned:0, grantedMinutes:0};
  day[kind]++; day.grantedMinutes += minutes; days[key]=day;
  // Rolling local 90-day history, aggregate only.
  const trimmed = Object.fromEntries(Object.entries(days).sort(([a],[b])=>b.localeCompare(a)).slice(0,90));
  await writeUser(userId,{days:trimmed});
}
async function contentMessage(message,sender,site){
  const {userId,config,days}=await read(),active=Boolean(userId)&&config.sites.includes(site)&&Boolean(config.enabled||config.touchDelay||config.slowScroll||config.grayscale||config.scrollCounting),tabId=sender.tab.id;
  if(message.type==='content-config')return {active,site,preferences:{touchDelay:active&&config.touchDelay,slowScroll:active&&config.slowScroll,grayscale:active&&config.grayscale,scrollCounting:active&&config.scrollCounting},scrolls:days[dayKey()]?.siteScrolls?.[site]||0};
  if(message.type==='effects-off'){
    if (!userId) return {};
    // An immediate global off for page effects; the user's pause plan stays intact.
    const next={...config,touchDelay:false,slowScroll:false,grayscale:false,scrollCounting:false};
    await writeUser(userId,{config:next});await refreshContentScripts();return {};
  }
  if(message.type==='leave-site'){await clearAllowance(tabId);await chrome.tabs.update(tabId,{url:'chrome://newtab/'});return {};}
  if(message.type==='scroll-burst'&&active&&config.scrollCounting){
    const key=`scroll:${tabId}`,last=(await chrome.storage.session.get(key))[key]||0;
    if(Date.now()-last<700)return {counted:false};
    await chrome.storage.session.set({[key]:Date.now()});
    const date=dayKey(),day=days[date]||{attempted:0,continued:0,abandoned:0,grantedMinutes:0,scrollBursts:0,siteScrolls:{youtube:0,instagram:0,reddit:0}};
    day.scrollBursts++;day.siteScrolls[site]++;days[date]=day;
    await writeUser(userId,{days:Object.fromEntries(Object.entries(days).sort(([a],[b])=>b.localeCompare(a)).slice(0,90))});
    return {counted:true,scrolls:day.siteScrolls[site]};
  }
  throw new Error('This page action is not available.');
}
async function handle(message, sender) {
  if (sender.id !== chrome.runtime.id) throw new Error('Unknown sender.');
  const own = chrome.runtime.getURL('');
  const isOptions = sender.url === `${own}options.html` || sender.url === `${own}popup.html`;
  const contentSite=Object.keys(SITES).find(site=>isSiteUrl(sender.url,site));
  if(contentSite&&sender.frameId===0&&Number.isInteger(sender.tab?.id))return contentMessage(message,sender,contentSite);
  const tabId = sender.tab?.id ?? message.tabId;
  const isPause = sender.url?.startsWith(`${own}pause.html?`) && Number.isInteger(tabId);
  if (!isOptions && !isPause) throw new Error('Open FocusRamp settings to continue.');
  if (message.type === 'account-changed' && isOptions) { await resetAccount(); return read(); }
  await cleanup();
  if (message.type === 'read') return read();
  if (message.type === 'legacy-status' && isOptions) {
    const legacy = await chrome.storage.local.get(['config','days']);
    return {available:Boolean(legacy.config || legacy.days)};
  }
  if (message.type === 'claim-legacy' && isOptions) {
    const userId = await requireUser(), key = userStorageKey(userId);
    if ((await chrome.storage.local.get(key))[key]) throw new Error('This account already has local data. Export or delete it before claiming older data.');
    const legacy = await chrome.storage.local.get(['config','days']);
    if (!legacy.config && !legacy.days) throw new Error('No older local data is available.');
    await chrome.storage.local.set({[key]:{config:settings(legacy.config || DEFAULTS),days:cleanDays(legacy.days)}});
    await chrome.storage.local.remove(['config','days']);
    await resetAccount();
    return read();
  }
  if (message.type === 'effects-off' && isOptions) {
    const {userId,config}=await read(); if (!userId) throw new Error('Sign in to use FocusRamp.');
    await writeUser(userId,{config:{...config,touchDelay:false,slowScroll:false,grayscale:false,scrollCounting:false}});
    await refreshContentScripts();
    return {};
  }
  if (message.type === 'save' && isOptions) {
    const userId = await requireUser(), config=settings(message.config); await syncRules(config); await writeUser(userId,{config});
    // Changing a plan revokes old allowances.
    const rules=await chrome.declarativeNetRequest.getSessionRules();
    await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:rules.map(r=>r.id)});
    await chrome.storage.session.clear(); await chrome.alarms.clearAll();
    await refreshContentScripts();
    return {config};
  }
  if (message.type === 'delete' && isOptions) {
    const userId = await requireUser();
    await syncRules(DEFAULTS);
    const rules=await chrome.declarativeNetRequest.getSessionRules();
    await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:rules.map(r=>r.id)});
    await chrome.storage.local.remove(userStorageKey(userId)); await chrome.storage.session.clear(); await chrome.alarms.clearAll(); await refreshContentScripts(); return {};
  }
  if (!isPause || !SITES[message.site] || new URL(sender.url).searchParams.get('site') !== message.site) throw new Error('Invalid pause.');
  const tab = await chrome.tabs.get(tabId);
  if (tab.url !== sender.url) throw new Error('This pause is no longer the active page.');
  const key=`attempt:${tabId}`, {userId, config, days}=await read();
  if (message.type === 'begin') {
    if (!userId || !config.enabled || !config.sites.includes(message.site)) return {disabled:true};
    let attempt=(await chrome.storage.session.get(key))[key];
    if (!attempt || attempt.userId !== userId || attempt.site !== message.site || attempt.resolved) {
      attempt={site:message.site,userId,started:Date.now(),resolved:false}; await increment('attempted'); await chrome.storage.session.set({[key]:attempt});
    }
    return {started:attempt.started, budget:budget(config), granted:days[dayKey()]?.grantedMinutes || 0};
  }
  const attempt=(await chrome.storage.session.get(key))[key];
  if (!userId || !attempt || attempt.userId !== userId || attempt.resolved || attempt.site !== message.site) throw new Error('This pause has already ended. Reload to start a new pause.');
  if (message.type === 'leave') { await increment('abandoned'); attempt.resolved=true; await chrome.storage.session.set({[key]:attempt}); await chrome.tabs.update(tabId,{url:'chrome://newtab/'}); return {}; }
  if (message.type === 'continue') {
    if (Date.now()-attempt.started < 10000) throw new Error('Take the full ten-second pause first.');
    const minutes=Number(message.minutes); if (![1,5,15].includes(minutes)) throw new Error('Choose 1, 5 or 15 minutes.');
    const expires=Date.now()+minutes*60000;
    await chrome.storage.session.set({[`allow:${tabId}`]:{expires,site:message.site,userId}});
    await chrome.alarms.create(`allow:${tabId}`,{when:expires});
    await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:[100000+tabId],addRules:[allowanceRule(tabId,message.site)]});
    await increment('continued',minutes); attempt.resolved=true; await chrome.storage.session.set({[key]:attempt});
    await chrome.tabs.update(tabId,{url:`https://www.${SITES[message.site].domain}/`}); return {};
  }
  throw new Error('Unknown action.');
}
chrome.runtime.onMessage.addListener((message,sender,respond)=>{serial(()=>handle(message,sender)).then(data=>respond({ok:true,...data}),error=>respond({ok:false,error:error.message}));return true;});
// Reconcile expiry and recreate missing alarms whenever MV3 wakes this worker.
serial(async()=>{
  await initialize();
  const all = await chrome.storage.session.get(null);
  for (const [key, value] of Object.entries(all)) if (key.startsWith('allow:') && value.expires > Date.now()) {
    if (!await chrome.alarms.get(key)) await chrome.alarms.create(key, {when: value.expires});
  }
}).catch(console.error);
