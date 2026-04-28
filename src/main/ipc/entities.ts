import {
  listEntities,
  addEntity,
  updateEntity,
  deleteEntity,
  saveEntityImages,
} from '../services/entityStore';
import { secureHandle } from './validateSender';
import { EntityType, EntityCreateSchema, EntityUpdateSchema, IdString } from './schemas';

export function registerEntityHandlers(): void {
  secureHandle('entities:list', async (_event, entityType: string) => {
    const parsed = EntityType.safeParse(entityType);
    if (!parsed.success) return [];
    return listEntities(parsed.data);
  });

  secureHandle(
    'entities:create',
    async (_event, entityType: string, data: unknown) => {
      const type = EntityType.parse(entityType);
      const parsed = EntityCreateSchema.parse(data);

      const buffers = parsed.files.map((f) => ({
        name: f.name,
        buffer: Buffer.from(f.buffer),
      }));
      const imageUrls = saveEntityImages(type, buffers);
      return await addEntity(type, parsed.name, imageUrls, parsed.productType);
    },
    { maxPerWindow: 30 },
  );

  secureHandle(
    'entities:update',
    async (_event, entityType: string, id: string, data: unknown) => {
      const type = EntityType.parse(entityType);
      IdString.parse(id);
      const parsed = EntityUpdateSchema.parse(data);

      let newUrls: string[] = [];
      if (parsed.newFiles.length > 0) {
        const buffers = parsed.newFiles.map((f) => ({
          name: f.name,
          buffer: Buffer.from(f.buffer),
        }));
        newUrls = saveEntityImages(type, buffers);
      }

      const allImages = [...parsed.existingImages, ...newUrls];
      const updated = await updateEntity(type, id, parsed.name, allImages, parsed.productType);
      if (!updated) throw new Error('Entity not found');
      return updated;
    },
    { maxPerWindow: 30 },
  );

  secureHandle('entities:delete', async (_event, entityType: string, id: string) => {
    const parsed = EntityType.safeParse(entityType);
    if (!parsed.success) return { success: false };
    IdString.parse(id);
    const success = await deleteEntity(parsed.data, id);
    return { success };
  });
}
