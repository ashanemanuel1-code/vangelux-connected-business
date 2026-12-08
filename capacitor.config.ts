import type { CapacitorConfig } from '@capacitor/cli';

/**
 * VANGELUX Admin — Android app for the owner.
 * The app opens your live admin (www.vangelux.com, hosted on GitHub Pages), so every update
 * to the website appears in the app automatically — no reinstall needed.
 * If you move the site to a new address, change `url` below and rebuild the app.
 */
const config: CapacitorConfig = {
  appId: 'com.vangelux.admin',
  appName: 'VANGELUX Admin',
  webDir: 'dist',
  server: {
    // Your own domain (moved from ashanemanuel1-code.github.io/vangelux-connected-business on 8 Dec 2026)
    url: 'https://www.vangelux.com/',
    // Stay inside the app for these addresses (the old GitHub address now redirects to www.vangelux.com)
    allowNavigation: ['www.vangelux.com', 'vangelux.com', 'ashanemanuel1-code.github.io'],
    errorPath: 'offline.html', // shown when there is no internet
  },
  android: {
    backgroundColor: '#0B0B0B',
  },
};

export default config;
