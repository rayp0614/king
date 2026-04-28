import { getAllApiKeys, setApiKey, deleteApiKey } from '../services/apiKeyStore';
import { secureHandle } from './validateSender';
import { ApiKeySetSchema, ApiKeyDeleteSchema } from './schemas';

export function registerApiKeyHandlers(): void {
  secureHandle('apiKeys:list', async () => {
    return getAllApiKeys();
  });

  secureHandle(
    'apiKeys:set',
    async (_event, service: string, key: string) => {
      const parsed = ApiKeySetSchema.parse({ service, key });
      await setApiKey(parsed.service, parsed.key);
      return { success: true };
    },
    { maxPerWindow: 20 },
  );

  secureHandle(
    'apiKeys:delete',
    async (_event, service: string) => {
      const parsed = ApiKeyDeleteSchema.parse({ service });
      await deleteApiKey(parsed.service);
      return { success: true };
    },
    { maxPerWindow: 20 },
  );
}
