import test from 'node:test';
import assert from 'node:assert/strict';
import {configured, googleAuthorizeUrl, googleCallback, localLogoutPath, projectUrl} from '../auth.mjs';
import {cloudSummary, recordUrl, validKey} from '../sync.mjs';
import {userStorageKey} from '../account-local.mjs';

test('account features stay disabled without public Supabase configuration', () => {
  assert.equal(configured(), false);
  assert.throws(() => projectUrl(), /not connected/);
});

test('sign-out revokes only the current Supabase session', () => {
  const path = new URL(localLogoutPath(), 'https://project.supabase.co/auth/v1/');
  assert.equal(path.pathname, '/auth/v1/logout');
  assert.equal(path.searchParams.get('scope'), 'local');
});

test('Google sign-in binds a Supabase callback to the exact random extension path', () => {
  const redirect = 'https://cgflefjpcljgempmhdfnkmhndlaocpmc.chromiumapp.org/focusramp/nonce123';
  const auth = new URL(googleAuthorizeUrl('https://example.supabase.co', redirect));
  assert.equal(auth.pathname, '/auth/v1/authorize');
  assert.equal(auth.searchParams.get('provider'), 'google');
  assert.equal(auth.searchParams.get('redirect_to'), redirect);
  const fragment = '#access_token=token&refresh_token=refresh&expires_in=3600&token_type=bearer';
  assert.equal(googleCallback(redirect + fragment, redirect).refresh_token, 'refresh');
  assert.throws(() => googleCallback(redirect.replace('nonce123','other') + fragment, redirect), /did not return/);
  assert.throws(() => googleCallback(redirect + '#error=access_denied', redirect), /cancelled or denied/);
  assert.throws(() => googleCallback(redirect + '#access_token=token', redirect), /incomplete/);
});

test('local storage keys are scoped to a validated account ID', () => {
  assert.equal(userStorageKey('84C95279-6680-4F90-89F0-857B0A8E98B5'), 'user:84c95279-6680-4f90-89f0-857b0a8e98b5');
  assert.throws(() => userStorageKey('another-account'), /Sign in/);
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
