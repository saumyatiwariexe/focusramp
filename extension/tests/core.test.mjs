import test from 'node:test';
import assert from 'node:assert/strict';
import {settings,budget,dayKey,redirectRules,allowanceRule,cleanDays} from '../core.mjs';
test('opt in requires adult attestation and filters unsupported sites',()=>{
 assert.equal(settings({enabled:true}).enabled,false);
 assert.deepEqual(settings({sites:['youtube','evil','youtube']}).sites,['youtube']);
 assert.equal(settings({enabled:true,adult:true}).enabled,true);
});
test('exam ramp has exact boundaries and resets after exam',()=>{
 const c=settings({baseBudget:45,minBudget:15,examDate:'2026-12-20'});
 assert.equal(budget(c,'2026-12-01'),45);
 assert.equal(budget(c,'2026-12-06'),45);
 assert.equal(budget(c,'2026-12-13'),30);
 assert.equal(budget(c,'2026-12-20'),15);
 assert.equal(budget(c,'2026-12-21'),45);
 assert.equal(budget(settings({baseBudget:60})),60);
 assert.equal(budget({...c,rampEnabled:false},'2026-12-20'),45);
});
test('configuration bounds and local-day calculation',()=>{
 assert.equal(settings({baseBudget:999,minBudget:500}).baseBudget,240);
 assert.equal(settings({baseBudget:10,minBudget:100}).minBudget,10);
 assert.equal(dayKey(new Date(2026,11,2,23,59)),'2026-12-02');
});
test('rules only target opted-in domains and main-frame GET',()=>{
 assert.deepEqual(redirectRules(settings({}), 'chrome-extension://id/'),[]);
 const rules=redirectRules(settings({adult:true,enabled:true,sites:['reddit']}),'chrome-extension://id/');
 assert.deepEqual(rules[0].condition,{requestDomains:['reddit.com'],resourceTypes:['main_frame'],requestMethods:['get']});
 assert.equal(rules[0].action.redirect.url,'chrome-extension://id/pause.html?site=reddit');
 assert.ok(!JSON.stringify(rules).includes('all_urls'));
});
test('allowances take priority and only apply to the selected tab and domain',()=>{
 const rule=allowanceRule(23,'instagram');
 assert.equal(rule.id,100023);assert.equal(rule.priority,10);
 assert.deepEqual(rule.condition.tabIds,[23]);assert.deepEqual(rule.condition.requestDomains,['instagram.com']);
 assert.equal(rule.action.type,'allow');
});
test('corrupted aggregate data is safely normalized',()=>{
 assert.deepEqual(cleanDays(null),{});assert.deepEqual(cleanDays([]),{});
 assert.deepEqual(cleanDays({'2026-12-02':{attempted:3,continued:-2,abandoned:'bad',grantedMinutes:Infinity},foo:{attempted:8}}),{'2026-12-02':{attempted:3,continued:0,abandoned:0,grantedMinutes:0,scrollBursts:0,siteScrolls:{youtube:0,instagram:0,reddit:0}}});
});
test('page effects are opt in and malformed scroll counts are discarded',()=>{
 assert.equal(settings({}).grayscale,false);
 assert.equal(settings({touchDelay:true,slowScroll:true,scrollCounting:true}).touchDelay,false);
 assert.equal(settings({adult:true,touchDelay:true,slowScroll:true,scrollCounting:true}).touchDelay,true);
 const day=cleanDays({'2026-12-02':{scrollBursts:4,siteScrolls:{youtube:3,instagram:-1,reddit:'bad'}}})['2026-12-02'];
 assert.equal(day.scrollBursts,4);assert.deepEqual(day.siteScrolls,{youtube:3,instagram:0,reddit:0});
});
