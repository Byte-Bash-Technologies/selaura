const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Keep the Student bundle's config cache separate from the shared legacy app.
config.cacheVersion = `${config.cacheVersion}-selaura-student`;

config.resolver.resolveRequest = (context, moduleName, platform) =>
  context.resolveRequest(
    context,
    moduleName === 'expo-media-library' ? 'expo-media-library/legacy' : moduleName,
    platform,
  );

module.exports = config;
