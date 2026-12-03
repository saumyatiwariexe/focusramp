import test from 'node:test';
import assert from 'node:assert/strict';
import {endpoint, accessJwt, callCloud, webDays, cloudSummary} from '../../dist/cloud-sync.mjs';

const config = {supabaseUrl:'https://focusramp-demo.supabase.co',publishableKey:'sb_publishable_01234567890123456789'};
test('client accepts only Supabase HTTPS endpoints and JWT-shaped access tokens', () => {
  assert.equal(endpoint('https://focusramp-demo.supabase.co/'),'https://focusramp-demo.supabase.co');
  assert.throws(() => endpoint('https://evil.example/'));
  assert.throws(() => endpoint('http://focusramp-demo.supabase.co/'));
  assert.throws(() => accessJwt('short'));
  assert.equal(accessJwt('a.b.c'),'a.b.c');
});
test('Data API request includes user access token and public key', async () => {
  const old = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = {url:new URL(url),options};
    return {ok:true,json:async () => [{record_key:'plan',payload:{plan:{examName:'Test'}},revision:1,updated_at:'2026-12-03T00:00:00Z'}]};
  };
  try {
    const items = await callCloud(config,'a.b.c','GET');
    assert.equal(captured.url.pathname,'/rest/v1/focusramp_records');
    assert.equal(captured.options.headers.apikey,config.publishableKey);
    assert.equal(captured.options.headers.Authorization,'Bearer a.b.c');
    assert.equal(items[0].key,'plan');
  } finally { globalThis.fetch = old; }
});
test('revision-checked update reports conflict when no row matched', async () => {
  const old = globalThis.fetch;
  globalThis.fetch = async () => ({ok:true,json:async () => []});
  try { await assert.rejects(callCloud(config,'a.b.c','PATCH','plan',{plan:{}},3),/changed on another device/); }
  finally { globalThis.fetch = old; }
});
test('web daily totals exclude labels and demo records', () => {
  const time = new Date('2026-12-03T12:00:00').getTime();
  const days = webDays([{type:'session-completed',time,minutes:25,label:'Private task'},{type:'demo-open',time,label:'demo'}],new Date('2026-12-03T14:00:00'));
  assert.equal(days['2026-12-03'].completedMinutes,25);
  assert.equal(JSON.stringify(days).includes('Private task'),false);
});
test('cross-platform summary keeps measurements separate', () => {
  const id='0'.repeat(32);
  const summary=cloudSummary([{key:`source#web#${id}`,payload:{data:{days:{'2026-12-03':{completedMinutes:25}}}}},{key:`source#extension#${id}`,payload:{data:{days:{'2026-12-03':{scrollBursts:4}}}}},{key:`source#android#${id}`,payload:{data:{days:{'2026-12-03':{scrolls:3}}}}}]);
  assert.equal(summary.web.completedMinutes,25);
  assert.equal(summary.extension.scrollBursts,4);
  assert.equal(summary.android.scrolls,3);
});
