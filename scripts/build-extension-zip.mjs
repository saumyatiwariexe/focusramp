import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {deflateRawSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';

const FILES = [
  'manifest.json', 'icon16.png', 'icon32.png', 'icon48.png', 'icon128.png',
  'worker.js', 'core.mjs', 'content.js', 'pause.html', 'pause.js', 'style.css',
  'popup.html', 'popup.js', 'popup.css', 'options.html', 'options.js', 'options.css',
  'sync-ui.js', 'sync.mjs', 'auth.mjs', 'account-local.mjs', 'cloud-config.mjs'
];

const CRC_TABLE = Uint32Array.from({length: 256}, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) value = CRC_TABLE[(value ^ byte) & 255] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

export function cloudConfig(urlValue = '', keyValue = '', emailDeliveryValue = '') {
  const url = urlValue.trim(), key = keyValue.trim();
  if (!['', 'true', 'false'].includes(emailDeliveryValue)) throw new Error('SUPABASE_EMAIL_DELIVERY_ENABLED must be true or false.');
  const emailDeliveryEnabled = emailDeliveryValue === 'true';
  if (!url && !key) {
    if (emailDeliveryEnabled) throw new Error('Email delivery cannot be enabled without Supabase configuration.');
    return {supabaseUrl: '', publishableKey: '', emailDeliveryEnabled: false};
  }
  if (!url || !key) throw new Error('Set both SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY, or neither.');
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error('SUPABASE_URL must be a project HTTPS URL.'); }
  if (parsed.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(parsed.hostname) || parsed.pathname !== '/' ||
      parsed.search || parsed.hash || parsed.username || parsed.password || parsed.port) throw new Error('SUPABASE_URL must be a project HTTPS URL.');
  if (!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(key)) throw new Error('SUPABASE_PUBLISHABLE_KEY must be a public publishable key, never a secret or service key.');
  return {supabaseUrl: parsed.origin + '/', publishableKey: key, emailDeliveryEnabled};
}

function zip(entries) {
  const local = [], central = [];
  let offset = 0;
  for (const [name, data] of entries) {
    const nameBytes = Buffer.from(name, 'utf8');
    const compressed = deflateRawSync(data, {level: 9});
    const crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(0x800, 6);
    head.writeUInt16LE(8, 8);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(compressed.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(nameBytes.length, 26);
    local.push(head, nameBytes, compressed);

    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50, 0);
    record.writeUInt16LE(20, 4);
    record.writeUInt16LE(20, 6);
    record.writeUInt16LE(0x800, 8);
    record.writeUInt16LE(8, 10);
    record.writeUInt32LE(crc, 16);
    record.writeUInt32LE(compressed.length, 20);
    record.writeUInt32LE(data.length, 24);
    record.writeUInt16LE(nameBytes.length, 28);
    record.writeUInt32LE(offset, 42);
    central.push(record, nameBytes);
    offset += head.length + nameBytes.length + compressed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, directory, end]);
}

export function buildExtensionZip({source = resolve('extension'), destination = resolve('build/downloads/focusramp-extension.zip'),
  supabaseUrl = process.env.SUPABASE_URL || '', publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || '',
  emailDeliveryEnabled = process.env.SUPABASE_EMAIL_DELIVERY_ENABLED || ''} = {}) {
  const config = cloudConfig(supabaseUrl, publishableKey, emailDeliveryEnabled);
  const entries = FILES.map(name => [name, name === 'cloud-config.mjs'
    ? Buffer.from(`// Public project values only. Never place a Supabase service_role or secret key here.\nexport const CLOUD = Object.freeze(${JSON.stringify(config)});\n`)
    : readFileSync(resolve(source, name))]);
  const archive = zip(entries);
  mkdirSync(resolve(destination, '..'), {recursive: true});
  writeFileSync(destination, archive);
  return {destination, configured: Boolean(config.supabaseUrl), files: entries.length, bytes: archive.length};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = buildExtensionZip();
  console.log(`Built extension ZIP (${result.files} files, ${result.bytes} bytes; account sync ${result.configured ? 'configured' : 'disabled'}).`);
}
