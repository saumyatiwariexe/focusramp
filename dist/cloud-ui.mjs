import {deviceId, callCloud, webDays, cloudSummary} from './cloud-sync.mjs';
import {cloudConfig, signIn, signUp, signedIn, accessToken, signOut, userId} from './auth.mjs';

const LOCAL = 'focusramp.web.v1';
localStorage.removeItem('focusramp.sync.settings.v1');
const host = document.querySelector('#privacy-view .privacy-content');
const panel = document.createElement('section');
panel.className = 'cloud-panel';
panel.innerHTML = `<h2>Sync across your devices</h2><p>Your plan and daily totals can be stored in a private account. Detailed tasks stay in this browser. Sync runs only when you press <strong>Sync now</strong>.</p>
  <form id="cloud-account" class="settings-form" hidden><div class="form-grid"><label>Email<input id="cloud-email" type="email" autocomplete="email" required></label><label>Password<input id="cloud-password" type="password" minlength="8" autocomplete="current-password" required></label></div><div class="form-actions"><button class="button primary" id="cloud-sign-in" type="submit">Sign in</button><button class="button secondary" id="cloud-sign-up" type="button">Create account</button></div><p class="fine-print">Account creation may require email confirmation. Use a unique password.</p></form>
  <div class="form-actions"><button class="button primary" id="cloud-sync" type="button" hidden>Sync now</button><button class="button secondary" id="cloud-sign-out" type="button" hidden>Sign out</button></div><p id="cloud-status" role="status"></p>
  <div id="cloud-summary" class="cloud-summary" hidden><h3>Across your devices</h3><div class="cloud-summary-grid"><div><strong id="cloud-web">—</strong><span>web focus minutes</span></div><div><strong id="cloud-extension">—</strong><span>browser scrolls</span></div><div><strong id="cloud-android">—</strong><span>Android scrolls</span></div></div><p class="fine-print">These are separate measurements. Scroll events are not Reel counts. A device appears after you sync it while signed in to this account.</p></div>
  <div id="cloud-conflict" hidden><p>Your cloud account has a different exam plan. Choose which one to keep.</p><div class="form-actions"><button id="cloud-use-plan" class="button secondary" type="button">Use cloud plan here</button><button id="cloud-replace-plan" class="button secondary" type="button">Replace cloud plan</button></div></div>
  <button id="cloud-delete" class="button danger" type="button" hidden>Delete my cloud data</button><p class="fine-print">Signing out keeps local history here. Deleting cloud data removes this account’s uploaded records, not records stored on your devices.</p>`;
host.append(panel);
const $ = id => document.getElementById(id);
let latest = [], config = null;
function status(message) { $('cloud-status').textContent = message; }
function localPlan() {
  try {
    const plan = JSON.parse(localStorage.getItem(LOCAL) || 'null')?.plan;
    if (!plan) return null;
    const {examName, examDate, baseBudget, minBudget, rampEnabled, adult} = plan;
    return {examName, examDate, baseBudget, minBudget, rampEnabled, adult};
  } catch { return null; }
}
function present(items) {
  const totals = cloudSummary(items);
  $('cloud-web').textContent = totals.web.present ? totals.web.completedMinutes.toLocaleString() : '—';
  $('cloud-extension').textContent = totals.extension.present ? totals.extension.scrollBursts.toLocaleString() : '—';
  $('cloud-android').textContent = totals.android.present ? totals.android.scrolls.toLocaleString() : '—';
  $('cloud-summary').hidden = false;
  const remote = items.find(item => item.key === 'plan');
  $('cloud-conflict').hidden = !(remote && localPlan() && JSON.stringify(remote.payload.plan) !== JSON.stringify(localPlan()));
}
function buttons() {
  const active = !!config && signedIn();
  $('cloud-account').hidden = !config || active;
  $('cloud-sync').hidden = !active;
  $('cloud-sign-out').hidden = !active;
  $('cloud-delete').hidden = !active;
  if (!config) status('Cloud accounts are being set up. Your local planner remains available.');
  else if (active) status('Signed in. Press Sync now to share your plan and recent totals.');
  else status('Sign in to keep a private copy of your plan and daily totals.');
}
try { config = await cloudConfig(); } catch { config = null; }
buttons();
$('cloud-account').addEventListener('submit', async event => {
  event.preventDefault();
  try { await signIn(config, $('cloud-email').value.trim(), $('cloud-password').value); $('cloud-password').value = ''; buttons(); }
  catch (error) { status(error.message); }
});
$('cloud-sign-up').addEventListener('click', async () => {
  if (!$('cloud-email').reportValidity() || !$('cloud-password').reportValidity()) return;
  try {
    const data = await signUp(config, $('cloud-email').value.trim(), $('cloud-password').value);
    $('cloud-password').value = '';
    buttons();
    status(data.access_token ? 'Account created. You can sync now.' : 'Check your email to confirm your account, then sign in.');
  } catch (error) { status(error.message); }
});
$('cloud-sign-out').addEventListener('click', async () => { await signOut(config); latest=[]; $('cloud-summary').hidden=true; $('cloud-conflict').hidden=true; buttons(); });
async function put(key, payload, revision = 0) {
  const token = await accessToken(config);
  const method = revision ? 'PATCH' : 'POST';
  await callCloud(config, token, method, key, payload, revision, userId());
}
async function list() { return callCloud(config, await accessToken(config), 'GET'); }
$('cloud-sync').addEventListener('click', async () => {
  const button = $('cloud-sync'); button.disabled = true; status('Syncing your account…');
  try {
    latest = await list();
    const plan = localPlan();
    if (plan && !latest.some(item => item.key === 'plan')) await put('plan', {plan});
    const id = deviceId(localStorage), key = `source#web#${id}`;
    const old = latest.find(item => item.key === key);
    const state = JSON.parse(localStorage.getItem(LOCAL) || 'null');
    await put(key, {schema:1, deviceId:id, updatedAt:Date.now(), data:{days:webDays(state?.events || [])}}, old?.revision || 0);
    latest = await list(); present(latest);
    status('Sync complete. Local history remains available offline.');
  } catch (error) { buttons(); status(`Sync did not complete: ${error.message}`); }
  finally { button.disabled = false; }
});
$('cloud-use-plan').addEventListener('click', () => {
  const plan = latest.find(item => item.key === 'plan')?.payload?.plan;
  if (!plan) return;
  window.dispatchEvent(new CustomEvent('focusramp:use-cloud-plan', {detail:plan}));
  $('cloud-conflict').hidden = true; status('Cloud plan applied in this browser. Other devices update when they sync.');
});
$('cloud-replace-plan').addEventListener('click', async () => {
  try {
    const remote = latest.find(item => item.key === 'plan'), plan = localPlan();
    if (!remote || !plan) throw new Error('Sync first and create a local plan.');
    await put('plan', {plan}, remote.revision);
    latest = await list(); present(latest);
    status('Cloud plan replaced. Other devices update when they sync.');
  } catch (error) { status(error.message); }
});
$('cloud-delete').addEventListener('click', async () => {
  if (!confirm('Delete all uploaded FocusRamp data for your account? Local device history will remain.')) return;
  try {
    await callCloud(config, await accessToken(config), 'DELETE');
    latest = []; present([]); $('cloud-conflict').hidden = true;
    status('Cloud data deleted. Local data is still on each device.');
  } catch (error) { status(error.message); }
});
