import {requireAccount, localDataKey, userId, SESSION_KEY} from './auth.mjs';
const activeAccount=await requireAccount();
import {SITES, localDay, daysUntil, budgetFor, validatePlan, newState, restoreState, todayStats, previewSettings} from './logic.mjs';
import {summary, activityDays, weekData, recentInsights} from './stats.mjs';
const $=id=>document.getElementById(id), KEY=localDataKey(activeAccount.userId);
let state=newState(), saveAvailable=true, startupWarning='', toastTimeout, pauseEnd=0, pauseResolved=false;
try{const saved=localStorage.getItem(KEY);if(saved)state=restoreState(saved);}catch(error){saveAvailable=false;startupWarning='Saved data could not be read. This is a temporary fresh session until a new plan is successfully saved.';}
function assertAccount(){if(userId()!==activeAccount.userId){document.body.dataset.auth="pending";location.replace("./app.html");throw new Error("The signed-in account changed.");}}
function readLatest(){assertAccount();if(!saveAvailable)return;try{const raw=localStorage.getItem(KEY);state=raw?restoreState(raw):newState();}catch(error){/* Keep a temporary in-memory session when storage is denied or damaged. */}}
function withState(change){const run=()=>{readLatest();return change();};if(navigator.locks)return navigator.locks.request(KEY,run);return Promise.resolve(run());}
function onMutation(id,event,handler){$(id).addEventListener(event,e=>{if(event==='submit'||event==='cancel')e.preventDefault();withState(()=>handler(e)).catch(()=>notify('This change could not be saved. Please try again.'));});}
function notify(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>$('toast').hidden=true,6500);}
function save(){assertAccount();try{localStorage.setItem(KEY,JSON.stringify(state));if(!saveAvailable){saveAvailable=true;updateStorageStatus();}}catch(error){saveAvailable=false;updateStorageStatus();notify('Browser storage is unavailable. Changes will last only until this page closes.');}}
function updateStorageStatus(){document.querySelector('.local-note').textContent=saveAvailable?'Stored on this device':'Temporary session only';}
function record(type,label,extra={}){state.events.push({type,label,time:Date.now(),...extra});state.events=state.events.slice(-2000);save();renderActivity();}
function go(view){location.hash=view;renderView();}
function renderView(){let view=location.hash.slice(1);if(!['today','plan','privacy','tools'].includes(view))view='today';document.querySelectorAll('.view').forEach(node=>node.hidden=node.id!==`${view}-view`);document.querySelectorAll('.nav-link').forEach(node=>{node.classList.toggle('selected',node.dataset.view===view);if(node.dataset.view===view)node.setAttribute('aria-current','page');else node.removeAttribute('aria-current');});if(view==='plan')fillPlan();if(view==='tools')renderPreview();}
function formatDate(date,options={month:'long',day:'numeric',year:'numeric'}){return new Intl.DateTimeFormat(undefined,options).format(new Date(`${date}T12:00:00`));}
function fillPlan(){const p=state.plan;if(!p)return;$('exam-name').value=p.examName;$('exam-date').value=p.examDate;$('base-budget').value=p.baseBudget;$('min-budget').value=p.minBudget;$('ramp-enabled').checked=p.rampEnabled;$('adult-consent').checked=p.adult;document.querySelectorAll('input[name=sites]').forEach(n=>n.checked=p.sites.includes(n.value));}
function render(){const p=state.plan;$('first-run').hidden=Boolean(p);$('today-date').textContent=new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric'}).format(new Date());$('exam-summary').replaceChildren();const title=document.createElement('h3');title.className='exam-title';title.textContent=p?p.examName:'No exam set';$('exam-summary').append(title);const date=document.createElement('p');date.className='exam-date';date.textContent=p?formatDate(p.examDate):'Add your next exam date.';$('exam-summary').append(date);const countdown=document.createElement('span');countdown.className='countdown';const days=p?daysUntil(p.examDate):null;countdown.textContent=!p?'Start with a plan':days<0?'Exam finished':days===0?'Your exam is today':`${days} ${days===1?'day':'days'} to go`;$('exam-summary').append(countdown);$('budget-value').textContent=p?`${budgetFor(p)} min`:'—';$('budget-description').textContent=!p?'Add an exam to see your plan.':!p.rampEnabled?'Exam ramp is off. Your usual budget stays the same.':days<0?'Your exam has passed. Your usual budget is restored.':days>14?'Your budget begins easing down 14 days before the exam.':'Your budget eases down as your exam gets closer.';$('ramp-status').textContent=p?(p.rampEnabled?'Exam ramp on':'Exam ramp off'):'No plan yet';renderChart();$('demo-targets').replaceChildren();(p?.sites||['YouTube','Instagram']).forEach(site=>{const chip=document.createElement('span');chip.className='target-chip';chip.textContent=site;$('demo-targets').append(chip);});renderTimer();renderActivity();renderPreview();}
function renderChart(){const chart=$('ramp-chart');chart.replaceChildren();const p=state.plan;if(!p){const empty=document.createElement('p');empty.className='chart-empty';empty.textContent='Add an exam to see your planned screen-time allowance.';chart.append(empty);return;}const offsets=[0,2,4,7,10,12,14];offsets.forEach(offset=>{const day=new Date();day.setDate(day.getDate()+offset);const amount=budgetFor(p,localDay(day));const column=document.createElement('div');column.className='ramp-column';const value=document.createElement('span');value.className='ramp-value';value.textContent=`${amount}m`;const bar=document.createElement('div');bar.className='ramp-bar';bar.style.height=`${Math.max(10,amount/p.baseBudget*105)}px`;bar.setAttribute('aria-hidden','true');const label=document.createElement('span');label.className='ramp-label';label.textContent=offset===0?'Today':new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(day);column.append(value,bar,label);chart.append(column);});$('ramp-note').textContent='Planned minutes for distracting sites. After your exam, the usual budget returns.';}
let weekOffset=0;
function renderActivity(){
  const stats=todayStats(state.events), totals=summary(state.events);
  $('focus-minutes').textContent=stats.minutes;$('sessions-completed').textContent=stats.sessions;
  $('pauses-tried').textContent=stats.pauses;$('pauses-left').textContent=stats.left;
  $('stats-total-minutes').textContent=totals.totalMinutes.toLocaleString();
  $('stats-total-sessions').textContent=totals.totalSessions.toLocaleString();
  $('stats-streak').textContent=totals.streak;$('stats-active-days').textContent=totals.activeDays;if($('heatmap-empty'))$('heatmap-empty').hidden=totals.totalSessions>0;
  renderProgress();renderInsights();
  const list=$('activity-log');list.replaceChildren();
  const events=state.events.filter(e=>e.type==='session-completed'||e.type==='session-ended').slice(-5).reverse();
  if(!events.length){const empty=document.createElement('p');empty.className='activity-empty';empty.textContent='Your first completed session will appear here.';list.append(empty);}
  events.forEach(event=>{const row=document.createElement('div');row.className='activity-entry';const label=document.createElement('span');label.textContent=event.type==='session-ended'?'Session ended early':event.label.replace('timer completed','completed');const time=document.createElement('time');time.dateTime=new Date(event.time).toISOString();time.textContent=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(event.time));row.append(label,time);list.append(row);});
}
function renderProgress(){
  const today=localDay(), week=weekData(state.events,today,weekOffset);
  const fmt=d=>formatDate(d,{month:'short',day:'numeric'});
  $('week-label').textContent=`${fmt(week.start)} – ${fmt(week.end)}`;
  $('weekly-total').textContent=week.totalMinutes;if($('weekly-empty'))$('weekly-empty').hidden=week.totalSessions>0;
  $('week-next').disabled=weekOffset===0;
  const chart=$('weekly-chart');chart.replaceChildren();const max=Math.max(30,...week.days.map(d=>d.minutes));
  week.days.forEach(day=>{const column=document.createElement('div');column.className='week-column';column.dataset.date=day.date;column.dataset.minutes=day.minutes;
    const value=document.createElement('span');value.className='week-value';value.textContent=day.minutes?`${day.minutes}m`:'0';
    const bar=document.createElement('div');bar.className='week-bar';bar.style.height=`${Math.max(3,day.minutes/max*110)}px`;bar.dataset.empty=day.minutes===0;bar.title=`${fmt(day.date)}: ${day.minutes} minutes`;bar.setAttribute('aria-hidden','true');
    const label=document.createElement('span');label.className='week-day';label.textContent=formatDate(day.date,{weekday:'short'});
    column.setAttribute('aria-label',`${fmt(day.date)}: ${day.minutes} minutes, ${day.sessions} completed sessions`);column.append(value,bar,label);chart.append(column);
  });
  const days=activityDays(state.events,today,84), heatmap=$('activity-heatmap');heatmap.replaceChildren();
  // Align columns with calendar weeks. Padding is not represented as an inactive day.
  const offset=(new Date(`${days[0].date}T12:00:00`).getDay()+6)%7;
  const slots=[...Array(offset).fill(null),...days];while(slots.length%7)slots.push(null);
  for(let i=0;i<slots.length;i+=7){const column=document.createElement('div');column.className='heatmap-week';
    slots.slice(i,i+7).forEach(day=>{const cell=document.createElement(day?'button':'span');cell.className='heatmap-cell';
      if(day){const level=day.minutes===0?0:day.minutes<25?1:day.minutes<50?2:day.minutes<90?3:4;cell.dataset.level=level;cell.dataset.date=day.date;cell.dataset.minutes=day.minutes;cell.type='button';
        const description=`${fmt(day.date)}: ${day.minutes} minutes · ${day.sessions} sessions`;cell.title=description;cell.setAttribute('aria-label',description);cell.addEventListener('click',()=>{$('heatmap-range').textContent=description;});
      }else{cell.style.visibility='hidden';cell.setAttribute('aria-hidden','true');}column.append(cell);
    });heatmap.append(column);
  }
  $('heatmap-range').textContent=`${fmt(days[0].date)} – ${fmt(today)} · Select a day for details`;
}
$('week-previous').addEventListener('click',()=>{weekOffset--;renderProgress();});
$('week-next').addEventListener('click',()=>{weekOffset=Math.min(0,weekOffset+1);renderProgress();});
let completionPending=false;
function renderTimer(){
  const session=state.activeSession;
  if(session && Date.now()>=session.end && !completionPending){
    completionPending=true;
    withState(()=>{
      const latest=state.activeSession;
      if(latest && state.plan && latest.start===session.start && latest.end===session.end && Date.now()>=latest.end){
        state.activeSession=null;
        record('session-completed',latest.minutes+'-minute timer completed'+(latest.task?' | '+latest.task:''),{minutes:latest.minutes,time:latest.end});
        notify('Session complete. Your stats are updated.');
      }
    }).catch(()=>notify('Timer completion could not be saved. Reload to retry.')).finally(()=>{completionPending=false;});
  }
  const active=state.activeSession,seconds=active?Math.max(0,Math.ceil((active.end-Date.now())/1000)):Number($('session-length').value)*60;const minutes=String(Math.floor(seconds/60)).padStart(2,'0'), remainder=String(seconds%60).padStart(2,'0');$('timer').replaceChildren(document.createTextNode(minutes));const colon=document.createElement('span');colon.textContent=':';$('timer').append(colon,document.createTextNode(remainder));$('timer').setAttribute('aria-label',`${Number(minutes)} minutes ${Number(remainder)} seconds remaining`);$('start-session').hidden=Boolean(active);$('end-session').hidden=!active;$('session-length').disabled=Boolean(active);$('focus-task').disabled=Boolean(active);$('session-status').textContent=active?'Focus session running':'Ready when you are';if(active)$('focus-task').value=active.task;document.title=active?`${minutes}:${remainder} · FocusRamp`:'FocusRamp | Dashboard';}
