import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

function subscribeToColorScheme(onChange: () => void) {
  const subscription = Appearance.addChangeListener(onChange);
  return () => subscription.remove();
}

function getServerColorScheme() {
  return 'light' as const;
}

export function useColorScheme() {
  return useSyncExternalStore(subscribeToColorScheme, Appearance.getColorScheme, getServerColorScheme);
}
