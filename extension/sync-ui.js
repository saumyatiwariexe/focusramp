import {account, configured, signIn, signInGoogle, signOut, signUp, signedIn} from './auth.mjs';
import {CLOUD} from './cloud-config.mjs';
import {cloudSummary, deleteRecords, listRecords, putRecord} from './sync.mjs';

const section = document.createElement('section');
section.className = 'panel sync-panel';
section.innerHTML = `<div class="panel-heading"><div><p class="eyebrow">YOUR ACCOUNT</p><h2 id="account-title">Sign in to use FocusRamp</h2></div></div>
  <p>Sign in once to open your personal plan and history on this browser. After that, your saved local plan still works offline. Press <b>Sync now</b> when you want to share daily totals across devices.</p>
  <div class="actions"><button id="sync-google" type="button">Continue with Google</button></div>
  <p class="note" id="email-label">Already have an email account? Sign in below.</p>
  <div class="sync-fields"><label>Email<input id="sync-email" type="email" autocomplete="email" placeholder="you@example.com"></label><label>Password<input id="sync-password" type="password" autocomplete="current-password" minlength="6" placeholder="Your account password"></label></div>
  <div class="actions"><button id="sync-signin" class="secondary" type="button">Sign in with email</button><button id="sync-signup" class="secondary" type="button">Create email account</button><a id="sync-recover" class="secondary" href="https://focusramp.vercel.app/app.html" target="_blank" rel="noopener noreferrer">Forgot password?</a><button id="sync-now" type="button">Sync now</button><button id="sync-signout" class="secondary" type="button">Sign out here</button></div>
  <p id="sync-status" role="status"></p>
  <div id="legacy-claim" hidden><p>An older unassigned local plan is available on this browser. Claim it only if it is yours; its settings and counts will move into this account.</p><button id="claim-legacy" class="secondary" type="button">Claim older local data</button></div>
  <div id="sync-totals" class="sync-totals" hidden><div><strong id="sync-web">—</strong><span>web focus min</span></div><div><strong id="sync-browser">—</strong><span>browser scrolls</span></div><div><strong id="sync-phone">—</strong><span>Android scrolls</span></div></div>
  <button id="sync-use-plan" class="secondary" type="button" hidden>Use cloud exam plan in this extension</button>
  <div class="actions"><button id="sync-delete" class="secondary" type="button">Delete my cloud data</button></div>
  <p class="note">Sync is manual. The cloud keeps aggregate counts, not page contents, messages, searches, or full URLs. Signing out removes tokens from this browser; deleting cloud data does not erase your local history. <a href="https://focusramp.vercel.app/privacy.html" target="_blank" rel="noopener noreferrer">Privacy details</a>.</p>`;
document.querySelector('.intro').before(section);

const $ = id => document.getElementById(id);
let latest = [];
const status = message => { $('sync-status').textContent = message; };
const format = (present, value) => present ? value.toLocaleString() : '—';

// The previous prototype saved a single-owner vault key in Chrome local storage.
if ((await chrome.storage.local.get('sync')).sync) await chrome.storage.local.remove('sync');

async function deviceId(userId) {
  const key = `syncDeviceId:${userId}`;
  let id = (await chrome.storage.local.get(key))[key];
  if (!/^[a-f0-9]{32}$/.test(id || '')) {
    id = crypto.randomUUID().replaceAll('-', '');
    await chrome.storage.local.set({[key]: id});
  }
  return id;
}

function dailyTotals(days) {
  return Object.fromEntries(Object.entries(days || {}).slice(0, 90).map(([date, day]) => [date, {
    attempted: day.attempted || 0, continued: day.continued || 0, abandoned: day.abandoned || 0,
    grantedMinutes: day.grantedMinutes || 0, scrollBursts: day.scrollBursts || 0,
    siteScrolls: {youtube: day.siteScrolls?.youtube || 0, instagram: day.siteScrolls?.instagram || 0, reddit: day.siteScrolls?.reddit || 0}
  }]));
}

function display(items) {
  const totals = cloudSummary(items);
  $('sync-web').textContent = format(totals.web.present, totals.web.completedMinutes);
  $('sync-browser').textContent = format(totals.extension.present, totals.extension.scrollBursts);
  $('sync-phone').textContent = format(totals.android.present, totals.android.scrolls);
  $('sync-totals').hidden = false;
  $('sync-use-plan').hidden = !items.some(item => item.key === 'plan');
}

async function refresh() {
  const ready = configured(), active = await signedIn();
  document.querySelector('.settings').dataset.account = active ? 'signed-in' : 'signed-out';
  if (active) document.querySelector('.history-panel').after(section);
  else document.querySelector('.intro').before(section);
  $('account-title').textContent = active ? 'Your FocusRamp account' : 'Sign in to use FocusRamp';
  section.querySelector('.sync-fields').hidden = active;
  $('sync-google').hidden = active;
  $('email-label').hidden = active;
  $('sync-signin').hidden = active;
  $('sync-signup').hidden = active || !CLOUD.emailDeliveryEnabled;
  $('sync-recover').hidden = active || !CLOUD.emailDeliveryEnabled;
  for (const id of ['sync-now','sync-signout','sync-delete']) $(id).hidden = !active;
  $('sync-now').disabled = !ready || !active;
  $('sync-delete').disabled = !ready || !active;
  $('sync-signout').disabled = !active;
  for (const id of ['sync-email','sync-password','sync-signin','sync-signup']) $(id).disabled = !ready || active;
  $('sync-google').disabled = !ready || active;
  $('legacy-claim').hidden = !active || !(await chrome.runtime.sendMessage({type:'legacy-status'})).available;
  if (active && !ready) status('Your saved local plan works offline. Cloud sync is unavailable in this build.');
  else if (!ready) status('Sign-in is not connected in this build yet. Configure the public Supabase project to use FocusRamp.');
  else if (!active) status('');
  else status('Signed in. Your saved plan works offline; press Sync now to share totals.');
}

