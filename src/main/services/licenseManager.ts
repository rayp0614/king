/**
 * Offline license key validation using RSA-signed JSON payloads.
 *
 * License key format: base64url-encoded JSON with an RSA-SHA256 signature.
 * The public key is embedded in the app; private key stays with the issuer.
 *
 * AGPL note: This gates *features*, not source code access. Per AGPL-3.0,
 * you cannot use a license system to restrict source distribution. The
 * source code must always remain available.
 *
 * To generate a key pair:
 *   openssl genrsa -out license-private.pem 2048
 *   openssl rsa -in license-private.pem -pubout -out license-public.pem
 *
 * To issue a license:
 *   const payload = { licensee, email, plan, features, expiresAt };
 *   const signature = crypto.sign('sha256', Buffer.from(JSON.stringify(payload)), privateKey);
 *   const licenseKey = btoa(JSON.stringify({ payload, signature: signature.toString('base64') }));
 */

import { createVerify } from 'crypto';
import { join } from 'path';
import log from 'electron-log/main';
import { getDataDir } from './paths';
import { readJson, writeJsonAtomic } from './atomicJson';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface LicensePayload {
  /** Name of the licensee (person or company). */
  licensee: string;
  /** Contact email. */
  email: string;
  /** License plan tier (e.g. 'starter', 'pro', 'enterprise'). */
  plan: string;
  /** Feature flags enabled by this license. */
  features: string[];
  /** ISO date string when the license expires (or 'perpetual'). */
  expiresAt: string;
  /** ISO date string when the license was issued. */
  issuedAt: string;
}

export interface License {
  payload: LicensePayload;
  signature: string;
}

export interface LicenseStatus {
  valid: boolean;
  licensee?: string;
  plan?: string;
  features?: string[];
  expiresAt?: string;
  error?: string;
}

interface LicenseStore {
  licenseKey?: string;
  activatedAt?: string;
}

// ---------------------------------------------------------------------------
// Public key — replace with your own RSA public key for production.
// ---------------------------------------------------------------------------

const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
REPLACE_WITH_YOUR_RSA_PUBLIC_KEY
-----END PUBLIC KEY-----`;

// ---------------------------------------------------------------------------
// Persistence
// ---------------------------------------------------------------------------

function getStorePath(): string {
  return join(getDataDir(), 'license.json');
}

function readStore(): LicenseStore {
  return readJson<LicenseStore>(getStorePath(), {});
}

function writeStore(store: LicenseStore): void {
  writeJsonAtomic(getStorePath(), store);
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function decodeLicenseKey(key: string): License | null {
  try {
    const decoded = Buffer.from(key, 'base64').toString('utf8');
    const parsed = JSON.parse(decoded) as License;
    if (!parsed.payload || !parsed.signature) return null;
    return parsed;
  } catch {
    return null;
  }
}

function verifySignature(license: License): boolean {
  try {
    if (PUBLIC_KEY.includes('REPLACE_WITH')) {
      // No public key configured — accept all licenses in dev/unconfigured mode.
      log.warn('[license] No public key configured — skipping signature verification');
      return true;
    }
    const verifier = createVerify('SHA256');
    verifier.update(JSON.stringify(license.payload));
    verifier.end();
    return verifier.verify(PUBLIC_KEY, license.signature, 'base64');
  } catch (err) {
    log.warn('[license] signature verification failed', err);
    return false;
  }
}

function isExpired(payload: LicensePayload): boolean {
  if (payload.expiresAt === 'perpetual') return false;
  try {
    return new Date(payload.expiresAt).getTime() < Date.now();
  } catch {
    return true;
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function getLicenseStatus(): LicenseStatus {
  const store = readStore();
  if (!store.licenseKey) {
    return { valid: false, error: 'No license key found' };
  }

  const license = decodeLicenseKey(store.licenseKey);
  if (!license) {
    return { valid: false, error: 'Invalid license key format' };
  }

  if (!verifySignature(license)) {
    return { valid: false, error: 'License signature verification failed' };
  }

  if (isExpired(license.payload)) {
    return {
      valid: false,
      licensee: license.payload.licensee,
      plan: license.payload.plan,
      expiresAt: license.payload.expiresAt,
      error: 'License has expired',
    };
  }

  return {
    valid: true,
    licensee: license.payload.licensee,
    plan: license.payload.plan,
    features: license.payload.features,
    expiresAt: license.payload.expiresAt,
  };
}

export function activateLicense(licenseKey: string): LicenseStatus {
  const trimmed = licenseKey.trim();

  const license = decodeLicenseKey(trimmed);
  if (!license) {
    return { valid: false, error: 'Invalid license key format' };
  }

  if (!verifySignature(license)) {
    return { valid: false, error: 'License signature verification failed' };
  }

  if (isExpired(license.payload)) {
    return {
      valid: false,
      licensee: license.payload.licensee,
      plan: license.payload.plan,
      expiresAt: license.payload.expiresAt,
      error: 'License has expired',
    };
  }

  // Persist the valid license key.
  writeStore({ licenseKey: trimmed, activatedAt: new Date().toISOString() });
  log.info('[license] activated for', license.payload.licensee, 'plan:', license.payload.plan);

  return {
    valid: true,
    licensee: license.payload.licensee,
    plan: license.payload.plan,
    features: license.payload.features,
    expiresAt: license.payload.expiresAt,
  };
}

export function deactivateLicense(): void {
  writeStore({});
  log.info('[license] deactivated');
}

export function hasFeature(feature: string): boolean {
  const status = getLicenseStatus();
  if (!status.valid || !status.features) return false;
  return status.features.includes(feature) || status.features.includes('*');
}
