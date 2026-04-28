/** Brand configuration, injected at build time from brand.config.json. */
declare const __BRAND_CONFIG__: {
  appName: string;
  appId: string;
  author: { name: string; url: string };
  colors: Record<string, string>;
  fonts: { display: string; heading: string; body: string };
  update: { provider: 'github' | 'generic'; url: string };
};

/** App version string, injected at build time from package.json. */
declare const __APP_VERSION__: string;