function credentials() {
  const email = $('sync-email').value.trim(), password = $('sync-password').value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) throw new Error('Enter your email and a password of at least six characters.');
  return {email, password};
}

async function authAction(action) {
  try {
    const {email, password} = credentials();
    for (const id of ['sync-signin','sync-signup']) $(id).disabled = true;
    status(action === 'signup' ? 'Creating your account…' : 'Signing in…');
    if (action === 'signup') {
      const active = await signUp(email, password);
      $('sync-password').value = '';
      await refresh();
      if (active) { await chrome.runtime.sendMessage({type:'account-changed'}); location.reload(); }
      else status('Check your email to confirm your account, then return here and sign in.');
    } else {
      await signIn(email, password);
      $('sync-password').value = '';
      await chrome.runtime.sendMessage({type:'account-changed'});
      location.reload();
    }
  } catch (error) {status(error.message); await refreshButtons();}
}

async function refreshButtons() {
  const ready = configured(), active = await signedIn();
  $('sync-signin').disabled = !ready || active;
  $('sync-signup').disabled = !ready || active;
}

$('sync-signin').addEventListener('click', () => authAction('signin'));
$('sync-signup').addEventListener('click', () => authAction('signup'));
$('sync-google').addEventListener('click', async () => {
  $('sync-google').disabled = true; status('Opening Google sign-in…');
  try { await signInGoogle(); await chrome.runtime.sendMessage({type:'account-changed'}); location.reload(); }
  catch (error) { status(error.message); $('sync-google').disabled = !configured(); }
});

$('sync-now').addEventListener('click', async () => {
  const button = $('sync-now'); button.disabled = true; status('Syncing your account…');
  try {
    const user = await account();
    latest = await listRecords(user);
    const read = await chrome.runtime.sendMessage({type: 'read'});
    if (!read.ok) throw new Error(read.error || 'Could not read local history.');
    const {config, days} = read;
    if (config.adult && config.examDate && !latest.some(item => item.key === 'plan')) {
      const plan = {examName: '', examDate: config.examDate, baseBudget: config.baseBudget, minBudget: config.minBudget, rampEnabled: config.rampEnabled, adult: true};
      await putRecord(user, 'plan', {plan});
    }
    const id = await deviceId(user.userId);
    const settings = {rampEnabled: config.rampEnabled, examDate: config.examDate, baseBudget: config.baseBudget, minBudget: config.minBudget, sites: config.sites, touchDelay: config.touchDelay, slowScroll: config.slowScroll, grayscale: config.grayscale, scrollCounting: config.scrollCounting};
    const payload = {schema: 1, deviceId: id, updatedAt: Date.now(), data: {settings, days: dailyTotals(days)}};
    const previous = latest.find(item => item.key === `source#extension#${id}`);
    await putRecord(user, `source#extension#${id}`, payload, previous?.revision || 0);
    latest = await listRecords(user);
    display(latest);
    status('Sync complete. Local history remains in this browser.');
  } catch (error) { if (!await signedIn()) { await chrome.runtime.sendMessage({type:'account-changed'}); location.reload(); } else status(`Sync did not complete: ${error.message}`); }
  finally { button.disabled = false; }
});

$('sync-use-plan').addEventListener('click', async () => {
  try {
    const remote = latest.find(item => item.key === 'plan')?.payload?.plan;
    if (!remote) throw new Error('Sync first.');
    const read = await chrome.runtime.sendMessage({type: 'read'});
    if (!read.ok) throw new Error(read.error || 'Could not read local plan.');
    const config = {...read.config, examDate: remote.examDate, baseBudget: remote.baseBudget, minBudget: remote.minBudget, rampEnabled: remote.rampEnabled};
    const saved = await chrome.runtime.sendMessage({type: 'save', config});
    if (!saved.ok) throw new Error(saved.error || 'Could not save plan.');
    location.reload();
  } catch (error) { status(error.message); }
});

$('sync-signout').addEventListener('click', async () => {
  document.querySelector('.settings').dataset.account = 'signed-out';
  try { await signOut(); await chrome.runtime.sendMessage({type:'account-changed'}); location.reload(); }
  catch (error) { status(error.message); }
});

$('claim-legacy').addEventListener('click', async () => {
  if (!confirm('Move the older local plan and history into this account? Only do this if the data is yours.')) return;
  const result = await chrome.runtime.sendMessage({type:'claim-legacy'});
  if (result.ok) location.reload();
  else status(result.error || 'Older data could not be claimed.');
});

$('sync-delete').addEventListener('click', async () => {
  if (!confirm('Delete your FocusRamp cloud plan and uploaded totals? Local history on your devices remains.')) return;
  try {
    await deleteRecords(await account());
    latest = []; display([]);
    status('Your cloud data was deleted. Local history remains on each device.');
  } catch (error) { status(error.message); }
});

refresh().catch(error => status(error.message));
