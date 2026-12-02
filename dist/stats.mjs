// Calendar-based dashboard statistics. Demo choices and early-ended timers are
// never evidence of completed focus. All timestamps are grouped in local time.
import { localDay } from './logic.mjs';

const DAY_MS = 86_400_000;
const COMPLETED_MINUTES = new Set([15, 25, 45, 50]);

function ordinal(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return NaN;
  return date.getTime() / DAY_MS;
}

function checkedToday(today) {
  const day = ordinal(today);
  if (!Number.isFinite(day)) throw new RangeError('today must be a valid YYYY-MM-DD calendar date');
  return day;
}

function dateAt(day) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

function completedByDay(events, today) {
  const result = new Map();
  if (!Array.isArray(events)) return result;
  for (const event of events) {
    if (!event || event.type !== 'session-completed' || !COMPLETED_MINUTES.has(event.minutes) || !Number.isFinite(event.time)) continue;
    const timestamp = new Date(event.time);
    if (!Number.isFinite(timestamp.getTime())) continue;
    const day = ordinal(localDay(timestamp));
    if (!Number.isFinite(day) || day > today) continue;
    const previous = result.get(day) || { minutes: 0, sessions: 0 };
    result.set(day, { minutes: previous.minutes + event.minutes, sessions: previous.sessions + 1 });
  }
  return result;
}

function dayRows(byDay, start, count) {
  return Array.from({ length: count }, (_, index) => {
    const day = start + index;
    return { date: dateAt(day), ...(byDay.get(day) || { minutes: 0, sessions: 0 }) };
  });
}

/** Lifetime totals over the supplied retained events, through today's date. */
export function summary(events, today = localDay()) {
  const end = checkedToday(today);
  const byDay = completedByDay(events, end);
  let totalMinutes = 0, totalSessions = 0, streak = 0;
  for (const day of byDay.values()) {
    totalMinutes += day.minutes;
    totalSessions += day.sessions;
  }
  let cursor = byDay.has(end) ? end : end - 1;
  while (byDay.has(cursor)) { streak++; cursor--; }
  return { totalMinutes, totalSessions, activeDays: byDay.size, streak };
}

/** Chronological daily rows, including today and zero-activity dates. */
export function activityDays(events, today = localDay(), days = 84) {
  const end = checkedToday(today);
  if (!Number.isSafeInteger(days) || days < 1 || days > 3660) throw new RangeError('days must be an integer from 1 to 3660');
  return dayRows(completedByDay(events, end), end - days + 1, days);
}

/** Monday–Sunday week; offset -1 selects the preceding week. */
export function weekData(events, today = localDay(), offset = 0) {
  const endOfKnownDays = checkedToday(today);
  if (!Number.isSafeInteger(offset) || Math.abs(offset) > 5200) throw new RangeError('offset must be an integer from -5200 to 5200');
  const weekday = new Date(endOfKnownDays * DAY_MS).getUTCDay();
  const start = endOfKnownDays - (weekday + 6) % 7 + offset * 7;
  const days = dayRows(completedByDay(events, endOfKnownDays), start, 7);
  return {
    start: days[0].date,
    end: days[6].date,
    days,
    totalMinutes: days.reduce((total, day) => total + day.minutes, 0),
    totalSessions: days.reduce((total, day) => total + day.sessions, 0),
  };
}

/** Seven-day outcomes, excluding demonstrations and unfinished active timers. */
export function recentInsights(events, today = localDay()) {
  const end=checkedToday(today), rows=activityDays(events,today,14);
  const previous=rows.slice(0,7), current=rows.slice(7);
  const minutes=current.reduce((sum,day)=>sum+day.minutes,0);
  const previousMinutes=previous.reduce((sum,day)=>sum+day.minutes,0);
  const active=current.filter(day=>day.sessions>0);
  const completed=current.reduce((sum,day)=>sum+day.sessions,0);
  let ended=0;
  for(const event of Array.isArray(events)?events:[]){
    if(event?.type!=='session-ended'||!Number.isFinite(event.time))continue;
    const date=new Date(event.time);if(!Number.isFinite(date.getTime()))continue;
    const day=ordinal(localDay(date));if(day>=end-6&&day<=end)ended++;
  }
  const best=active.reduce((best,day)=>!best||day.minutes>best.minutes?day:best,null);
  return {minutes,previousMinutes,change:minutes-previousMinutes,completed,ended,completionRate:completed+ended?Math.round(completed/(completed+ended)*100):null,averageActiveDay:active.length?Math.round(minutes/active.length):0,bestDay:best};
}
