import React, { useEffect } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import LegacyApp from '../../../../edumind-apk/App';
import { useAuthStore } from '../../../../edumind-apk/src/stores/authStore';

type Audience = 'student' | 'staff';

const allowedRoles: Record<Audience, readonly string[]> = {
  student: ['student'],
  staff: ['teacher', 'admin', 'institution'],
};

export default function RoleApp({ audience }: { audience: Audience }) {
  const { token, user, logout } = useAuthStore();
  const wrongRole = !!token && !!user && !allowedRoles[audience].includes(user.role);

  useEffect(() => {
    if (wrongRole) SplashScreen.hideAsync().catch(() => {});
  }, [wrongRole]);

  if (!wrongRole) return <LegacyApp />;

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {audience === 'student' ? 'Selaura Student' : 'Selaura Staff'}
      </Text>
      <Text>
        {audience === 'student' ? 'Sign in with a student account.' : 'Sign in with a staff account.'}
      </Text>
      <Button title="Sign out" onPress={logout} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  title: { fontSize: 24, fontWeight: '600' },
});
