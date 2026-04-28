import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'path';
import { readFileSync } from 'fs';
import type { Plugin } from 'vite';

// ---------------------------------------------------------------------------
// Build-time constants
// ---------------------------------------------------------------------------

const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8')) as {
  version: string;
};

// Brand config — the single file to edit for white-labeling. Read the JSON
// version at build time and inject it as a global define.
const brand = JSON.parse(readFileSync(resolve(__dirname, 'brand.config.json'), 'utf8'));

const sharedDefines = {
  __APP_VERSION__: JSON.stringify(pkg.version),
  __BRAND_CONFIG__: JSON.stringify(brand),
};

// ---------------------------------------------------------------------------
// Brand token replacement plugin
// ---------------------------------------------------------------------------

/**
 * Vite plugin that replaces the default color values in tokens.css with
 * colors from brand.config.ts at build time. This allows white-labelers
 * to change the entire color palette by editing a single file.
 */
function brandTokensPlugin(): Plugin {
  const colorMap: Record<string, string> = {
    '#ffee8c': brand.colors.cream,
    '#ffcbd6': brand.colors.blush,
    '#fff8e0': brand.colors.shell,
    '#fff1b8': brand.colors.champagne,
    '#ffdde3': brand.colors.lightPink,
    '#ff94ac': brand.colors.darkPink,
    '#33201a': brand.colors.bean,
    '#7a4432': brand.colors.umber,
    '#2a1912': brand.colors.textDarker,
    '#d93a63': brand.colors.cinnamon,
    '#b82a57': brand.colors.red,
    '#821a3c': brand.colors.darkRed,
    '#5a7f3a': brand.colors.success,
    '#c9821f': brand.colors.warning,
  };

  return {
    name: 'brand-tokens',
    transform(code, id) {
      if (!id.endsWith('tokens.css')) return;

      let result = code;
      for (const [original, replacement] of Object.entries(colorMap)) {
        if (original !== replacement) {
          result = result.replaceAll(original, replacement);
        }
      }

      // Replace font family stacks
      if (brand.fonts.heading !== "Rocaone, 'Arial Rounded MT Bold', Arial, sans-serif") {
        result = result.replaceAll(
          "Rocaone, 'Arial Rounded MT Bold', Arial, sans-serif",
          brand.fonts.heading,
        );
      }
      if (brand.fonts.body !== "Helveticaneue, 'Helvetica Neue', Helvetica, Arial, sans-serif") {
        result = result.replaceAll(
          "Helveticaneue, 'Helvetica Neue', Helvetica, Arial, sans-serif",
          brand.fonts.body,
        );
      }

      return result === code ? undefined : { code: result, map: null };
    },
  };
}

// ---------------------------------------------------------------------------
// Electron-Vite config
// ---------------------------------------------------------------------------

export default defineConfig({
  // electron-vite v5 auto-externalizes every `dependencies` entry from
  // package.json for the main + preload bundles, so we no longer need an
  // explicit `rollupOptions.external` list for @fal-ai/client, electron-updater,
  // or electron-log. If a specific package ever needs to be FORCED external
  // (e.g. a transitive binary dep), use `build.externalizeDeps.include` rather
  // than reintroducing `rollupOptions.external`.
  // https://electron-vite.org/guide/dependency-handling
  main: {
    define: sharedDefines,
  },
  preload: {},
  renderer: {
    resolve: {
      alias: {
        '@': resolve('src/renderer/src'),
      },
    },
    define: sharedDefines,
    plugins: [react(), tailwindcss(), brandTokensPlugin()],
  },
});
