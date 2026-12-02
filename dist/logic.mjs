export const SITES = ['YouTube', 'Instagram', 'Reddit'];
export function previewSettings(plan) { return {touchDelay:plan?.preview?.touchDelay===true,grayscale:plan?.preview?.grayscale===true,scrollCounting:plan?.preview?.scrollCounting!==false}; }
export function validPreview(value) { return value===undefined || Boolean(value && typeof value==='object' && ['touchDelay','grayscale','scrollCounting'].every(key=>typeof value[key]==='boolean')); }
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function dateNumber(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return NaN;
  const [y,m,d] = value.split('-').map(Number), date = new Date(Date.UTC(y,m-1,d));
  if(date.getUTCFullYear()!==y || date.getUTCMonth()!==m-1 || date.getUTCDate()!==d) return NaN;
  return date.getTime()/86400000;
}
export function daysUntil(date, today = localDay()) { return dateNumber(date)-dateNumber(today); }
export function budgetFor(plan, today = localDay()) {
  if(!plan) return null;
  const days = daysUntil(plan.examDate,today);
  if(!plan.rampEnabled || days < 0 || days >= 14) return plan.baseBudget;
  return Math.round(plan.minBudget+(plan.baseBudget-plan.minBudget)*Math.max(0,days)/14);
}
export function validatePlan(plan) {
  return Boolean(plan && typeof plan.examName==='string' && plan.examName.trim().length>0 && plan.examName.length<=80 && Number.isFinite(dateNumber(plan.examDate)) && Number.isInteger(plan.baseBudget) && plan.baseBudget>=5 && plan.baseBudget<=480 && Number.isInteger(plan.minBudget) && plan.minBudget>=5 && plan.minBudget<=plan.baseBudget && typeof plan.rampEnabled==='boolean' && plan.adult===true && Array.isArray(plan.sites) && plan.sites.length>0 && plan.sites.every(s=>SITES.includes(s)) && validPreview(plan.preview));
}
export function newState() { return {version:1,plan:null,events:[],activeSession:null}; }
function validTime(value) { return Number.isFinite(value) && value >= 0 && value <= 8640000000000000 && Number.isFinite(new Date(value).getTime()); }
export function restoreState(raw) {
  const value = JSON.parse(raw);
  if(!value || value.version!==1 || !Array.isArray(value.events) || (value.plan!==null&&!validatePlan(value.plan))) throw new Error('Unsupported or damaged saved data');
  const events = value.events.filter(e => e && ['session-completed','session-ended','demo-open','demo-leave','demo-continue','demo-dismiss'].includes(e.type) && validTime(e.time) && typeof e.label==='string' && e.label.length<=160 && (e.type!=='session-completed'||[15,25,45,50].includes(e.minutes)) && (e.minutes===undefined || (Number.isFinite(e.minutes) && e.minutes>=0 && e.minutes<=50))).slice(-2000);
  let activeSession = value.activeSession;
  if(activeSession && !(typeof activeSession.task==='string' && activeSession.task.length<=100 && [15,25,45,50].includes(activeSession.minutes) && validTime(activeSession.start) && activeSession.start<=Date.now() && validTime(activeSession.end) && activeSession.end-activeSession.start===activeSession.minutes*60000)) activeSession=null;
  return {version:1,plan:value.plan,events,activeSession};
}
export function todayStats(events, today=localDay()) {
  const todays=events.filter(e=>localDay(new Date(e.time))===today), completed=todays.filter(e=>e.type==='session-completed');
  return {minutes:completed.reduce((sum,e)=>sum+(Number.isFinite(e.minutes)?e.minutes:0),0),sessions:completed.length,pauses:todays.filter(e=>e.type==='demo-open').length,left:todays.filter(e=>e.type==='demo-leave').length};
}
