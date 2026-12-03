import test from 'node:test';
import assert from 'node:assert/strict';
import {createApi,vaultHash} from '../api.mjs';
import {validateSnapshot,validDay} from '../schema.mjs';
const key='A'.repeat(43),hash=vaultHash(key),origin='https://focusramp.example';
function memory(){const data=new Map();return {async list(){return [...data].map(([key,value])=>({key,...value}));},async put(key,payload,expected){const current=data.get(key);if((current?.revision||0)!==expected)return null;const result={payload,revision:expected+1,updatedAt:Date.now()};data.set(key,result);return result;},async remove(key){data.delete(key);},async clear(){data.clear();}};}
function request(method,path,body,headers={}){return {rawPath:path,requestContext:{http:{method}},headers:{origin,authorization:`Bearer ${key}`,...headers},body:body===undefined?undefined:JSON.stringify(body)};}
const plan={examName:'Finals',examDate:'2027-01-20',baseBudget:45,minBudget:15,rampEnabled:true,adult:true};
const id='0123456789abcdef0123456789abcdef';
test('vault requires the exact secret and allowed origin',async()=>{const api=createApi(memory(),{vaultKeyHash:hash,allowedOrigin:origin});assert.equal((await api(request('GET','/v1/vault',undefined,{authorization:'Bearer '+'B'.repeat(43)}))).statusCode,401);assert.equal((await api(request('GET','/v1/vault',undefined,{origin:'https://evil.example'}))).statusCode,403);assert.equal((await api(request('GET','/v1/health',undefined,{authorization:''}))).statusCode,200);});
test('plan revisions prevent silent overwrite and deletion clears remote data',async()=>{const api=createApi(memory(),{vaultKeyHash:hash,allowedOrigin:origin});assert.equal((await api(request('PUT','/v1/plan',{plan},{'if-match':'0'}))).statusCode,200);assert.equal((await api(request('PUT','/v1/plan',{plan:{...plan,baseBudget:30}},{'if-match':'0'}))).statusCode,409);const vault=JSON.parse((await api(request('GET','/v1/vault'))).body);assert.equal(vault.items[0].payload.plan.baseBudget,45);assert.equal((await api(request('DELETE','/v1/vault'))).statusCode,200);assert.equal(JSON.parse((await api(request('GET','/v1/vault'))).body).items.length,0);});
test('snapshots accept aggregate totals but reject page content and wrong identity',async()=>{
 const api=createApi(memory(),{vaultKeyHash:hash,allowedOrigin:origin});
 const payload={schema:1,deviceId:id,updatedAt:Date.now(),data:{days:{'2026-12-03':{completedMinutes:45,completedSessions:1,endedSessions:0}}}};
 assert.equal((await api(request('PUT',`/v1/snapshot/web/${id}`,payload,{'if-match':'0'}))).statusCode,200);
 const bad={...payload,data:{days:{'2026-12-03':{completedMinutes:45,completedSessions:1,endedSessions:0,pageText:'private'}}}};
 assert.equal((await api(request('PUT',`/v1/snapshot/web/${id}`,bad,{'if-match':'1'}))).statusCode,400);
 assert.equal((await api(request('PUT',`/v1/snapshot/web/${'f'.repeat(32)}`,payload,{'if-match':'0'}))).statusCode,400);
 assert.equal((await api(request('PUT',`/v1/snapshot/web/${id}`,payload))).statusCode,428);
});
test('schema rejects invalid dates, oversized data and unknown extension fields',async()=>{assert.equal(validDay('2026-02-30'),false);assert.equal(validDay('2028-02-29'),true);const settings={rampEnabled:true,examDate:'',baseBudget:45,minBudget:15,sites:['reddit'],touchDelay:false,slowScroll:false,grayscale:false,scrollCounting:true};assert.equal(validateSnapshot('extension',{schema:1,deviceId:id,updatedAt:Date.now(),data:{settings,days:{'2026-12-03':{attempted:1,continued:0,abandoned:0,grantedMinutes:0,scrollBursts:2,siteScrolls:{youtube:0,instagram:0,reddit:2}}}}}),true);assert.equal(validateSnapshot('extension',{schema:1,deviceId:id,updatedAt:Date.now(),data:{settings:{...settings,fullUrl:'https://reddit.com/private'},days:{}}}),false);const api=createApi(memory(),{vaultKeyHash:hash,allowedOrigin:origin});assert.equal((await api(request('PUT','/v1/plan',{plan,garbage:'x'.repeat(24000)},{'if-match':'0'}))).statusCode,413);});
