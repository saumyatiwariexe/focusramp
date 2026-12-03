import {createHash,timingSafeEqual} from 'node:crypto';
import {validatePlan,validateSnapshot,snapshotBytes} from './schema.mjs';
const MAX_BODY=23000;
const sources=new Set(['web','extension','android']);
function json(status,body,origin){return {statusCode:status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':origin||'null','access-control-allow-methods':'GET,PUT,DELETE,OPTIONS','access-control-allow-headers':'authorization,content-type,if-match','vary':'Origin'},body:JSON.stringify(body)};}
function hash(key){return createHash('sha256').update(key).digest('hex');}
function authenticated(headers,expected){const match=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(headers.authorization||headers.Authorization||'');if(!match||!/^[a-f0-9]{64}$/i.test(expected||''))return false;return timingSafeEqual(Buffer.from(hash(match[1]),'hex'),Buffer.from(expected,'hex'));}
function bodyOf(event){if(event.isBase64Encoded)return Buffer.from(event.body||'','base64').toString('utf8');return event.body||'';}
export function createApi(store,{vaultKeyHash,allowedOrigin,extensionOrigin=''}){
 return async function handler(event){
  const headers=event.headers||{},requestOrigin=headers.origin||headers.Origin||'';
  const chromeOrigin=/^chrome-extension:\/\/[a-p]{32}$/.test(requestOrigin);
  const origin=requestOrigin&&(requestOrigin===allowedOrigin||(chromeOrigin&&(!extensionOrigin||requestOrigin===extensionOrigin)))?requestOrigin:'';
  const method=event.requestContext?.http?.method||event.httpMethod||'GET',path=event.rawPath||event.path||'/';
  if(requestOrigin&&!origin)return json(403,{error:'Origin not allowed'},'null');
  if(method==='OPTIONS')return {...json(204,{},origin),body:''};
  if(path==='/v1/health'&&method==='GET')return json(200,{ok:true,schema:1},origin);
  if(!authenticated(headers,vaultKeyHash))return json(401,{error:'Invalid vault key'},origin);
  try{
   if(path==='/v1/vault'&&method==='GET')return json(200,{schema:1,items:await store.list()},origin);
   if(path==='/v1/vault'&&method==='DELETE'){await store.clear();return json(200,{deleted:true},origin);}
   if(method==='PUT'){
    const raw=bodyOf(event);if(Buffer.byteLength(raw,'utf8')>MAX_BODY)return json(413,{error:'Snapshot too large'},origin);
    let payload;try{payload=JSON.parse(raw);}catch{return json(400,{error:'Invalid JSON'},origin);}
    const revision=Number(headers['if-match']??headers['If-Match']);if(!Number.isSafeInteger(revision)||revision<0)return json(428,{error:'If-Match revision required'},origin);
    let key;
    if(path==='/v1/plan'){
     if(!payload||!validatePlan(payload.plan)||snapshotBytes(payload)>MAX_BODY)return json(400,{error:'Invalid plan'},origin);
     key='plan';
    }else{
     const match=/^\/v1\/snapshot\/(web|extension|android)\/([a-f0-9]{32})$/i.exec(path);
     if(!match||!sources.has(match[1])||!validateSnapshot(match[1],payload)||payload.deviceId.toLowerCase()!==match[2].toLowerCase()||snapshotBytes(payload)>MAX_BODY)return json(400,{error:'Invalid snapshot'},origin);
     key=`source#${match[1]}#${match[2].toLowerCase()}`;
    }
    const result=await store.put(key,payload,revision);
    return result?json(200,{key,revision:result.revision,updatedAt:result.updatedAt},origin):json(409,{error:'Conflict. Pull the latest cloud version before retrying.'},origin);
   }
   if(method==='DELETE'){
    const match=/^\/v1\/snapshot\/(web|extension|android)\/([a-f0-9]{32})$/i.exec(path);
    if(!match)return json(404,{error:'Not found'},origin);
    await store.remove(`source#${match[1]}#${match[2].toLowerCase()}`);return json(200,{deleted:true},origin);
   }
   return json(404,{error:'Not found'},origin);
  }catch(error){if(error?.name==='ProvisionedThroughputExceededException'||error?.name==='ThrottlingException')return json(503,{error:'Sync is busy. Try again later.'},origin);return json(500,{error:'Sync is temporarily unavailable.'},origin);}
 };
}
export function vaultHash(key){if(!/^[A-Za-z0-9_-]{43}$/.test(key))throw new Error('Vault key must be 32 random bytes encoded as base64url.');return hash(key);}
