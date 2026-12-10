const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const legacyRoot = path.resolve(__dirname, '../../../edumind-apk');
const runtimeManifest = path.join(__dirname, 'package.json');

function within(root, file) {
  return file.startsWith(root + path.sep);
}

module.exports = function mobileMetro(projectRoot) {
  const config = getDefaultConfig(projectRoot);
  const appSource = path.join(projectRoot, 'src');
  const legacySource = path.join(legacyRoot, 'src');
  config.watchFolders.push(legacyRoot);

  config.resolver.resolveRequest = (context, specifier, platform) => {
    const { originModulePath, resolveRequest } = context;
    // The existing screens use the legacy media library API, including its web adapter.
    if (specifier === 'expo-media-library') specifier = 'expo-media-library/legacy';
    if (specifier.startsWith('.')) {
      const requested = path.resolve(path.dirname(originModulePath), specifier);

      // Prefer screens already migrated into this app, with the shared source as fallback.
      if (within(legacySource, requested)) {
        const local = path.join(appSource, path.relative(legacySource, requested));
        try {
          return resolveRequest(context, local, platform);
        } catch (error) {
          if (error.constructor.name !== 'FailedToResolvePathError') throw error;
        }
      } else if (within(appSource, originModulePath) && within(projectRoot, requested)) {
        try {
          return resolveRequest(context, specifier, platform);
        } catch (error) {
          if (error.constructor.name !== 'FailedToResolvePathError') throw error;
          const shared = path.join(legacyRoot, path.relative(projectRoot, requested));
          return resolveRequest(context, shared, platform);
        }
      }
    } else if (!path.isAbsolute(specifier) && within(legacyRoot, originModulePath)) {
      // Resolve the shared source against this workspace's Expo and React versions.
      return resolveRequest({ ...context, originModulePath: runtimeManifest }, specifier, platform);
    }
    return resolveRequest(context, specifier, platform);
  };

  return config;
};
