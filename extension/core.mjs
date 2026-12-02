export const SITES = {youtube: {domain: 'youtube.com', name: 'YouTube'}, instagram: {domain: 'instagram.com', name: 'Instagram'}, reddit: {domain: 'reddit.com', name: 'Reddit'}};
export const DEFAULTS = {enabled: false, adult: false, rampEnabled: true, touchDelay:false, slowScroll:false, grayscale:false, scrollCounting:false, sites: ['youtube', 'instagram', 'reddit'], examDate: '', baseBudget: 45, minBudget: 15};
export function dayKey(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; }
export function settings(input = {}) {
  const baseBudget = Math.max(5, Math.min(240, Math.round(Number(input.baseBudget) || 45)));
  const minBudget = Math.max(1, Math.min(baseBudget, Math.round(Number(input.minBudget) || 15)));
  const date = /^\d{4}-\d{2}-\d{2}$/.test(input.examDate || '') ? input.examDate : '';
  const adult=input.adult===true;
  return {enabled:input.enabled===true&&adult,adult,rampEnabled:input.rampEnabled!==false,touchDelay:input.touchDelay===true&&adult,slowScroll:input.slowScroll===true&&adult,grayscale:input.grayscale===true&&adult,scrollCounting:input.scrollCounting===true&&adult,sites:[...new Set((Array.isArray(input.sites)?input.sites:DEFAULTS.sites).filter(s=>SITES[s]))],examDate:date,baseBudget,minBudget};
}
export function budget(config, today = dayKey()) {
  if (!config.examDate || config.rampEnabled === false) return config.baseBudget;
  const days = Math.round((Date.parse(`${config.examDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`))/86400000);
  if (!Number.isFinite(days) || days < 0 || days >= 14) return config.baseBudget;
  return Math.round(config.minBudget + (config.baseBudget-config.minBudget)*days/14);
}
export function redirectRules(config, extensionUrl) {
  if (!config.enabled) return [];
  return config.sites.map((site, i) => ({id:i+1, priority:1, action:{type:'redirect', redirect:{url:`${extensionUrl}pause.html?site=${site}`}}, condition:{requestDomains:[SITES[site].domain], resourceTypes:['main_frame'], requestMethods:['get']}}));
}
export function allowanceRule(tabId, site) {
  return {id:100000+tabId, priority:10, action:{type:'allow'}, condition:{tabIds:[tabId], requestDomains:[SITES[site].domain], resourceTypes:['main_frame']}};
}
// Inspect only the hostname in memory. Never persist a destination URL.
export function isSiteUrl(url, site) {
  if (!SITES[site]) return false;
  try {
    const parsed = new URL(url);
    const domain = SITES[site].domain;
    return ['http:', 'https:'].includes(parsed.protocol) && (parsed.hostname === domain || parsed.hostname.endsWith(`.${domain}`));
  } catch { return false; }
}
export function cleanDays(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const days={};
  for(const [day,counts] of Object.entries(input).sort(([a],[b])=>b.localeCompare(a)).slice(0,90)){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day) || !counts || typeof counts !== 'object') continue;
    days[day]=Object.fromEntries(['attempted','continued','abandoned','grantedMinutes','scrollBursts'].map(key=>[key,Number.isSafeInteger(counts[key]) && counts[key]>=0 ? counts[key] : 0]));
    days[day].siteScrolls=Object.fromEntries(Object.keys(SITES).map(site=>[site,Number.isSafeInteger(counts.siteScrolls?.[site])&&counts.siteScrolls[site]>=0?counts.siteScrolls[site]:0]));
  }
  return days;
}
