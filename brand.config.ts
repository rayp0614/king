/**
 * Brand configuration — the single file to edit for white-labeling.
 *
 * Change these values and rebuild to create your own branded version.
 * All references to "King" and the default color palette throughout
 * the app read from this config at build time.
 *
 * IMPORTANT: This project is licensed under AGPL-3.0. Any distributed
 * modifications must remain open-source. See FORK_NOTICE.md.
 */

export interface BrandConfig {
  /** App display name (shown in header, title bar, OAuth pages). */
  appName: string;

  /** Reverse-DNS app identifier for electron-builder. */
  appId: string;

  /** Author / company metadata. */
  author: {
    name: string;
    url: string;
  };

  /** Brand color palette — maps to CSS custom properties in tokens.css. */
  colors: {
    cream: string;
    blush: string;
    shell: string;
    champagne: string;
    lightPink: string;
    darkPink: string;
    saffron: string;
    bean: string;
    umber: string;
    textDarker: string;
    cinnamon: string;
    red: string;
    darkRed: string;
    success: string;
    warning: string;
    error: string;
    muted: string;
  };

  /** Font family stacks. */
  fonts: {
    display: string;
    heading: string;
    body: string;
  };

  /** Auto-update configuration. */
  update: {
    /** 'github' for GitHub Releases, 'generic' for custom URL. */
    provider: 'github' | 'generic';
    /** GitHub repo (owner/repo) or generic base URL. */
    url: string;
  };
}

const brand: BrandConfig = {
  appName: 'King',
  appId: 'com.unstablemind.king',

  author: {
    name: 'Ken Kai',
    url: 'https://youtube.com/@kenkaidoesai',
  },

  colors: {
    cream: '#ffee8c',
    blush: '#ffcbd6',
    shell: '#fff8e0',
    champagne: '#fff1b8',
    lightPink: '#ffdde3',
    darkPink: '#ff94ac',
    saffron: '#ffee8c',
    bean: '#33201a',
    umber: '#7a4432',
    textDarker: '#2a1912',
    cinnamon: '#d93a63',
    red: '#b82a57',
    darkRed: '#821a3c',
    success: '#5a7f3a',
    warning: '#c9821f',
    error: '#821a3c',
    muted: '#7a4432',
  },

  fonts: {
    display: "Genty, Rocaone, 'Arial Rounded MT Bold', Arial, sans-serif",
    heading: "Rocaone, 'Arial Rounded MT Bold', Arial, sans-serif",
    body: "Helveticaneue, 'Helvetica Neue', Helvetica, Arial, sans-serif",
  },

  update: {
    provider: 'github',
    url: 'KenKaiii/king',
  },
};

export default brand;
