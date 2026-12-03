const URL_PATTERN=/^[a-z0-9-]+\.supabase\.co$/;
export function endpoint(value){const url=new URL(value);if(url.protocol!=='https:'||!URL_PATTERN.test(url.hostname)||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw new Error('Use a valid Supabase project URL.');return url.origin;}
export function accessJwt(value){const token=String(value||'');if(!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)||token.length>10000)throw new Error('Sign in again to sync.');return token;}
export function deviceId(storage,key='focusramp.sync.device.v1'){let id=storage.getItem(key);if(!/^[a-f0-9]{32}$/.test(id||'')){id=crypto.randomUUID().replaceAll('-','');storage.setItem(key,id);}return id;}
export async function callCloud(config,token,method,key,body,revision,userId){
  const base=endpoint(config.supabaseUrl), headers={apikey:config.publishableKey,Authorization:`Bearer ${accessJwt(token)}`,'Content-Type':'application/json',Prefer:'return=representation'};
  const url=new URL(`${base}/rest/v1/focusramp_records`);
  url.searchParams.set('select','record_key,payload,revision,updated_at');
  if(key)url.searchParams.set('record_key',`eq.${key}`);
  if(revision)url.searchParams.set('revision',`eq.${revision}`);
  const payload=body===undefined?undefined:method==='POST'?{user_id:userId,record_key:key,payload:body,revision:1}:{payload:body,revision:revision+1,updated_at:new Date().toISOString()};
  const response=await fetch(url,{method,headers,body:payload===undefined?undefined:JSON.stringify(payload),cache:'no-store'});
  const data=await response.json().catch(() => []);
  if(!response.ok)throw new Error(data.message||data.error||`Sync failed (HTTP ${response.status}).`);
  if((method==='PATCH'||method==='DELETE')&&revision&&data.length===0)throw new Error('Cloud data changed on another device. Sync again before replacing it.');
  return data.map(row=>({key:row.record_key,payload:row.payload,revision:row.revision,updatedAt:row.updated_at}));
}
export function webDays(events,today=new Date()){const floor=new Date(today);floor.setHours(0,0,0,0);floor.setDate(floor.getDate()-89);const days={};for(const event of events){if(!['session-completed','session-ended'].includes(event.type)||!Number.isSafeInteger(event.time)||event.time<floor.getTime()||event.time>today.getTime()+60000)continue;const date=new Date(event.time),day=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;const row=days[day]||{completedMinutes:0,completedSessions:0,endedSessions:0};if(event.type==='session-completed'&&Number.isSafeInteger(event.minutes)){row.completedMinutes+=event.minutes;row.completedSessions++;}else if(event.type==='session-ended')row.endedSessions++;days[day]=row;}return days;}
export function cloudSummary(items){const sources={web:{present:false,completedMinutes:0,completedSessions:0,endedSessions:0},extension:{present:false,attempted:0,continued:0,abandoned:0,scrollBursts:0},android:{present:false,attempted:0,continued:0,abandoned:0,scrolls:0,guidedMinutes:0,androidReportedMinutes:0}};for(const item of items||[]){const source=/^source#(web|extension|android)#[a-f0-9]{32}$/.exec(item.key)?.[1];if(!source||!item.payload?.data?.days)continue;sources[source].present=true;for(const day of Object.values(item.payload.data.days)){for(const field of Object.keys(sources[source])){const value=day[field];if(Number.isSafeInteger(value)&&value>=0)sources[source][field]+=value;}}}return sources;}
