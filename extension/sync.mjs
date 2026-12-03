import {CLOUD} from './cloud-config.mjs';
import {projectUrl} from './auth.mjs';

export function validKey(key) {return key==='plan'||/^source#(web|extension|android)#[a-f0-9]{32}$/.test(key);}
export function recordUrl(base,userId, key, revision) {
  if (!/^[0-9a-f-]{36}$/i.test(userId)||key&&!validKey(key)||revision&&(!Number.isSafeInteger(revision)||revision<1)) throw new Error('Invalid cloud record.');
  const query = new URLSearchParams({user_id:`eq.${userId}`});
  if (key) query.set('record_key',`eq.${key}`);
  if (revision) query.set('revision',`eq.${revision}`);
  return `${base}/rest/v1/focusramp_records?${query}`;
}
function accountPath(userId,key,revision) {return recordUrl(projectUrl(),userId,key,revision);}
async function request(url, account, method, body, prefer) {
  if (!/^[0-9a-f-]{36}$/i.test(account?.userId||'')||!/^[A-Za-z0-9_.-]{100,10000}$/.test(account?.accessToken||'')) throw new Error('Sign in to sync this browser.');
  const response=await fetch(url,{method,cache:'no-store',headers:{apikey:CLOUD.publishableKey,Authorization:`Bearer ${account.accessToken}`,...(body?{'Content-Type':'application/json'}:{}),...(prefer?{Prefer:prefer}:{})},body:body?JSON.stringify(body):undefined});
  const result=await response.json().catch(() => []);
  if (!response.ok) throw new Error(response.status===409?'Cloud record changed on another device. Sync again.':result.message||`Cloud request failed (${response.status}).`);
  if (!Array.isArray(result)) throw new Error('Cloud response was unexpected.');
  return result;
}
export async function listRecords(account) {
  const url=new URL(accountPath(account.userId));url.searchParams.set('select','record_key,payload,revision');
  const rows=await request(url,account,'GET');
  return rows.map(row => ({key:row.record_key,payload:row.payload,revision:row.revision})).filter(row => validKey(row.key));
}
export async function putRecord(account,key,payload,revision=0) {
  if (!validKey(key)||!Number.isSafeInteger(revision)||revision<0) throw new Error('Invalid cloud record.');
  const row={user_id:account.userId,record_key:key,payload,revision:revision+1};
  const rows=await request(revision?accountPath(account.userId,key,revision):`${projectUrl()}/rest/v1/focusramp_records`,account,revision?'PATCH':'POST',row,'return=representation');
  if (rows.length!==1) throw new Error('Cloud record changed on another device. Sync again.');
  return rows[0];
}
export async function deleteRecords(account) {await request(accountPath(account.userId),account,'DELETE',undefined,'return=representation');}
export function webDays(events,today=new Date()){const floor=new Date(today);floor.setHours(0,0,0,0);floor.setDate(floor.getDate()-89);const days={};for(const event of events){if(!['session-completed','session-ended'].includes(event.type)||!Number.isSafeInteger(event.time)||event.time<floor.getTime()||event.time>today.getTime()+60000)continue;const date=new Date(event.time),day=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;const row=days[day]||{completedMinutes:0,completedSessions:0,endedSessions:0};if(event.type==='session-completed'&&Number.isSafeInteger(event.minutes)){row.completedMinutes+=event.minutes;row.completedSessions++;}else if(event.type==='session-ended')row.endedSessions++;days[day]=row;}return days;}
export function cloudSummary(items){const sources={web:{present:false,completedMinutes:0,completedSessions:0,endedSessions:0},extension:{present:false,attempted:0,continued:0,abandoned:0,scrollBursts:0},android:{present:false,attempted:0,continued:0,abandoned:0,scrolls:0,guidedMinutes:0,androidReportedMinutes:0}};for(const item of items||[]){const source=/^source#(web|extension|android)#[a-f0-9]{32}$/.exec(item.key)?.[1];if(!source||!item.payload?.data?.days)continue;sources[source].present=true;for(const day of Object.values(item.payload.data.days)){for(const field of Object.keys(sources[source])){const value=day[field];if(Number.isSafeInteger(value)&&value>=0)sources[source][field]+=value;}}}return sources;}
