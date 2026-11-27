import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.rnky4.granny3d',
  appName: 'The Attic of Granny',
  webDir: 'dist',
  android: {
    backgroundColor: '#08070a',
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
