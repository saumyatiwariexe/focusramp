const DAY=/^\d{4}-\d{2}-\d{2}$/;
const PACKAGES=new Set(['com.google.android.youtube','com.instagram.android','com.reddit.frontpage','com.facebook.katana','com.twitter.android','com.zhiliaoapp.musically']);
const SITES=new Set(['youtube','instagram','reddit']);
const integer=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
const text=(value,max)=>typeof value==='string'&&value.length<=max&&![...value].some(c=>c.charCodeAt(0)<32&&c!=='\n');
const keys=(value,allowed)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(key=>allowed.includes(key));
export function validDay(value){if(typeof value!=='string'||!DAY.test(value))return false;const d=new Date(`${value}T12:00:00Z`);return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===value;}
export function validatePlan(plan){if(!keys(plan,['examName','examDate','baseBudget','minBudget','rampEnabled','adult']))return false;return text(plan.examName||'',80)&&validDay(plan.examDate)&&integer(plan.baseBudget,5,240)&&integer(plan.minBudget,1,plan.baseBudget)&&typeof plan.rampEnabled==='boolean'&&plan.adult===true;}
export function validateSnapshot(source,value){
 if(!keys(value,['schema','deviceId','updatedAt','data'])||value.schema!==1||!(/^[a-f0-9]{32}$/i).test(value.deviceId)||!integer(value.updatedAt,1,4102444800000))return false;
 const data=value.data;if(!data||typeof data!=='object'||Array.isArray(data))return false;
 if(source==='web'){
  if(!keys(data,['days']))return false;
  return validDays(data.days,['completedMinutes','completedSessions','endedSessions'],90);
 }
 if(source==='extension'){
  if(!keys(data,['settings','days'])||!keys(data.settings,['rampEnabled','examDate','baseBudget','minBudget','sites','touchDelay','slowScroll','grayscale','scrollCounting'])||!Array.isArray(data.settings.sites)||data.settings.sites.length>3||!data.settings.sites.every(site=>SITES.has(site))||!integer(data.settings.baseBudget,5,240)||!integer(data.settings.minBudget,1,data.settings.baseBudget)||!(data.settings.examDate===''||validDay(data.settings.examDate)))return false;
  if(!['rampEnabled','touchDelay','slowScroll','grayscale','scrollCounting'].every(key=>typeof data.settings[key]==='boolean'))return false;
  return validDays(data.days,['attempted','continued','abandoned','grantedMinutes','scrollBursts'],90,'siteScrolls',day=>keys(day.siteScrolls,['youtube','instagram','reddit'])&&['youtube','instagram','reddit'].every(site=>integer(day.siteScrolls[site],0,1000000)));
 }
 if(source==='android'){
  if(!keys(data,['plan','days'])||!keys(data.plan,['examDate','baseBudget','minBudget','rampEnabled','targets'])||!(data.plan.examDate===''||validDay(data.plan.examDate))||!integer(data.plan.baseBudget,1,1440)||!integer(data.plan.minBudget,1,data.plan.baseBudget)||typeof data.plan.rampEnabled!=='boolean'||!Array.isArray(data.plan.targets)||data.plan.targets.length>PACKAGES.size||!data.plan.targets.every(name=>PACKAGES.has(name)))return false;
  return validDays(data.days,['attempted','continued','abandoned','scrolls','guidedMinutes','androidReportedMinutes'],90,'appScrolls',day=>keys(day.appScrolls,[...PACKAGES])&&Object.entries(day.appScrolls).every(([name,count])=>PACKAGES.has(name)&&integer(count,0,1000000)));
 }
 return false;
}
function validDays(days,fields,max,extraKey,extra){if(!days||typeof days!=='object'||Array.isArray(days)||Object.keys(days).length>max)return false;return Object.entries(days).every(([date,day])=>validDay(date)&&keys(day,extraKey?[...fields,extraKey]:fields)&&fields.every(key=>integer(day[key]===undefined?0:day[key],0,1000000))&&(!extra||extra(day)));}
export function snapshotBytes(value){return Buffer.byteLength(JSON.stringify(value),'utf8');}
