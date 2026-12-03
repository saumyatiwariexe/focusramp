import {CLOUD} from './cloud-config.mjs';

const DB = 'focusramp-account';
const STORE = 'tokens';

export function configured() {
  try {
    const url = new URL(CLOUD.supabaseUrl);
    return url.protocol === 'https:' && /^[a-z0-9-]+\.supabase\.co$/.test(url.hostname) && url.pathname === '/' &&
      !url.search && !url.hash && !url.username && !url.password && /^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(CLOUD.publishableKey);
  } catch { return false; }
}

function database() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function sessionData() {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).get('current');
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}

async function writeSession(value) {
  const db = await database();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      if (value) tx.objectStore(STORE).put(value, 'current');
      else tx.objectStore(STORE).delete('current');
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export function projectUrl() {
  if (!configured()) throw new Error('Account sync is not connected in this build yet.');
  return new URL(CLOUD.supabaseUrl).origin;
}

async function authRequest(path, body, access) {
  const response = await fetch(`${projectUrl()}/auth/v1/${path}`, {
    method: 'POST', cache: 'no-store',
    headers: {'Content-Type': 'application/json', apikey: CLOUD.publishableKey, ...(access ? {Authorization: `Bearer ${access}`} : {})},
    body: JSON.stringify(body)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.msg || result.error_description || result.message || result.error || `Account request failed (${response.status}).`);
  return result;
}

function saveable(result) {
  if (typeof result.access_token !== 'string' || typeof result.refresh_token !== 'string' || !Number.isFinite(result.expires_in) ||
      !/^[0-9a-f-]{36}$/i.test(result.user?.id || '')) throw new Error('Account response was incomplete.');
  return {accessToken: result.access_token, refreshToken: result.refresh_token, expiresAt: Date.now() + result.expires_in * 1000, userId: result.user.id};
}

export function googleAuthorizeUrl(base, redirect) {
  const url = new URL('/auth/v1/authorize', base);
  url.searchParams.set('provider', 'google');
  url.searchParams.set('redirect_to', redirect);
  return url.href;
}

export function googleCallback(value, expected) {
  const url = new URL(value), target = new URL(expected);
  if (url.origin !== target.origin || url.pathname !== target.pathname) throw new Error('Google sign-in did not return to this extension.');
  const params = new URLSearchParams(url.hash.slice(1));
  if (params.has('error') || params.has('error_description')) throw new Error('Google sign-in was cancelled or denied.');
  const access_token = params.get('access_token'), refresh_token = params.get('refresh_token'), expires_in = Number(params.get('expires_in'));
  if (!access_token || !refresh_token || !Number.isFinite(expires_in) || expires_in <= 0 || params.get('token_type')?.toLowerCase() !== 'bearer') throw new Error('Google sign-in response was incomplete.');
  return {access_token, refresh_token, expires_in};
}

export async function signInGoogle() {
  const base = projectUrl();
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  const redirect = chrome.identity.getRedirectURL(`focusramp/${nonce}`);
  const result = await chrome.identity.launchWebAuthFlow({url: googleAuthorizeUrl(base, redirect), interactive: true});
  if (!result) throw new Error('Google sign-in did not finish.');
  const tokens = googleCallback(result, redirect);
  const response = await fetch(`${base}/auth/v1/user`, {cache:'no-store', headers:{apikey:CLOUD.publishableKey,Authorization:`Bearer ${tokens.access_token}`}});
  if (!response.ok) throw new Error('Google account could not be verified.');
  const user = await response.json();
  await writeSession(saveable({...tokens,user}));
}

export async function signUp(email, password) {
  if (!CLOUD.emailDeliveryEnabled) throw new Error('Email account creation is unavailable until email delivery is configured. Use Google sign-in.');
  const callback = 'https://focusramp.vercel.app/auth/callback.html';
  const result = await authRequest(`signup?redirect_to=${encodeURIComponent(callback)}`, {email, password});
  if (result.access_token) await writeSession(saveable(result));
  return Boolean(result.access_token);
}

export async function signIn(email, password) {
  const result = await authRequest('token?grant_type=password', {email, password});
  await writeSession(saveable(result));
}

export async function signedIn() {
  return Boolean(await currentUserId());
}

export async function currentUserId() {
  const session = await sessionData();
  return session?.userId && (session.refreshToken || (session.accessToken && session.expiresAt > Date.now())) ? session.userId : null;
}

export async function account() {
  const session = await sessionData();
  if (session?.accessToken && session?.userId && session.expiresAt > Date.now() + 30000) return {accessToken: session.accessToken, userId: session.userId};
  if (!session?.refreshToken) throw new Error('Sign in to sync this browser.');
  try {
    const result = await authRequest('token?grant_type=refresh_token', {refresh_token: session.refreshToken});
    const next = saveable(result);
    if (next.userId !== session.userId) throw new Error('Account changed.');
    await writeSession(next);
    return {accessToken: next.accessToken, userId: next.userId};
  } catch {
    await writeSession(null);
    throw new Error('Your sign-in expired. Sign in again.');
  }
}

export async function signOut() {
  const session = await sessionData();
  await writeSession(null);
  if (configured() && session?.accessToken && session.expiresAt > Date.now()) {
    await Promise.race([authRequest(localLogoutPath(), {}, session.accessToken).catch(() => {}), new Promise(resolve => setTimeout(resolve, 500))]);
  }
}

export function localLogoutPath() {return 'logout?scope=local';}
