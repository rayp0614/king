import { randomUUID } from 'crypto';
import { listImages, addImage, deleteImage, getImage } from '../services/imageStore';
import { downloadAndSaveImage, deleteImageFile } from '../services/fileManager';
import { secureHandle } from './validateSender';
import { ImageSaveSchema, IdString, NonNegInt } from './schemas';

export function registerImageHandlers(): void {
  secureHandle('images:list', async (_event, cursor?: string, limit?: number) => {
    const safeCursor = typeof cursor === 'string' ? cursor.slice(0, 200) : undefined;
    const safeLimit = NonNegInt.optional().parse(limit);
    return listImages(safeCursor, safeLimit);
  });

  secureHandle(
    'images:save',
    async (_event, data: unknown) => {
      const parsed = ImageSaveSchema.parse(data);
      const { filename, localUrl } = await downloadAndSaveImage(parsed.url);
      const image = await addImage({
        id: randomUUID(),
        url: localUrl,
        prompt: parsed.prompt,
        aspectRatio: parsed.aspectRatio,
        createdAt: new Date().toISOString(),
        filename,
      });
      return image;
    },
    { maxPerWindow: 30 },
  );

  secureHandle('images:delete', async (_event, id: string) => {
    IdString.parse(id);
    const image = await getImage(id);
    if (image) {
      deleteImageFile(image.filename);
    }
    const success = await deleteImage(id);
    return { success };
  });
}
