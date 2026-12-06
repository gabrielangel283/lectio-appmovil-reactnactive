import type { AuthDiscoveryDocument, AuthSessionResult } from 'expo-auth-session';
import { createHash, randomFillSync } from 'node:crypto';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { redirectSystemPath } from '@/app/+native-intent';
import { GITHUB_REDIRECT_URI } from '@/auth/github-redirect';
import { getGitHubCredentials, getGoogleIdToken } from '@/auth/social-auth.native';

const device = vi.hoisted(() => ({
  expoGo: vi.fn(() => false),
  platform: { OS: 'android' },
  googleConfigure: vi.fn(),
  googleHasPlayServices: vi.fn(),
  googleSignIn: vi.fn(),
  openAuthSession: vi.fn<(url: string, redirectUri: string) => Promise<
    { type: 'cancel' | 'dismiss' } | { type: 'success'; url: string }
  >>(),
}));

vi.mock('expo', () => ({ isRunningInExpoGo: device.expoGo }));
vi.mock('expo-constants', () => ({ default: {}, ExecutionEnvironment: {} }));
vi.mock('expo-linking', () => ({}));
vi.mock('expo-modules-core', () => ({
  Platform: device.platform,
  CodedError: class extends Error {
    constructor(readonly code: string, message: string) {
      super(message);
    }
  },
}));
vi.mock('react-native', () => ({ Platform: device.platform }));
vi.mock('expo-auth-session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('expo-auth-session')>();
  return {
    ...actual,
    AuthRequest: class extends actual.AuthRequest {
      override async promptAsync(discovery: AuthDiscoveryDocument): Promise<AuthSessionResult> {
        const result = await device.openAuthSession(await this.makeAuthUrlAsync(discovery), this.redirectUri);
        return result.type === 'success' ? this.parseReturnUrl(result.url) : result;
      }
    },
  };
});
vi.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: device.googleConfigure, hasPlayServices: device.googleHasPlayServices, signIn: device.googleSignIn,
  },
  isErrorWithCode: () => false,
  statusCodes: { PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE' },
}));

beforeEach(() => {
  vi.resetAllMocks();
  // La simulación nativa de Expo devuelve un hash vacío. El SDK debe recibir un hash real para PKCE.
  const { expo } = globalThis as typeof globalThis & { expo: { modules: { ExpoCrypto: {
    getRandomValues: (array: Uint8Array) => void;
    digestStringAsync: (algorithm: string, value: string) => Promise<string>;
  } } } };
  vi.spyOn(expo.modules.ExpoCrypto, 'getRandomValues').mockImplementation((array) => { randomFillSync(array); });
  vi.spyOn(expo.modules.ExpoCrypto, 'digestStringAsync')
    .mockImplementation(async (algorithm, value) => createHash(algorithm).update(value).digest('base64'));
  device.platform.OS = 'android';
  vi.stubEnv('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID', 'google-web-id');
  vi.stubEnv('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID', 'google-ios-id');
  vi.stubEnv('EXPO_PUBLIC_GITHUB_CLIENT_ID', 'github-client-id');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

test('Google obtiene el token de identidad usando los IDs configurados', async () => {
  device.platform.OS = 'ios';
  device.googleSignIn.mockResolvedValue({ type: 'success', data: { idToken: 'id-token' } });
  await expect(getGoogleIdToken()).resolves.toBe('id-token');
  expect(device.googleConfigure).toHaveBeenCalledWith({ webClientId: 'google-web-id', iosClientId: 'google-ios-id' });
});

test('Google distingue la cancelación de una respuesta sin token', async () => {
  device.googleSignIn.mockResolvedValueOnce({ type: 'cancelled' })
    .mockResolvedValueOnce({ type: 'success', data: { idToken: null } });
  await expect(getGoogleIdToken()).resolves.toBeNull();
  await expect(getGoogleIdToken()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
});

test('GitHub devuelve el código y el verificador que corresponde al reto S256', async () => {
  let challenge = '';
  device.openAuthSession.mockImplementation(async (url, redirectUri) => {
    const authorization = new URL(url);
    expect(authorization.origin + authorization.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(authorization.searchParams.get('client_id')).toBe('github-client-id');
    expect(authorization.searchParams.get('scope')).toBe('user:email');
    expect(authorization.searchParams.get('code_challenge_method')).toBe('S256');
    expect(authorization.searchParams.has('client_secret')).toBe(false);
    expect(redirectUri).toBe(GITHUB_REDIRECT_URI);
    const state = authorization.searchParams.get('state');
    expect(state).toBeTruthy();
    challenge = authorization.searchParams.get('code_challenge') ?? '';
    return { type: 'success', url: `${redirectUri}?code=oauth-code&state=${state}` };
  });

  const credentials = await getGitHubCredentials();
  expect(credentials).toMatchObject({ code: 'oauth-code', redirect_uri: GITHUB_REDIRECT_URI });
  expect(createHash('sha256').update(credentials!.code_verifier).digest('base64url')).toBe(challenge);
});

test('GitHub cancela sin entregar credenciales e impide usar un state incorrecto', async () => {
  device.openAuthSession.mockResolvedValueOnce({ type: 'cancel' }).mockResolvedValueOnce({
    type: 'success', url: `${GITHUB_REDIRECT_URI}?code=oauth-code&state=incorrecto`,
  });
  await expect(getGitHubCredentials()).resolves.toBeNull();
  await expect(getGitHubCredentials()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
});

test('Expo Go muestra el requisito de compilación antes de invocar a los proveedores', async () => {
  device.expoGo.mockReturnValue(true);
  await expect(getGoogleIdToken()).rejects.toMatchObject({ code: 'CONFIGURATION_ERROR' });
  await expect(getGitHubCredentials()).rejects.toMatchObject({ code: 'CONFIGURATION_ERROR' });
  expect(device.googleSignIn).not.toHaveBeenCalled();
  expect(device.openAuthSession).not.toHaveBeenCalled();
});

test('el callback dirige al formulario sin copiar el código al enrutador', () => {
  expect(redirectSystemPath({ initial: false, path: `${GITHUB_REDIRECT_URI}?code=oauth-code&state=xyz` })).toBe('/login');
  expect(redirectSystemPath({ initial: false, path: 'lectio://biblioteca?id=2' })).toBe('lectio://biblioteca?id=2');
});
