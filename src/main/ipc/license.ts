import { secureHandle } from './validateSender';
import { getLicenseStatus, activateLicense, deactivateLicense } from '../services/licenseManager';
import { z } from 'zod';

const LicenseKeySchema = z.string().min(1).max(10_000);

export function registerLicenseHandlers(): void {
  secureHandle('license:status', async () => {
    return getLicenseStatus();
  });

  secureHandle(
    'license:activate',
    async (_event, licenseKey: string) => {
      const parsed = LicenseKeySchema.parse(licenseKey);
      return activateLicense(parsed);
    },
    { maxPerWindow: 5, windowMs: 30_000 },
  );

  secureHandle('license:deactivate', async () => {
    deactivateLicense();
    return { success: true };
  });
}
