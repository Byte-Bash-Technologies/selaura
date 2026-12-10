const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');

module.exports = function mobileConfig(audience) {
  const legacyRoot = path.resolve(__dirname, '../../../edumind-apk');
  const legacyEnvFile = path.join(legacyRoot, '.env');
  const legacyEnv = existsSync(legacyEnvFile) ? parseEnv(readFileSync(legacyEnvFile, 'utf8')) : {};
  const setting = (key) => process.env[key] ?? legacyEnv[key];
  const name = audience === 'student' ? 'Selaura Student' : 'Selaura Staff';

  return {
    name,
    slug: `selaura-${audience}`,
    version: '0.1.0',
    scheme: `selaura-${audience}`,
    userInterfaceStyle: 'automatic',
    ios: { bundleIdentifier: `com.selaura.${audience}` },
    android: { package: `com.selaura.${audience}` },
    web: {
      bundler: 'metro',
      output: 'single',
      favicon: path.join(legacyRoot, 'assets/web-favicon.png'),
    },
    extra: {
      apiUrl: setting('EXPO_PUBLIC_API_URL'),
      firebaseApiKey: setting('EXPO_PUBLIC_FIREBASE_API_KEY'),
      firebaseAuthDomain: setting('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN'),
      firebaseProjectId: setting('EXPO_PUBLIC_FIREBASE_PROJECT_ID'),
      firebaseStorageBucket: setting('EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET'),
      firebaseMessagingSenderId: setting('EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'),
      firebaseAppId: setting('EXPO_PUBLIC_FIREBASE_APP_ID'),
      firebaseVapidKey: setting('EXPO_PUBLIC_FIREBASE_VAPID_KEY'),
      googleWebClientId: setting('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'),
    },
  };
};
