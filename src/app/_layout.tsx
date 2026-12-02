import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';

import '@/global.css';
import { ApiProvider } from '@/api';
import { useColorScheme } from '@/hooks/use-color-scheme';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ApiProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack screenOptions={{ headerShown: false }} />
      </ThemeProvider>
    </ApiProvider>
  );
}
