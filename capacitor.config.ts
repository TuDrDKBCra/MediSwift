import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mediswift.hospital',
  appName: 'MediSwift',
  webDir: 'dist',
  server: {
    url: 'https://mediswift-hospital.web.app',
    cleartext: false,
    errorPath: 'offline.html',
    allowNavigation: [
      'mediswift-hospital.web.app',
      'mediswift-hospital.firebaseapp.com',
      'ache-swift.web.app',
      'ache-swift.firebaseapp.com',
    ],
  },
};

export default config;