onMutation('plan-form','submit',event=>{event.preventDefault();const plan={examName:$('exam-name').value.trim(),examDate:$('exam-date').value,baseBudget:Number($('base-budget').value),minBudget:Number($('min-budget').value),rampEnabled:$('ramp-enabled').checked,adult:$('adult-consent').checked,sites:[...document.querySelectorAll('input[name=sites]:checked')].map(n=>n.value),preview:previewSettings(state.plan)};let message='';if(plan.minBudget>plan.baseBudget)message='Your exam-day budget must be no greater than your usual budget.';else if(plan.sites.length===0)message='Choose at least one site to personalize your pause demo.';else if(daysUntil(plan.examDate)<0)message='Choose today or a future exam date.';else if(!validatePlan(plan))message='Check your plan details and confirm that you are 18 or older.';$('form-error').textContent=message;if(message)return;state.plan=plan;save();render();go('today');notify('Exam plan saved.');});
$('edit-plan').addEventListener('click',()=>go('plan'));$('setup-plan').addEventListener('click',()=>go('plan'));
onMutation('start-session','click',()=>{if(state.activeSession){renderTimer();notify('A focus timer is already running in this browser.');return;}if(!state.plan){go('plan');notify('Create your plan and confirm you are 18 or older to begin.');return;}const minutes=Number($('session-length').value);if(![15,25,45,50].includes(minutes))return;const now=Date.now();state.activeSession={start:now,end:now+minutes*60000,minutes,task:$('focus-task').value.trim().slice(0,100)};save();renderTimer();notify('Your timer has started. It will keep time if you reload this page.');});
onMutation('end-session','click',()=>{const session=state.activeSession;if(!session)return;state.activeSession=null;record('session-ended','Timer ended early · not counted as a completed session');renderTimer();notify('Session ended. You can start again when you are ready.');});$('session-length').addEventListener('change',renderTimer);
function openPause(){if(!state.plan){go('plan');notify('Create your plan and confirm you are 18 or older to try the demo.');return;}pauseResolved=false;pauseEnd=Date.now()+10000;$('pause-intention').value='';$('pause-description').textContent=`You're about to open ${state.plan.sites[0]}. Take a breath and choose what comes next.`;record('demo-open','Demo pause opened');renderPause();$('pause-dialog').showModal();}
function resolvePause(choice){if(pauseResolved)return;if(!state.plan){pauseResolved=true;pauseEnd=0;$('pause-dialog').close();notify('Your plan was removed. The demo is closed.');return;}pauseResolved=true;const labels={leave:'Demo · chose to return to focus',continue:'Demo · chose to continue',dismiss:'Demo · pause dismissed'};record(`demo-${choice}`,labels[choice]);$('pause-dialog').close();notify(choice==='leave'?'Demo complete. You chose to leave.':choice==='continue'?'Demo complete. No website was opened.':'Demo closed. You are always free to leave.');}
function renderPause(){if(!pauseEnd)return;const seconds=Math.max(0,Math.ceil((pauseEnd-Date.now())/1000));$('pause-countdown').textContent=seconds===0?'Ready':seconds;$('pause-countdown').style.fontSize=seconds===0?'54px':'';$('continue-pause').disabled=seconds>0;$('continue-pause').textContent=seconds>0?`Continue in ${seconds}s`:'Continue demo';}
onMutation('try-pause','click',openPause);onMutation('leave-pause','click',()=>resolvePause('leave'));onMutation('close-pause','click',()=>resolvePause('dismiss'));onMutation('continue-pause','click',()=>{if(Date.now()>=pauseEnd)resolvePause('continue');});onMutation('pause-dialog','cancel',event=>{event.preventDefault();resolvePause('dismiss');});
$('export-data').addEventListener('click',()=>{const blob=new Blob([JSON.stringify({...state,exportedAt:new Date().toISOString(),scope:'FocusRamp web dashboard only. Extension data is stored separately.'},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`focusramp-${localDay()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Your local data export is ready.');});$('delete-data').addEventListener('click',()=>$('delete-dialog').showModal());$('cancel-delete').addEventListener('click',()=>$('delete-dialog').close());onMutation('confirm-delete','click',()=>{try{localStorage.removeItem(KEY);}catch(error){notify('Browser storage could not be cleared. Use your browser settings to delete site data.');$('delete-dialog').close();return;}state=newState();$('plan-form').reset();$('focus-task').value='';$('delete-dialog').close();render();go('today');window.dispatchEvent(new Event('focusramp:localdeleted'));notify('Your local plan and activity have been deleted.');});
window.addEventListener('focusramp:authchange',()=>{if(userId()!==activeAccount.userId){document.body.dataset.auth='pending';location.replace('./app.html');}});window.addEventListener('hashchange',renderView);window.addEventListener('storage',event=>{if(event.key===SESSION_KEY){if(userId()!==activeAccount.userId){document.body.dataset.auth='pending';location.replace('./app.html');}return;}if(event.key!==KEY)return;try{state=event.newValue?restoreState(event.newValue):newState();if(!event.newValue){pauseResolved=true;pauseEnd=0;$('pause-dialog').close();$('plan-form').reset();$('focus-task').value='';}render();}catch(error){notify('Another tab saved data that could not be read. Reload before making changes.');}});
function renderInsights(){
  const value=recentInsights(state.events);
  $('completion-rate').textContent=value.completionRate===null?'No sessions yet':value.completionRate+'% completed';
  $('outcome-completed-count').textContent=value.completed;$('outcome-ended-count').textContent=value.ended;
  const total=value.completed+value.ended;
  $('outcome-completed').style.width=(total?value.completed/total*100:0)+'%';
  $('outcome-ended').style.width=(total?value.ended/total*100:0)+'%';
  $('outcome-chart').setAttribute('aria-label',total?value.completed+' completed and '+value.ended+' ended early in the last seven days':'No recorded session outcomes in the last seven days');
  $('week-change').textContent=!value.minutes&&!value.previousMinutes?'No completed sessions yet':value.change===0?'Same number of minutes':(value.change>0?'+':'')+value.change+' min';
  $('week-change').dataset.direction=value.change>0?'up':value.change<0?'down':'flat';
  $('active-day-average').textContent=value.averageActiveDay+' min';
  $('best-study-day').textContent=value.bestDay?formatDate(value.bestDay.date,{weekday:'short',month:'short',day:'numeric'})+' - '+value.bestDay.minutes+' min':'No activity yet';
}
let previewScrollCount=0,lastPreviewScroll=-Infinity,ignorePreviewScrollUntil=0,previewReactionTimer=null,previewGeneration=0;
function cancelPreviewReaction(){clearTimeout(previewReactionTimer);previewGeneration++;$('preview-reaction').disabled=!state.plan;}
function renderPreview(){
  if(!state.plan)previewScrollCount=0;
  const settings=previewSettings(state.plan);
  for(const [id,key]of [['preview-touch-delay','touchDelay'],['preview-grayscale','grayscale'],['preview-scroll-counting','scrollCounting']]){$(id).checked=settings[key];$(id).disabled=!state.plan;}
  $('sample-feed').classList.toggle('is-grayscale',settings.grayscale&&Boolean(state.plan));
  $('preview-setup-note').hidden=Boolean(state.plan);
  $('preview-reaction').disabled=!state.plan||Boolean(previewReactionTimer);
  $('disable-preview-delay').hidden=!settings.touchDelay||!state.plan;
  if(!settings.touchDelay||!state.plan){cancelPreviewReaction();previewReactionTimer=null;}
  $('preview-response').textContent=settings.touchDelay&&state.plan?'350 ms response delay':'Immediate response';
  $('preview-scroll-count').textContent=previewScrollCount;
}
for(const [id,key]of [['preview-touch-delay','touchDelay'],['preview-grayscale','grayscale'],['preview-scroll-counting','scrollCounting']]){
  onMutation(id,'change',()=>{if(!state.plan){renderPreview();return;}state.plan.preview={...previewSettings(state.plan),[key]:$(id).checked};save();renderPreview();});
}
onMutation('disable-preview-delay','click',()=>{if(state.plan){state.plan.preview={...previewSettings(state.plan),touchDelay:false};save();}renderPreview();});
$('preview-reaction').addEventListener('click',()=>{
  if(!state.plan)return;const delay=previewSettings(state.plan).touchDelay?350:0;const generation=++previewGeneration;
  const complete=()=>{if(generation!==previewGeneration)return;previewReactionTimer=null;$('preview-reaction').disabled=false;$('preview-response').textContent=delay?'Reaction applied after 350 ms':'Reaction applied immediately';};
  if(delay){$('preview-reaction').disabled=true;$('preview-response').textContent='Waiting 350 ms...';previewReactionTimer=setTimeout(complete,delay);}else complete();
});
$('sample-feed').addEventListener('scroll',()=>{
  const now=performance.now();if(!state.plan||!previewSettings(state.plan).scrollCounting||now<ignorePreviewScrollUntil||now-lastPreviewScroll<300)return;
  lastPreviewScroll=now;previewScrollCount++;$('preview-scroll-count').textContent=previewScrollCount;
},{passive:true});
$('reset-preview').addEventListener('click',()=>{previewScrollCount=0;lastPreviewScroll=-Infinity;ignorePreviewScrollUntil=performance.now()+350;$('sample-feed').scrollTop=0;cancelPreviewReaction();previewReactionTimer=null;renderPreview();});

window.addEventListener('focusramp:use-cloud-plan',event=>{const cloud=event.detail,plan={...cloud,sites:state.plan?.sites||['YouTube','Instagram'],preview:previewSettings(state.plan)};if(!validatePlan(plan))return;withState(()=>{state.plan=plan;save();render();notify('Cloud exam plan applied.');}).catch(()=>notify('Cloud plan could not be saved here.'));});
window.addEventListener('focusramp:import-legacy',()=>{withState(()=>{if(state.plan||state.events.length||state.activeSession){notify('This account already has local data. Export it and clear this account before importing previous browser data.');return;}const raw=localStorage.getItem('focusramp.web.v1');if(!raw){notify('No previous browser data was found.');return;}const old=restoreState(raw);old.activeSession=null;state=old;save();render();notify('Previous browser data copied into this account. The original remains untouched.');}).catch(()=>notify('Previous browser data could not be imported.'));});
let lastDay=localDay();setInterval(()=>{renderTimer();if($('pause-dialog').open)renderPause();if(localDay()!==lastDay){lastDay=localDay();render();}},500);render();renderView();updateStorageStatus();if(!navigator.locks){document.querySelector('.local-note').textContent='Use one tab at a time';}if(startupWarning)notify(startupWarning);
