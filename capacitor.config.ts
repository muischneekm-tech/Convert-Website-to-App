import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.muischneekm.aiimagegenerator',
  appName: 'AI Image Generator',
  webDir: 'www',
  server: {
    url: 'https://perchance.org/ai-text-to-image-generator',
    allowNavigation: ['perchance.org', '*.perchance.org']
  }
};

export default config;
