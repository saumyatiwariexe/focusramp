export const SESSION_KEY = 'focusramp.supabase.session.v1';
const CONFIG_CACHE = 'focusramp.supabase.public-config.v1';
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
let accountPromise;
function storageGet(key) { try { return localStorage.getItem(key); } catch { return null; } }
function storageSet(key,value) { try { localStorage.setItem(key,value); } catch { throw new Error('Browser storage is unavailable. Allow site storage to sign in securely.'); } }
function validateConfig(raw) {
  if (!raw?.supabaseUrl || !raw?.publishableKey) return null;
  const url = new URL(raw.supabaseUrl);
  if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) throw new Error('Account service setup is invalid.');
  if (!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(raw.publishableKey)) throw new Error('Account service requires a public publishable key.');
  return {supabaseUrl:url.origin,publishableKey:raw.publishableKey,emailDeliveryEnabled:raw.emailDeliveryEnabled===true};
}
async function timedFetch(url,options={}) {
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),10000);
  try{return await fetch(url,{...options,signal:controller.signal});}
  catch(error){const e=new Error('Unable to reach the account service. Check your connection and try again.');e.network=true;throw e;}
  finally{clearTimeout(timeout);}
}
export async function cloudConfig() {
  try {
    const response=await timedFetch(new URL('./cloud-config.json',import.meta.url),{cache:'no-store'});
    if(!response.ok)throw new Error('Account service configuration is unavailable.');
    const config=validateConfig(await response.json());
    if(config)storageSet(CONFIG_CACHE,JSON.stringify(config));
    return config;
  }catch(error){
    if(error.network){try{const cached=validateConfig(JSON.parse(storageGet(CONFIG_CACHE)||'null'));if(cached)return cached;}catch{}}
    throw error;
  }
}
export async function authRequest(config,path,method='POST',body,token) {
  if(!config)throw new Error('The account service is not configured. Please try again later.');
  const response=await timedFetch(`${config.supabaseUrl}/auth/v1/${path}`,{method,cache:'no-store',headers:{apikey:config.publishableKey,'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){const error=new Error(data.msg||data.error_description||data.message||data.error||`Account request failed (${response.status}).`);error.status=response.status;error.code=data.error_code||data.code;throw error;}
  return data;
}
function jwtClaims(token){try{return JSON.parse(atob(token.split('.')[1].replaceAll('-','+').replaceAll('_','/')));}catch{return null;}}
export function sessionSnapshot(){
  try{
    const value=JSON.parse(storageGet(SESSION_KEY)||'null');
    if(!value||!UUID.test(value.userId||'')||typeof value.accessToken!=='string'||typeof value.refreshToken!=='string'||!value.refreshToken||!Number.isFinite(value.expiresAt))return null;
    const claims=jwtClaims(value.accessToken);
    if(claims?.sub!==value.userId)return null;
    return value;
  }catch{return null;}
}
export function localDataKey(id=userId()){if(!UUID.test(id||''))throw new Error('Sign in before accessing study data.');return `focusramp.web.user.${id}.v1`;}
export function userId(){return sessionSnapshot()?.userId||null;}
export function signedIn(){return Boolean(sessionSnapshot());}
export function cachedAccount(now=Date.now()){
  const session=sessionSnapshot();
  if(!session||!Number.isFinite(session.verifiedAt)||session.verifiedAt>now||session.recovery)return null;
  return {userId:session.userId,email:session.email||'',offline:true};
}
function saveSession(data,{verified=false,recovery=false}={}){
  if(!data?.access_token||!data?.refresh_token||!Number.isFinite(Number(data.expires_in))||Number(data.expires_in)<=0)throw new Error('The sign-in response was incomplete.');
  const subject=jwtClaims(data.access_token)?.sub;
  if(!UUID.test(subject||'')||(data.user?.id&&data.user.id!==subject))throw new Error('The sign-in response could not identify your account.');
  const previous=sessionSnapshot();
  storageSet(SESSION_KEY,JSON.stringify({accessToken:data.access_token,refreshToken:data.refresh_token,expiresAt:Date.now()+Number(data.expires_in)*1000,userId:subject,email:data.user?.email||(previous?.userId===subject?previous.email:'')||'',verifiedAt:verified?Date.now():(previous?.userId===subject?previous.verifiedAt:undefined),recovery}));
}
export function googleSignInUrl(config){if(!config)throw new Error('Account service is unavailable.');const url=new URL(config.supabaseUrl+'/auth/v1/authorize');url.searchParams.set('provider','google');url.searchParams.set('redirect_to',callbackUrl());return url.href;}
export async function signIn(config,email,password){const data=await authRequest(config,'token?grant_type=password','POST',{email,password});saveSession(data,{verified:true});return data;}
function callbackUrl(){return new URL('./auth/callback.html',import.meta.url).href;}
export async function signUp(config,email,password){const data=await authRequest(config,`signup?redirect_to=${encodeURIComponent(callbackUrl())}`,'POST',{email,password});if(data.access_token)saveSession(data,{verified:true});return data;}
export async function resendConfirmation(config,email){return authRequest(config,`resend?redirect_to=${encodeURIComponent(callbackUrl())}`,'POST',{type:'signup',email,options:{emailRedirectTo:callbackUrl()}});}
export async function requestPasswordReset(config,email){return authRequest(config,`recover?redirect_to=${encodeURIComponent(callbackUrl())}`,'POST',{email});}
export async function accessToken(config){
  const refresh=async()=>{
  const session=sessionSnapshot();if(!session)throw new Error('Sign in to continue.');
  if(session.expiresAt>Date.now()+60000)return session.accessToken;
  try{const data=await authRequest(config,'token?grant_type=refresh_token','POST',{refresh_token:session.refreshToken});
    if(userId()!==session.userId)throw new Error('The active account changed. Sign in again.');
    saveSession(data,{recovery:session.recovery});return data.access_token;
  }catch(error){if([400,401,403].includes(error.status)){localStorage.removeItem(SESSION_KEY);window.dispatchEvent(new Event('focusramp:authchange'));}throw error;}

  };
  return globalThis.navigator?.locks?navigator.locks.request(SESSION_KEY,refresh):refresh();
}
export async function verifyAccount(config){
  const prior=sessionSnapshot();if(!prior)return null;
  try{
    const token=await accessToken(config), user=await authRequest(config,'user','GET',undefined,token);
    if(user.id!==prior.userId||userId()!==prior.userId)throw new Error('The active account changed. Sign in again.');
    const session=sessionSnapshot();session.email=user.email||session.email;session.verifiedAt=Date.now();storageSet(SESSION_KEY,JSON.stringify(session));
    return {userId:session.userId,email:session.email||'',offline:false,recovery:session.recovery===true};
  }catch(error){
    if(error.network){const cached=cachedAccount();if(cached)return cached;}
    if([400,401,403].includes(error.status)){localStorage.removeItem(SESSION_KEY);window.dispatchEvent(new Event('focusramp:authchange'));}
    throw error;
  }
}
export async function finishSignIn(config,fragment=location.hash,query=location.search){
  const values=new URLSearchParams(fragment.replace(/^#/,'')),params=new URLSearchParams(query);
  history.replaceState(null,'',location.pathname);
  if(values.has('error')||params.has('error'))throw new Error(values.get('error_description')||params.get('error_description')||'This email link is invalid or expired. Request a new link.');
  let data;
  const recovery=(values.get('type')||params.get('type'))==='recovery';
  if(params.has('token_hash')){data=await authRequest(config,'verify','POST',{token_hash:params.get('token_hash'),type:params.get('type')||'email'});}
  else{
    const access_token=values.get('access_token'),refresh_token=values.get('refresh_token');
    if(!access_token||!refresh_token)throw new Error('This email link is incomplete or expired. Request a new confirmation or recovery email.');
    const user=await authRequest(config,'user','GET',undefined,access_token);
    data={access_token,refresh_token,expires_in:Number(values.get('expires_in')||3600),user};
  }
  saveSession(data,{verified:true,recovery});return {recovery};
}
export async function updatePassword(config,password){
  if(password.length<8)throw new Error('Use a password with at least 8 characters.');
  const session=sessionSnapshot();if(!session)throw new Error('Open a fresh password recovery link to continue.');
  await authRequest(config,'user','PUT',{password},await accessToken(config));
  const current=sessionSnapshot();if(current?.userId!==session.userId)throw new Error('The active account changed.');
  current.recovery=false;current.verifiedAt=Date.now();storageSet(SESSION_KEY,JSON.stringify(current));
}
export async function signOut(config){
  const session=sessionSnapshot();
  try{if(config&&session&&navigator.onLine)await authRequest(config,'logout?scope=local','POST',undefined,session.accessToken);}catch{}
  if(userId()===session?.userId)localStorage.removeItem(SESSION_KEY);
  window.dispatchEvent(new Event('focusramp:authchange'));
}
export function requireAccount(){return accountPromise ||= accountGate();}
async function accountGate(){
  const $=id=>document.getElementById(id), gate=$('account-gate');
  document.body.dataset.auth='pending';
  let config=null,mode='signin',busy=false;
  const status=(message,error=false)=>{$('auth-status').textContent=message;$('auth-status').dataset.error=String(error);};
  const setMode=value=>{
    mode=value;
    $('auth-title').textContent={signin:'Welcome back',signup:'Create your account',recover:'Reset your password',update:'Choose a new password'}[mode];
    $('auth-description').textContent={signin:'Sign in to open your personal study dashboard.',signup:'Start with a private account. Your study data stays separate from other accounts.',recover:'Enter your account email. We will send a secure recovery link.',update:'Use a new, unique password with at least 8 characters.'}[mode];
    $('auth-email-field').hidden=mode==='update';$('auth-password-field').hidden=mode==='recover';$('auth-confirm-field').hidden=!['signup','update'].includes(mode);$('auth-age-field').hidden=mode!=='signup';
    $('auth-email').required=mode!=='update';$('auth-password').required=mode!=='recover';$('auth-confirm').required=['signup','update'].includes(mode);$('auth-age').required=mode==='signup';
    $('auth-password').autocomplete=mode==='signin'?'current-password':'new-password';
    $('auth-submit').textContent={signin:'Sign in',signup:'Create account',recover:'Send recovery link',update:'Save new password'}[mode];
    $('auth-tabs').hidden=['recover','update'].includes(mode);$('auth-forgot').hidden=mode!=='signin';$('auth-back').hidden=!['recover','update'].includes(mode);$('auth-resend').hidden=mode==='update';
    $('auth-signin-tab').setAttribute('aria-selected',String(mode==='signin'));$('auth-signup-tab').setAttribute('aria-selected',String(mode==='signup'));status('');setBusy(busy);if(['signup','recover'].includes(mode)&&!config?.emailDeliveryEnabled)status('Public email signup and recovery are not enabled yet. Use Continue with Google, or sign in to an already confirmed email account.');
  };
  const setBusy=value=>{busy=value;$('auth-submit').disabled=value||(['signup','recover'].includes(mode)&&!config?.emailDeliveryEnabled);$('auth-form').setAttribute('aria-busy',String(value));$('auth-resend').disabled=value||!config?.emailDeliveryEnabled;$('auth-google').disabled=value||!config;};
  try{config=await cloudConfig();}catch(error){status(error.message,true);}
  if(config&&sessionSnapshot()){
    try{const account=await verifyAccount(config);if(account&&!account.recovery)return unlock(account);if(account?.recovery)setMode('update');}
    catch(error){status(error.network?'Connect to the internet to sign in. A previously verified account is required for offline access.':error.message,true);}
  }else if(!config&&!navigator.onLine){const account=cachedAccount();if(account)return unlock(account);}
  if(!config)status('An internet connection and an available account service are required for your first sign-in. Please retry when connected.',true);
  gate.hidden=false;setBusy(false);$('auth-email-note').hidden=Boolean(config?.emailDeliveryEnabled);$('auth-google').addEventListener('click',()=>{try{location.assign(googleSignInUrl(config));}catch(error){status(error.message,true);}});$('auth-email').focus();
  return new Promise(resolve=>{
    $('auth-signin-tab').addEventListener('click',()=>{if(!busy)setMode('signin');});$('auth-signup-tab').addEventListener('click',()=>{if(!busy)setMode('signup');});$('auth-forgot').addEventListener('click',()=>setMode('recover'));$('auth-back').addEventListener('click',()=>setMode('signin'));
    $('auth-retry').addEventListener('click',()=>location.reload());
    $('auth-show-password').addEventListener('click',()=>{const show=$('auth-password').type==='password';$('auth-password').type=show?'text':'password';$('auth-show-password').textContent=show?'Hide':'Show';$('auth-show-password').setAttribute('aria-pressed',String(show));});
    $('auth-resend').addEventListener('click',async()=>{if(busy||!config?.emailDeliveryEnabled||!$('auth-email').reportValidity())return;setBusy(true);try{config ||= await cloudConfig();await resendConfirmation(config,$('auth-email').value.trim());status('If this address needs confirmation, a new link has been sent. Check your inbox and spam folder.');}catch(error){status(error.message,true);}finally{setBusy(false);}});
    $('auth-form').addEventListener('submit',async event=>{
      event.preventDefault();if(busy)return;if(['signup','recover'].includes(mode)&&!config?.emailDeliveryEnabled){status('Public email delivery is not enabled. Please use Google sign-in.',true);return;}
      if(['signup','update'].includes(mode)&&$('auth-password').value!==$('auth-confirm').value){status('The passwords do not match. Enter the same password in both fields.',true);return;}
      setBusy(true);status('Connecting securely...');
      try{
        config ||= await cloudConfig();const email=$('auth-email').value.trim(),password=$('auth-password').value;
        if(mode==='recover'){await requestPasswordReset(config,email);status('If an account exists for this address, a recovery link has been sent. Check your inbox and spam folder.');}
        else if(mode==='signup'){
          const data=await signUp(config,email,password);$('auth-password').value='';$('auth-confirm').value='';
          if(data.access_token){const account=await verifyAccount(config);resolve(unlock(account));}
          else {setMode('signin');status('Check your email to confirm your account. Open the confirmation link, then sign in.');}
        }else if(mode==='update'){await updatePassword(config,password);$('auth-password').value='';$('auth-confirm').value='';history.replaceState(null,'',location.pathname);resolve(unlock(await verifyAccount(config)));}
        else{await signIn(config,email,password);$('auth-password').value='';resolve(unlock(await verifyAccount(config)));}
      }catch(error){status(error.message,true);}finally{setBusy(false);}
    });
  });
}
function unlock(account){
  if(!account?.userId)throw new Error('Sign-in could not identify your account.');
  document.body.dataset.auth='ready';document.getElementById('account-gate').hidden=true;
  const name=document.getElementById('account-email');if(name)name.textContent=account.email||'Your account';
  const badge=document.getElementById('account-connection');if(badge)badge.textContent=account.offline?'Offline · cached sign-in':'Signed in';
  if('serviceWorker' in navigator)navigator.serviceWorker.register(new URL('./sw.js',import.meta.url),{scope:new URL('./',import.meta.url).pathname}).then(()=>navigator.serviceWorker.ready).then(reg=>reg.active?.postMessage({type:'CACHE_AUTHENTICATED_SHELL'})).catch(()=>{});
  return account;
}
