import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { summary, activityDays, weekData } from '../dist/stats.mjs';

const completed = (date, minutes = 25) => ({ type: 'session-completed', minutes, time: new Date(`${date}T12:00:00`).getTime() });

test('empty data produces zero totals and complete zero-filled ranges', () => {
  assert.deepEqual(summary([], '2026-12-03'), { totalMinutes: 0, totalSessions: 0, activeDays: 0, streak: 0 });
  const days = activityDays([], '2026-12-03');
  assert.equal(days.length, 84);
  assert.equal(days.at(-1).date, '2026-12-03');
  assert.ok(days.every(day => day.minutes === 0 && day.sessions === 0));
  assert.equal(weekData([], '2026-12-03').days.length, 7);
});

test('only supported completed sessions count, not demos, early endings or malformed entries', () => {
  const valid = completed('2026-12-03');
  const events = [valid, completed('2026-12-03', 15), null, {},
    { ...valid, type: 'session-ended' }, { ...valid, type: 'demo-open' },
    { ...valid, type: 'demo-leave' }, { ...valid, type: 'demo-continue' },
    { ...valid, minutes: undefined }, { ...valid, minutes: '25' },
    { ...valid, minutes: 20 }, { ...valid, minutes: -25 },
    { ...valid, time: NaN }, { ...valid, time: Infinity },
    { ...valid, time: 9e15 }, { ...valid, time: String(valid.time) }];
  assert.deepEqual(summary(events, '2026-12-03'), { totalMinutes: 40, totalSessions: 2, activeDays: 1, streak: 1 });
});

test('all-time summary excludes future calendar dates and counts unique active days', () => {
  const events = [completed('2025-01-01', 50), completed('2026-12-02', 15), completed('2026-12-02', 45), completed('2026-12-04', 25)];
  assert.deepEqual(summary(events, '2026-12-03'), { totalMinutes: 110, totalSessions: 3, activeDays: 2, streak: 1 });
});

test('streak starts today when active and traverses weekends without gaps', () => {
  const events = ['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30'].map(date => completed(date));
  assert.equal(summary(events, '2026-11-30').streak, 4);
  assert.equal(summary(events, '2026-12-01').streak, 4);
  assert.equal(summary(events, '2026-12-02').streak, 0);
});

test('a missing calendar day breaks a streak even with older activity', () => {
  const events = ['2026-11-28', '2026-11-30', '2026-12-01'].map(date => completed(date));
  assert.equal(summary(events, '2026-12-01').streak, 2);
  assert.equal(summary(events, '2026-12-02').streak, 2);
});

test('heatmap range is inclusive, ordered and excludes older activity from its cells', () => {
  const events = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map(date => completed(date, 15));
  assert.deepEqual(activityDays(events, '2026-12-03', 3), [
    { date: '2026-12-01', minutes: 15, sessions: 1 },
    { date: '2026-12-02', minutes: 15, sessions: 1 },
    { date: '2026-12-03', minutes: 15, sessions: 1 },
  ]);
  assert.deepEqual(activityDays(events, '2026-12-03', 1), [{ date: '2026-12-03', minutes: 15, sessions: 1 }]);
});

test('current week runs Monday to Sunday with future days fixed at zero', () => {
  const events = [completed('2026-11-30', 15), completed('2026-12-02', 25), completed('2026-12-06', 50)];
  const week = weekData(events, '2026-12-03');
  assert.equal(week.start, '2026-11-30');
  assert.equal(week.end, '2026-12-06');
  assert.equal(week.totalMinutes, 40);
  assert.equal(week.totalSessions, 2);
  assert.deepEqual(week.days.at(-1), { date: '2026-12-06', minutes: 0, sessions: 0 });
});

test('Sunday stays in the prior Monday week; Monday starts a new week', () => {
  assert.equal(weekData([], '2026-12-06').start, '2026-11-30');
  assert.equal(weekData([], '2026-12-07').start, '2026-12-07');
});

test('previous week offset crosses year boundaries and totals only that week', () => {
  const events = [completed('2026-12-27', 45), completed('2026-12-28', 15), completed('2027-01-01', 25), completed('2027-01-04', 50)];
  const week = weekData(events, '2027-01-04', -1);
  assert.equal(week.start, '2026-12-28');
  assert.equal(week.end, '2027-01-03');
  assert.equal(week.totalMinutes, 40);
  assert.equal(week.totalSessions, 2);
  assert.equal(weekData(events, '2027-01-04', 1).totalMinutes, 0);
});

test('heatmap includes leap day and uses calendar increments', () => {
  assert.deepEqual(activityDays([], '2028-03-01', 3).map(day => day.date), ['2028-02-28', '2028-02-29', '2028-03-01']);
});

test('local timestamp grouping and calendar arithmetic survive a daylight-saving change', () => {
  const moduleUrl = new URL('../dist/stats.mjs', import.meta.url).href;
  const code = `import {summary,activityDays} from ${JSON.stringify(moduleUrl)};
    const events = [
      {type:'session-completed',minutes:15,time:Date.parse('2026-03-08T04:30:00Z')},
      {type:'session-completed',minutes:25,time:new Date(2026,2,8,12).getTime()},
      {type:'session-completed',minutes:45,time:new Date(2026,2,9,12).getTime()}
    ];
    console.log(JSON.stringify({summary:summary(events,'2026-03-09'),days:activityDays(events,'2026-03-09',3)}));`;
  const result = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', env: { ...process.env, TZ: 'America/New_York' } }));
  assert.equal(result.summary.streak, 3);
  assert.deepEqual(result.days, [
    { date: '2026-03-07', minutes: 15, sessions: 1 },
    { date: '2026-03-08', minutes: 25, sessions: 1 },
    { date: '2026-03-09', minutes: 45, sessions: 1 },
  ]);
});

test('invalid calendar parameters fail explicitly; input events remain unchanged', () => {
  for (const today of ['2026-02-29', '2026-04-31', '2026-13-01', '2026-1-1', '', null]) assert.throws(() => summary([], today), RangeError);
  for (const days of [0, -1, 1.5, Infinity, 3661]) assert.throws(() => activityDays([], '2026-12-03', days), RangeError);
  for (const offset of [0.5, NaN, 5201]) assert.throws(() => weekData([], '2026-12-03', offset), RangeError);
  const events = Object.freeze([Object.freeze(completed('2026-12-03'))]);
  assert.equal(summary(events, '2026-12-03').totalMinutes, 25);
  assert.equal(summary(null, '2026-12-03').totalMinutes, 0);
});
