import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.muischneekm.earthmodded',
  appName: 'Earth Modded',
  webDir: 'www',
  server: {
    url: 'https://www.spawn.co/@spawn/earth-modded',
    allowNavigation: ['spawn.co', '*.spawn.co', 'bigspawn.net', '*.bigspawn.net']
  }
};

export default config;
