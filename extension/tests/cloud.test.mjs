import test from 'node:test';
import assert from 'node:assert/strict';
import {configured, localLogoutPath, projectUrl} from '../auth.mjs';
import {cloudSummary, recordUrl, validKey} from '../sync.mjs';

test('account features stay disabled without public Supabase configuration', () => {
  assert.equal(configured(), false);
  assert.throws(() => projectUrl(), /not connected/);
});

test('sign-out revokes only the current Supabase session', () => {
  const path = new URL(localLogoutPath(), 'https://project.supabase.co/auth/v1/');
  assert.equal(path.pathname, '/auth/v1/logout');
  assert.equal(path.searchParams.get('scope'), 'local');
});

test('record filters are user-scoped and revision-scoped', () => {
  const user = 'c6e94d1a-292d-42df-8a3c-dde5fa3fb3b9';
  const key = `source#extension#${'a'.repeat(32)}`;
  assert.equal(validKey(key), true);
  const url = new URL(recordUrl('https://project.supabase.co', user, key, 4));
  assert.equal(url.pathname, '/rest/v1/focusramp_records');
  assert.equal(url.searchParams.get('user_id'), `eq.${user}`);
  assert.equal(url.searchParams.get('record_key'), `eq.${key}`);
  assert.equal(url.searchParams.get('revision'), 'eq.4');
  assert.equal(validKey('source#other#' + 'a'.repeat(32)), false);
  assert.throws(() => recordUrl('https://project.supabase.co', user, 'other-user-record'), /Invalid/);
  assert.throws(() => recordUrl('https://project.supabase.co', 'not-a-user', key), /Invalid/);
});

test('cross-device totals stay separated by source and ignore malformed values', () => {
  const suffix = 'a'.repeat(32);
  const summary = cloudSummary([
    {key:`source#extension#${suffix}`,payload:{data:{days:{'2026-12-03':{scrollBursts:12,attempted:2}}}}},
    {key:`source#android#${suffix}`,payload:{data:{days:{'2026-12-03':{scrolls:7}}}}},
    {key:`source#web#${suffix}`,payload:{data:{days:{'2026-12-03':{completedMinutes:20}}}}},
    {key:'other',payload:{data:{days:{'2026-12-03':{scrollBursts:1000}}}}}
  ]);
  assert.equal(summary.extension.scrollBursts, 12);
  assert.equal(summary.android.scrolls, 7);
  assert.equal(summary.web.completedMinutes, 20);
});
