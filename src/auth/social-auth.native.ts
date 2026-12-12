import { isRunningInExpoGo } from 'expo';
import type { AuthSessionResult } from 'expo-auth-session';
import { Platform } from 'react-native';

import type { GitHubCredentials } from '@/api/auth';
import { ApiError } from '@/api/errors';

import { GITHUB_REDIRECT_URI, isGitHubRedirect } from './github-redirect';

export function canUseGoogleSignIn(): boolean {
  return !isRunningInExpoGo();
}

function requireNativeBuild() {
  if (isRunningInExpoGo()) {
    throw new ApiError('Usa una compilación de Lectiio para iniciar sesión con Google o GitHub.', 'CONFIGURATION_ERROR');
  }
}

export async function getGoogleIdToken(): Promise<string | null> {
  requireNativeBuild();
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  if (!webClientId || (Platform.OS === 'ios' && !iosClientId)) {
    throw new ApiError('El inicio de sesión con Google no está configurado.', 'CONFIGURATION_ERROR');
  }

  const { GoogleSignin, isErrorWithCode, statusCodes } = await import('@react-native-google-signin/google-signin')
    .catch(() => {
      throw new ApiError('Vuelve a compilar Lectiio para usar Google.', 'CONFIGURATION_ERROR');
    });
  try {
    GoogleSignin.configure({ webClientId, iosClientId });
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const result = await GoogleSignin.signIn();
    if (result.type === 'cancelled') return null;
    if (result.data.idToken) return result.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      throw new ApiError('Google Play Services no está disponible o necesita actualizarse.', 'CONFIGURATION_ERROR');
    }
    throw new ApiError('No se pudo iniciar sesión con Google. Inténtalo de nuevo.', 'UNKNOWN_ERROR');
  }

  throw new ApiError('Google no devolvió un token de identidad.', 'UNAUTHORIZED');
}

export async function getGitHubCredentials(): Promise<GitHubCredentials | null> {
  requireNativeBuild();
  const clientId = process.env.EXPO_PUBLIC_GITHUB_CLIENT_ID?.trim();
  if (!clientId) {
    throw new ApiError('El inicio de sesión con GitHub no está configurado.', 'CONFIGURATION_ERROR');
  }

  const { AuthRequest, CodeChallengeMethod, ResponseType } = await import('expo-auth-session')
    .catch(() => {
      throw new ApiError('Vuelve a compilar Lectiio para usar GitHub.', 'CONFIGURATION_ERROR');
    });
  const request = new AuthRequest({
    clientId,
    redirectUri: GITHUB_REDIRECT_URI,
    scopes: ['user:email'],
    responseType: ResponseType.Code,
    usePKCE: true,
    codeChallengeMethod: CodeChallengeMethod.S256,
  });
  let result: AuthSessionResult;
  try {
    result = await request.promptAsync({ authorizationEndpoint: 'https://github.com/login/oauth/authorize' });
  } catch {
    throw new ApiError('No se pudo abrir el acceso con GitHub. Inténtalo de nuevo.', 'UNKNOWN_ERROR');
  }
  if (result.type === 'cancel' || result.type === 'dismiss' ||
      (result.type === 'error' && result.error?.code === 'access_denied')) {
    return null;
  }
  if (result.type !== 'success' || !isGitHubRedirect(result.url) ||
      !result.params.code || !request.codeVerifier) {
    throw new ApiError('No se pudo verificar la respuesta de GitHub. Inténtalo de nuevo.', 'UNAUTHORIZED');
  }

  return { code: result.params.code, redirect_uri: request.redirectUri, code_verifier: request.codeVerifier };
}
