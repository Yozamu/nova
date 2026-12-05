import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.yozamu.nova',
  appName: 'Nova Drill',
  webDir: 'dist',
  android: {
    // Keep the WebView running smoothly while a drill plays.
    backgroundColor: '#f5f6fa',
  },
  plugins: {
    BluetoothLe: {
      displayStrings: {
        scanning: 'Recherche du robot…',
        cancel: 'Annuler',
        availableDevices: 'Robots disponibles',
        noDeviceFound: 'Aucun robot trouvé',
      },
    },
  },
};

export default config;
