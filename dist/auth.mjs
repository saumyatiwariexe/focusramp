const CONFIG = '/cloud-config.json';
const SESSION = 'focusramp.supabase.session.v1';
const HOST = /^[a-z0-9-]+\.supabase\.co$/;

export async function cloudConfig() {
  const response = await fetch(CONFIG, {cache: 'no-store'});
  if (!response.ok) return null;
  const raw = await response.json();
  if (!raw?.supabaseUrl || !raw?.publishableKey) return null;
  const url = new URL(raw.supabaseUrl);
  if (url.protocol !== 'https:' || !HOST.test(url.hostname) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) throw new Error('Cloud setup is invalid.');
  if (!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(raw.publishableKey)) throw new Error('Cloud key must be a public publishable key.');
  return {supabaseUrl: url.origin, publishableKey: raw.publishableKey};
}

export async function authRequest(config, path, method = 'POST', body, token) {
  const response = await fetch(`${config.supabaseUrl}/auth/v1/${path}`, {
    method, cache: 'no-store',
    headers: {'apikey': config.publishableKey, 'Content-Type': 'application/json', ...(token ? {Authorization: `Bearer ${token}`} : {})},
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.msg || data.error_description || data.message || data.error || `Sign-in failed (HTTP ${response.status}).`);
  return data;
}

function saveSession(data) {
  if (!data?.access_token || !data?.refresh_token || !Number.isFinite(data.expires_in)) throw new Error('The sign-in response was incomplete.');
  const jwtBody = data.access_token.split('.')[1];
  let subject = null;
  try { subject = JSON.parse(atob(jwtBody.replaceAll('-', '+').replaceAll('_', '/'))).sub; } catch {}
  if (!/^[a-f0-9-]{36}$/i.test(subject || '')) throw new Error('Sign-in did not identify a user.');
  localStorage.setItem(SESSION, JSON.stringify({accessToken: data.access_token, refreshToken: data.refresh_token, expiresAt: Date.now() + data.expires_in * 1000, userId: subject}));
}

export async function signIn(config, email, password) {
  const data = await authRequest(config, 'token?grant_type=password', 'POST', {email, password});
  saveSession(data);
  return data;
}

export async function signUp(config, email, password) {
  const redirectTo = `${location.origin}/auth/callback.html`;
  const data = await authRequest(config, `signup?redirect_to=${encodeURIComponent(redirectTo)}`, 'POST', {email, password});
  if (data.access_token) saveSession(data);
  return data;
}

export function signedIn() {
  try { return !!JSON.parse(localStorage.getItem(SESSION) || 'null')?.refreshToken; } catch { return false; }
}

export function userId() {
  try { return JSON.parse(localStorage.getItem(SESSION) || 'null')?.userId || null; } catch { return null; }
}

export async function accessToken(config) {
  let session;
  try { session = JSON.parse(localStorage.getItem(SESSION) || 'null'); } catch {}
  if (!session?.refreshToken) throw new Error('Sign in to sync.');
  if (session.accessToken && session.expiresAt > Date.now() + 60000) return session.accessToken;
  try {
    const data = await authRequest(config, 'token?grant_type=refresh_token', 'POST', {refresh_token: session.refreshToken});
    saveSession(data);
    return data.access_token;
  } catch {
    localStorage.removeItem(SESSION);
    throw new Error('Session expired. Sign in again.');
  }
}

export async function finishSignIn(config, fragment = location.hash) {
  const values = new URLSearchParams(fragment.replace(/^#/, ''));
  history.replaceState(null, '', location.pathname);
  if (values.has('error')) throw new Error(values.get('error_description') || 'Email confirmation failed.');
  const access_token = values.get('access_token'), refresh_token = values.get('refresh_token');
  if (!access_token || !refresh_token) throw new Error('Confirmation link did not contain a session. Try signing in.');
  const user = await authRequest(config, 'user', 'GET', undefined, access_token);
  saveSession({access_token, refresh_token, expires_in: Number(values.get('expires_in') || 3600), user});
}

export async function signOut(config) {
  try { await authRequest(config, 'logout?scope=local', 'POST', undefined, await accessToken(config)); } catch {}
  localStorage.removeItem(SESSION);
}
