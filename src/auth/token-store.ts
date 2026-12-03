import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'access_token';
const listeners = new Set<(token: string | null) => void>();
let webToken: string | null = null;

export function subscribeToSession(listener: (token: string | null) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function notifySession(token: string | null) {
  listeners.forEach((listener) => listener(token));
}

export async function getAccessToken(): Promise<string | null> {
  return Platform.OS === 'web' ? webToken : SecureStore.getItemAsync(TOKEN_KEY);
}

export async function saveAccessToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    webToken = token;
  } else {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  }
  notifySession(token);
}

export async function removeAccessToken(): Promise<void> {
  webToken = null;
  // Bloquear las pantallas privadas aunque falle el borrado del almacenamiento.
  notifySession(null);
  if (Platform.OS !== 'web') {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  }
}
