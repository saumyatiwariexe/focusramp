import test from 'node:test';
import assert from 'node:assert/strict';
import { localDay, dateNumber, daysUntil, budgetFor, validatePlan, newState, restoreState, todayStats } from '../dist/logic.mjs';

const plan = {examName:'Semester finals',examDate:'2026-12-16',baseBudget:60,minBudget:20,rampEnabled:true,adult:true,sites:['YouTube']};
const day = '2026-12-02';
const atNoon = (y,m,d) => new Date(y,m-1,d,12,0,0).getTime();
const event = (type, extra={}) => ({type,label:'Test activity',time:atNoon(2026,12,2),...extra});

test('local days use the local calendar rather than converting to UTC', () => {
  assert.equal(localDay(new Date(2026,11,2,0,1)), day);
  assert.equal(localDay(new Date(2026,11,2,23,59)), day);
});
test('calendar parser rejects overflow, malformed and non-leap dates', () => {
  for(const invalid of ['2026-02-29','2026-04-31','2026-00-10','2026-13-10','2026-1-2','',null]) assert.ok(Number.isNaN(dateNumber(invalid)), String(invalid));
  assert.ok(Number.isFinite(dateNumber('2028-02-29')));
  assert.equal(daysUntil('2027-01-01','2026-12-31'),1);
});
test('day differences use calendar arithmetic across seasonal clock changes', () => {
  assert.equal(daysUntil('2026-03-09','2026-03-07'),2);
  assert.equal(daysUntil('2026-11-02','2026-10-31'),2);
});
test('ramp has exact start, halfway, exam-day and past-exam behavior', () => {
  assert.equal(budgetFor(plan,'2026-12-01'),60);
  assert.equal(budgetFor(plan,day),60);
  assert.equal(budgetFor(plan,'2026-12-09'),40);
  assert.equal(budgetFor(plan,'2026-12-16'),20);
  assert.equal(budgetFor(plan,'2026-12-17'),60);
  assert.equal(budgetFor({...plan,rampEnabled:false},'2026-12-16'),60);
  assert.equal(budgetFor(null,day),null);
});
test('ramp rounds to whole minutes and stays within bounds', () => {
  const p={...plan,baseBudget:47,minBudget:13};
  for(let date=2; date<=16; date++) {
    const value=budgetFor(p,`2026-12-${String(date).padStart(2,'0')}`);
    assert.ok(Number.isInteger(value) && value>=13 && value<=47);
  }
  assert.equal(budgetFor(p,'2026-12-15'),15);
});
test('plan validation enforces adult scope, known sites, dates and budgets', () => {
  assert.equal(validatePlan(plan),true);
  for(const change of [{adult:false},{examName:' '},{examName:'x'.repeat(81)},{examDate:'2026-02-30'},{baseBudget:4},{baseBudget:481},{baseBudget:30.5},{minBudget:61},{sites:[]},{sites:['Unknown']},{rampEnabled:'yes'}]) assert.equal(validatePlan({...plan,...change}),false,JSON.stringify(change));
});
test('fresh states do not share mutable event arrays', () => {
  const one=newState(),two=newState(); one.events.push(event('demo-open'));
  assert.equal(two.events.length,0); assert.equal(two.plan,null); assert.equal(two.activeSession,null);
});
test('restore rejects corrupt JSON, unsupported versions and invalid plans', () => {
  for(const raw of ['not json','null',JSON.stringify({...newState(),version:2}),JSON.stringify({...newState(),plan:{...plan,adult:false}})]) assert.throws(()=>restoreState(raw));
});
test('restore keeps valid plans and active timer durations', () => {
  const start=Date.now()-60000;
  const activeSession={start,end:start+25*60000,minutes:25,task:'Practice questions'};
  const restored=restoreState(JSON.stringify({...newState(),plan,activeSession}));
  assert.deepEqual(restored.plan,plan); assert.deepEqual(restored.activeSession,activeSession);
});
test('restore drops malformed timer durations and retains expired valid timers for completion', () => {
  const start=Date.now()-2*60*60000;
  const activeSession={start,end:start+15*60000,minutes:15,task:'Review'};
  assert.deepEqual(restoreState(JSON.stringify({...newState(),plan,activeSession})).activeSession,activeSession);
  for(const change of [{minutes:17},{end:start+1000},{task:'x'.repeat(101)}]) assert.equal(restoreState(JSON.stringify({...newState(),plan,activeSession:{...activeSession,...change}})).activeSession,null);
});
test('restored completed events require valid minutes, preventing NaN metrics', () => {
  const events=[event('session-completed'),event('session-completed',{minutes:-1}),event('session-completed',{minutes:25})];
  const restored=restoreState(JSON.stringify({...newState(),plan,events}));
  assert.equal(todayStats(restored.events,day).minutes,25);
  assert.equal(todayStats(restored.events,day).sessions,1);
});
test('restoration discards unsupported events and bounds history', () => {
  const events=Array.from({length:2005},(_,i)=>event('demo-open',{label:`Event ${i}`}));
  events.push(event('unknown'),event('demo-leave',{label:'x'.repeat(161)}));
  const restored=restoreState(JSON.stringify({...newState(),events}));
  assert.equal(restored.events.length,2000); assert.equal(restored.events[0].label,'Event 5');
});
test('metrics distinguish timers, simulation choices and earlier days', () => {
  const events=[event('session-completed',{minutes:25}),event('session-ended'),event('demo-open'),event('demo-open'),event('demo-leave'),event('demo-continue'),event('session-completed',{minutes:50,time:atNoon(2026,12,1)})];
  assert.deepEqual(todayStats(events,day),{minutes:25,sessions:1,pauses:2,left:1});
});
test('invalid or future active-session timestamps are not restored', () => {
  for(const start of [Date.now()+86400000,9e15]) {
    const activeSession={start,end:start+15*60000,minutes:15,task:'Invalid'};
    assert.equal(restoreState(JSON.stringify({...newState(),plan,activeSession})).activeSession,null);
  }
});
