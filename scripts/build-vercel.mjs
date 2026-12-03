import {cpSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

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
for (const file of ['index.html', 'privacy.html', 'robots.txt', 'sitemap.xml']) {
  const path = resolve(output, file);
  const original = readFileSync(path, 'utf8');
  if (!original.includes(placeholder)) throw new Error(`${file} is missing the site origin placeholder.`);
  writeFileSync(path, original.replaceAll(placeholder, origin));
}
console.log(`Built FocusRamp static site for ${origin}`);
