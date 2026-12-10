import 'react-native-gesture-handler';
import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { API_BASE_URL } from './src/config/api';
import { AppNavigator } from './src/navigation/AppNavigator';
import { PwaProvider } from './src/components/web/PwaSupport';
import { useNotificationStore } from './src/stores/notificationStore';
import { useAuthStore } from './src/stores/authStore';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold, Outfit_800ExtraBold } from '@expo-google-fonts/outfit';

// Prevent splash screen from automatic hiding before asset loading is complete
SplashScreen.preventAutoHideAsync().catch(() => { });

function MissingApiConfiguration() {
  const { colors } = useTheme();
  return (
    <View style={[styles.config, { backgroundColor: colors.bg }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
        Selaura Student
      </Text>
      <Text accessibilityRole="alert" style={{ color: colors.textSecondary }}>
        The student API is unavailable. Contact your app administrator.
      </Text>
    </View>
  );
}

export default function App() {
  const { token } = useAuthStore();

  // On web, load from /fonts/*.ttf (public/) instead of the Metro-hashed
  // /assets/node_modules/... files: the hashed files are missing from the
  // Cloudflare Pages deployment (they get filtered by .gitignore / wrangler
  // uploads), so the browser receives index.html and OTS throws
  // "invalid sfntVersion". /fonts/* deploy correctly and are already
  // preloaded + @font-face'd in public/index.html.
  const [fontsLoaded, fontsError] = useFonts(
    Platform.OS === 'web'
      ? {
          'Outfit-Regular': { uri: '/fonts/Outfit-Regular.ttf' },
          'Outfit-Medium': { uri: '/fonts/Outfit-Medium.ttf' },
          'Outfit-SemiBold': { uri: '/fonts/Outfit-SemiBold.ttf' },
          'Outfit-Bold': { uri: '/fonts/Outfit-Bold.ttf' },
          'Outfit-ExtraBold': { uri: '/fonts/Outfit-ExtraBold.ttf' },
        }
      : {
          'Outfit-Regular': Outfit_400Regular,
          'Outfit-Medium': Outfit_500Medium,
          'Outfit-SemiBold': Outfit_600SemiBold,
          'Outfit-Bold': Outfit_700Bold,
          'Outfit-ExtraBold': Outfit_800ExtraBold,
        }
  );
  const [fontsTimedOut, setFontsTimedOut] = useState(false);

  // Failsafe: never trap the user on a blank splash if fonts fail or the
  // network is slow (per Expo docs, proceed on loaded OR error).
  useEffect(() => {
    const timeout = setTimeout(() => setFontsTimedOut(true), 8000);
    return () => clearTimeout(timeout);
  }, []);

  const fontsReady = fontsLoaded || !!fontsError || fontsTimedOut;

  useEffect(() => {
    if (fontsReady) {
      SplashScreen.hideAsync().catch(() => { });
    }
  }, [fontsReady]);

  useEffect(() => {
    if (!token) {
      useNotificationStore.getState().reset();
    }
  }, [token]);

  if (!fontsReady) {
    return null; // Splash stays until fonts load, error, or 8s — never forever.
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <PwaProvider>
            <StatusBar style="auto" />
            {API_BASE_URL ? <AppNavigator /> : <MissingApiConfiguration />}
          </PwaProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  config: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  title: { fontSize: 24, fontWeight: '600' },
});
