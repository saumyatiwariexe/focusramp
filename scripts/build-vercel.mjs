import {cpSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {buildExtensionZip} from './build-extension-zip.mjs';

const source = resolve('dist');
const output = resolve('build');
const placeholder = 'https://focusramp.invalid';
const candidate = process.env.PUBLIC_SITE_ORIGIN || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
let origin;
try {
  const url = new URL(candidate);
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password) throw new Error();
  origin = url.origin;
} catch {
  throw new Error('Set PUBLIC_SITE_ORIGIN or enable Vercel’s VERCEL_PROJECT_PRODUCTION_URL system variable.');
}

rmSync(output, {recursive: true, force: true});
mkdirSync(output, {recursive: true});
cpSync(source, output, {recursive: true});
const supabaseUrl = process.env.SUPABASE_URL || '';
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || '';
const emailDeliverySetting = process.env.SUPABASE_EMAIL_DELIVERY_ENABLED || 'false';
if (!['true','false'].includes(emailDeliverySetting)) throw new Error('SUPABASE_EMAIL_DELIVERY_ENABLED must be true or false.');
const emailDeliveryEnabled = emailDeliverySetting === 'true';
if (emailDeliveryEnabled && (!supabaseUrl || !publishableKey)) throw new Error('Email delivery needs a configured Supabase project.');
if (supabaseUrl || publishableKey) {
  if (!supabaseUrl || !publishableKey) throw new Error('Set both SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY, or neither.');
  const url = new URL(supabaseUrl);
  if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) throw new Error('SUPABASE_URL must be a project HTTPS origin.');
  if (!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(publishableKey)) throw new Error('SUPABASE_PUBLISHABLE_KEY must be a public publishable key, never a secret key.');
  writeFileSync(resolve(output, 'cloud-config.json'), JSON.stringify({supabaseUrl:url.origin,publishableKey,emailDeliveryEnabled}, null, 2) + '\n');
}
const extension = buildExtensionZip({destination:resolve(output,'downloads/focusramp-extension.zip')});
for (const file of ['index.html', 'privacy.html', 'robots.txt', 'sitemap.xml']) {
  const path = resolve(output, file);
  const original = readFileSync(path, 'utf8');
  if (!original.includes(placeholder)) throw new Error(`${file} is missing the site origin placeholder.`);
  writeFileSync(path, original.replaceAll(placeholder, origin));
}
console.log(`Built FocusRamp static site for ${origin}`);
console.log(supabaseUrl ? 'Supabase account UI configured with public client values.' : 'Supabase account UI disabled until public client values are configured.');
console.log(`Built extension download (${extension.files} files; account sync ${extension.configured ? 'configured' : 'disabled'}).`);
