import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { clearReadingNotification } from '../../modules/lectio-reading-notification';
import { ApiProvider } from '@/api';
import { AuthProvider, useAuth } from '@/auth/provider';
import { Colors } from '@/constants/theme';
import '@/global.css';
import { useColorScheme } from '@/hooks/use-color-scheme';
import SessionLoadingScreen from '@/screens/session-loading-screen';

function AppStack() {
  const { isAuthenticated, isLoading } = useAuth();
  useEffect(() => {
    if (!isLoading && !isAuthenticated) clearReadingNotification();
  }, [isAuthenticated, isLoading]);


  if (isLoading) return <SessionLoadingScreen />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Protected guard={isAuthenticated}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const isDark = useColorScheme() === 'dark';
  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  const colors = Colors[isDark ? 'dark' : 'light'];
  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: colors.accent,
      background: colors.background,
      card: colors.backgroundElement,
      text: colors.text,
      border: colors.border,
      notification: colors.error,
    },
  };

  return (
    <ApiProvider>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AuthProvider>
          <AppStack />
        </AuthProvider>
      </ThemeProvider>
    </ApiProvider>
  );
}
