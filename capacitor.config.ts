import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.botgroupllc.convertwebsitetoapp',
  appName: 'The Lion',
  webDir: 'www',
  server: {
    allowNavigation: ['perchance.org'],
  },
};

export default config;
