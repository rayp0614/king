import { listAdReferences, addAdReference, deleteAdReference } from '../services/adReferenceStore';
import { secureHandle } from './validateSender';
import { AdReferenceCreateSchema, IdString } from './schemas';

export function registerAdReferenceHandlers(): void {
  secureHandle('adReferences:list', async () => listAdReferences());

  secureHandle(
    'adReferences:create',
    async (_event, data: unknown) => {
      const parsed = AdReferenceCreateSchema.parse(data);
      return addAdReference(
        { name: parsed.file.name, buffer: Buffer.from(parsed.file.buffer) },
        { width: parsed.width, height: parsed.height, aspectRatio: parsed.aspectRatio },
      );
    },
    { maxPerWindow: 30 },
  );

  secureHandle('adReferences:delete', async (_event, id: string) => {
    IdString.parse(id);
    const success = await deleteAdReference(id);
    return { success };
  });
}
