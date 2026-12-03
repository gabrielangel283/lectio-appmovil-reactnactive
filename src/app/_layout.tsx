import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';

import { ApiProvider } from '@/api';
import { AuthProvider, useAuth } from '@/auth/provider';
import '@/global.css';
import { useColorScheme } from '@/hooks/use-color-scheme';
import SessionLoadingScreen from '@/screens/session-loading-screen';

function AppStack() {
  const { isAuthenticated, isLoading } = useAuth();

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
  const colorScheme = useColorScheme();

  return (
    <ApiProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AuthProvider>
          <AppStack />
        </AuthProvider>
      </ThemeProvider>
    </ApiProvider>
  );
}
