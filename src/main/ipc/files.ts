import { dialog, BrowserWindow, app } from 'electron';
import { writeFileSync, readFileSync } from 'fs';
import { join } from 'path';
import { resolveLocalFileUrl } from '../services/paths';
import { secureHandle } from './validateSender';
import { FileDownloadSchema } from './schemas';

export function registerFileHandlers(): void {
  secureHandle(
    'files:download',
    async (_event, url: string, filename: string) => {
      const parsed = FileDownloadSchema.parse({ url, filename });
      const win = BrowserWindow.getFocusedWindow();
      if (!win) return { success: false };

      const { filePath } = await dialog.showSaveDialog(win, {
        defaultPath: join(app.getPath('downloads'), parsed.filename),
        filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
      });

      if (!filePath) return { success: false, cancelled: true };

      let buffer: Buffer;

      if (parsed.url.startsWith('local-file://')) {
        const localPath = resolveLocalFileUrl(parsed.url);
        if (!localPath) {
          throw new Error('Invalid local file path');
        }
        buffer = readFileSync(localPath);
      } else {
        const response = await fetch(parsed.url);
        if (!response.ok) {
          throw new Error('Failed to download');
        }
        buffer = Buffer.from(await response.arrayBuffer());
      }

      writeFileSync(filePath, buffer);

      return { success: true, filePath };
    },
    { maxPerWindow: 20 },
  );
}
