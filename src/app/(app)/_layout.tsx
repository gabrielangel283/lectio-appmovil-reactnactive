import { Stack } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function AuthenticatedLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="explore" />
      <Stack.Screen name="biblioteca/[userBookId]" />
      <Stack.Screen name="biblioteca/[userBookId]/notas/agregar" />
      <Stack.Screen name="biblioteca/agregar" />
    </Stack>
  );
}
