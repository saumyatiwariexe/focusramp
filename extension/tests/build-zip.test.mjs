import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inflateRawSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {buildExtensionZip, cloudConfig} from '../../scripts/build-extension-zip.mjs';

const source = fileURLToPath(new URL('..', import.meta.url));

function filesInZip(buffer) {
  const files = new Map();
  let offset = 0;
  while (buffer.readUInt32LE(offset) === 0x04034b50) {
    const compressed = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const name = buffer.subarray(offset + 30, offset + 30 + nameLength).toString();
    const start = offset + 30 + nameLength + extraLength;
    files.set(name, inflateRawSync(buffer.subarray(start, start + compressed)));
    offset = start + compressed;
  }
  assert.equal(buffer.readUInt32LE(offset), 0x02014b50);
  return files;
}

test('ZIP contains only runtime files and keeps sync disabled without env values', () => {
  const directory = mkdtempSync(join(tmpdir(), 'focusramp-zip-'));
  try {
    const destination = join(directory, 'extension.zip');
    const result = buildExtensionZip({source, destination, supabaseUrl: '', publishableKey: ''});
    assert.equal(result.configured, false);
    const files = filesInZip(readFileSync(destination));
    assert.equal(files.has('manifest.json'), true);
    assert.equal(files.has('icon128.png'), true);
    assert.equal(files.has('account-local.mjs'), true);
    assert.equal(files.has('README.md'), false);
    assert.equal(files.has('store-assets/small-promo-440x280.png'), false);
    assert.deepEqual(JSON.parse(files.get('manifest.json')).host_permissions.length, 3);
    assert.match(files.get('cloud-config.mjs').toString(), /"supabaseUrl":"","publishableKey":"","emailDeliveryEnabled":false/);
  } finally {rmSync(directory, {recursive: true, force: true});}
});

test('ZIP embeds only the validated public project URL and publishable key', () => {
  const directory = mkdtempSync(join(tmpdir(), 'focusramp-zip-'));
  try {
    const key = 'sb_publishable_' + 'A'.repeat(24);
    const destination = join(directory, 'extension.zip');
    const result = buildExtensionZip({source, destination, supabaseUrl: 'https://example.supabase.co', publishableKey: key, emailDeliveryEnabled:'true'});
    assert.equal(result.configured, true);
    const files = filesInZip(readFileSync(destination));
    const config = files.get('cloud-config.mjs').toString();
    assert.match(config, /https:\/\/example\.supabase\.co\//);
    assert.equal(config.includes(key), true);
    assert.equal(config.includes('"emailDeliveryEnabled":true'), true);
    assert.equal(readFileSync(join(source, 'cloud-config.mjs'), 'utf8').includes(key), false);
  } finally {rmSync(directory, {recursive: true, force: true});}
});

test('build rejects partial configuration and secret keys', () => {
  assert.throws(() => cloudConfig('https://example.supabase.co', ''), /both/);
  assert.throws(() => cloudConfig('https://example.supabase.co', 'sb_secret_' + 'a'.repeat(24)), /publishable key/);
  assert.throws(() => cloudConfig('https://evil.example', 'sb_publishable_' + 'a'.repeat(24)), /project HTTPS URL/);
  assert.throws(() => cloudConfig('', '', 'true'), /without Supabase/);
  assert.throws(() => cloudConfig('https://example.supabase.co', 'sb_publishable_' + 'a'.repeat(24), 'yes'), /true or false/);
});
