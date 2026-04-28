import { join } from 'path';
import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'crypto';
import { hostname } from 'os';
import { safeStorage, app } from 'electron';
import log from 'electron-log/main';
import { getDataDir } from './paths';
import { readJson, writeJsonAtomic, withJsonLock } from './atomicJson';

/**
 * On-disk shape. `encryptedKey` is base64-encoded ciphertext from
 * `safeStorage.encryptString`. Legacy entries with plaintext `key` are
 * migrated in-place on first read.
 */
interface StoredKey {
  encryptedKey?: string;
  /** @deprecated Plaintext \u2014 present only in pre-safeStorage files. Migrated on load. */
  key?: string;
  savedAt: string;
}

interface ApiKeyStore {
  keys: Record<string, StoredKey>;
}

const ENV_MAP: Record<string, string> = { fal: 'FAL_KEY' };

function getStorePath(): string {
  return join(getDataDir(), 'api-keys.json');
}

function canEncrypt(): boolean {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// AES-256-GCM fallback for Linux without libsecret
// ---------------------------------------------------------------------------

/**
 * Derive a machine-specific key from userData path + hostname. Not as secure
 * as the OS keychain, but meaningfully better than base64. The key is stable
 * across app restarts on the same machine.
 */
function deriveFallbackKey(): Buffer {
  const material = `king:${app.getPath('userData')}:${process.platform}:${hostname()}`;
  return createHash('sha256').update(material).digest();
}

function fallbackEncrypt(plain: string): string {
  const key = deriveFallbackKey();
  const iv = randomBytes(16);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Format: aes:<iv(16)><tag(16)><ciphertext> all base64
  return 'aes:' + Buffer.concat([iv, tag, encrypted]).toString('base64');
}

function fallbackDecrypt(encoded: string): string | null {
  try {
    const raw = Buffer.from(encoded.slice('aes:'.length), 'base64');
    if (raw.length < 33) return null; // iv(16) + tag(16) + at least 1 byte
    const key = deriveFallbackKey();
    const iv = raw.subarray(0, 16);
    const tag = raw.subarray(16, 32);
    const ciphertext = raw.subarray(32);
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Encrypt / decrypt with OS keychain or AES fallback
// ---------------------------------------------------------------------------

function encrypt(plain: string): string {
  if (canEncrypt()) {
    return safeStorage.encryptString(plain).toString('base64');
  }
  log.warn(
    'safeStorage unavailable \u2014 using AES-256-GCM fallback. Install libsecret for stronger protection.',
  );
  return fallbackEncrypt(plain);
}

function decrypt(encoded: string): string | null {
  // Legacy plaintext fallback (pre-AES migration).
  if (encoded.startsWith('plain:')) {
    try {
      return Buffer.from(encoded.slice('plain:'.length), 'base64').toString('utf8');
    } catch {
      return null;
    }
  }
  // AES-256-GCM fallback entries.
  if (encoded.startsWith('aes:')) {
    return fallbackDecrypt(encoded);
  }
  // Default: OS keychain (safeStorage).
  if (!canEncrypt()) return null;
  try {
    return safeStorage.decryptString(Buffer.from(encoded, 'base64'));
  } catch (err) {
    log.warn('safeStorage decrypt failed', err);
    return null;
  }
}

function readStoreRaw(): ApiKeyStore {
  return readJson<ApiKeyStore>(getStorePath(), { keys: {} });
}

function writeStoreRaw(store: ApiKeyStore): void {
  writeJsonAtomic(getStorePath(), store);
}

/**
 * One-shot upgrade: migrates legacy entries to the current encryption scheme.
 * 1. Plaintext `key` field → encrypt and drop plaintext.
 * 2. `plain:` base64 fallback → re-encrypt with AES-256-GCM (or safeStorage).
 * Runs on every read but is a no-op once fully migrated.
 */
function migrateIfNeeded(store: ApiKeyStore): { store: ApiKeyStore; migrated: boolean } {
  let migrated = false;
  for (const [service, entry] of Object.entries(store.keys)) {
    // Legacy plaintext field migration.
    if (!entry.encryptedKey && typeof entry.key === 'string') {
      store.keys[service] = {
        encryptedKey: encrypt(entry.key),
        savedAt: entry.savedAt,
      };
      migrated = true;
      continue;
    }
    // Re-encrypt old `plain:` base64 entries with proper encryption.
    if (entry.encryptedKey?.startsWith('plain:')) {
      const plain = decrypt(entry.encryptedKey);
      if (plain) {
        store.keys[service] = {
          encryptedKey: encrypt(plain),
          savedAt: entry.savedAt,
        };
        migrated = true;
      }
    }
  }
  return { store, migrated };
}

function readStore(): ApiKeyStore {
  const raw = readStoreRaw();
  const { store, migrated } = migrateIfNeeded(raw);
  if (migrated) writeStoreRaw(store);
  return store;
}

function getDecryptedKey(service: string): string | null {
  const store = readStore();
  const entry = store.keys[service];
  if (!entry?.encryptedKey) return null;
  return decrypt(entry.encryptedKey);
}

export function getApiKey(service: string): string | null {
  return getDecryptedKey(service);
}

export function getAllApiKeys(): Record<string, { maskedKey: string; savedAt: string }> {
  const store = readStore();
  const result: Record<string, { maskedKey: string; savedAt: string }> = {};
  for (const [service, entry] of Object.entries(store.keys)) {
    const plain = entry.encryptedKey ? decrypt(entry.encryptedKey) : null;
    result[service] = {
      maskedKey: plain ? maskKey(plain) : '****',
      savedAt: entry.savedAt,
    };
  }
  return result;
}

export async function setApiKey(service: string, key: string): Promise<void> {
  const path = getStorePath();
  await withJsonLock(path, () => {
    const store = readStore();
    store.keys[service] = { encryptedKey: encrypt(key), savedAt: new Date().toISOString() };
    writeStoreRaw(store);
  });

  // Mirror into process.env so SDK clients (e.g. fal-ai) pick it up without
  // re-reading the encrypted file on every call.
  const envVar = ENV_MAP[service];
  if (envVar) process.env[envVar] = key;
}

export async function deleteApiKey(service: string): Promise<void> {
  const path = getStorePath();
  await withJsonLock(path, () => {
    const store = readStore();
    delete store.keys[service];
    writeStoreRaw(store);
  });

  const envVar = ENV_MAP[service];
  if (envVar) delete process.env[envVar];
}

/** Load saved keys into process.env on startup. */
export function loadApiKeysIntoEnv(): void {
  const store = readStore();
  for (const [service, envVar] of Object.entries(ENV_MAP)) {
    if (!process.env[envVar] && store.keys[service]?.encryptedKey) {
      const plain = decrypt(store.keys[service].encryptedKey!);
      if (plain) process.env[envVar] = plain;
    }
  }
}

function maskKey(key: string): string {
  if (key.length <= 12) return '****';
  return key.slice(0, 6) + '****' + key.slice(-4);
}
