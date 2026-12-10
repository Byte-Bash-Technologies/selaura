module.exports = {
  name: 'Selaura Student',
  slug: 'selaura-student',
  version: '0.1.0',
  scheme: 'selaura-student',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  ios: { bundleIdentifier: 'com.selaura.student' },
  android: {
    package: 'com.selaura.student',
    ...(process.env.GOOGLE_SERVICES_JSON && { googleServicesFile: process.env.GOOGLE_SERVICES_JSON }),
  },
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: './assets/web-favicon.png',
  },
  plugins: [
    'expo-audio',
    'expo-font',
    'expo-web-browser',
    ['expo-notifications', { sounds: ['./assets/edumint/notification_sound.wav'] }],
    ...(process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME
      ? [['@react-native-google-signin/google-signin', {
        iosUrlScheme: process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME,
      }]]
      : []),
  ],
};
