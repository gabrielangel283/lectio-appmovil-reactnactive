import { Stack } from 'expo-router';

import { useAuth } from '@/auth/provider';
import { ReadingTimerProvider } from '@/components/reading-timer-provider';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function AuthenticatedLayout() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <ReadingTimerProvider key={user.id} userId={user.id}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="explore" />
        <Stack.Screen name="biblioteca/[userBookId]" />
        <Stack.Screen name="biblioteca/[userBookId]/notas/agregar" />
        <Stack.Screen name="biblioteca/agregar" />
        <Stack.Screen name="exportar-apuntes" />
      </Stack>
    </ReadingTimerProvider>
  );
}
