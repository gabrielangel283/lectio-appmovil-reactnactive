import { create, isAxiosError, isCancel } from 'axios';

import { getAccessToken, removeAccessToken } from '../auth/token-store';

import { ApiError, normalizeApiError } from './errors';
import { queryClient } from './query-client';

const SESSION_EXPIRED_MESSAGE = 'Tu sesión venció. Inicia sesión nuevamente.';
const pendingExpirations = new Map<string, Promise<void>>();
let rejectedToken: string | null = null;

export const apiClient = create({
  baseURL: process.env.EXPO_PUBLIC_API_URL?.trim(),
  timeout: 15_000, // 15 segundos
  headers: { Accept: 'application/json' },
});

apiClient.interceptors.request.use(async (config) => {
  if (!config.baseURL) {
    throw new ApiError(
      'Configura EXPO_PUBLIC_API_URL en .env.local incluyendo /api.',
      'CONFIGURATION_ERROR',
    );
  }

  // Las rutas públicas de autenticación no deben usar una sesión anterior.
  if (isPublicAuthRequest(config.url)) {
    config.headers.delete('Authorization');
    return config;
  }

  const token = await getAccessToken();
  if (token && token === rejectedToken) {
    throw new ApiError(SESSION_EXPIRED_MESSAGE, 'SESSION_EXPIRED', 401);
  }
  if (token && !config.headers.has('Authorization')) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }

  return config;
});

function isPublicAuthRequest(url?: string): boolean {
  return /(?:^|\/)auth\/(?:login|register|google|github)\/?$/.test(url?.split(/[?#]/)[0] ?? '');
}

async function expireSession(token: string): Promise<void> {
  const pending = pendingExpirations.get(token);
  if (pending) {
    return pending;
  }

  const expiration = (async () => {
    // Un 401 tardío de una sesión anterior no debe cerrar una sesión nueva.
    if (await getAccessToken() !== token) {
      return;
    }
    rejectedToken = token;
    try {
      await removeAccessToken();
    } finally {
      // clear también cancela las consultas activas y elimina la caché de mutaciones.
      queryClient.clear();
    }
  })();

  pendingExpirations.set(token, expiration);
  try {
    await expiration;
  } finally {
    pendingExpirations.delete(token);
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    // Conservar la cancelación permite que Axios y TanStack Query la reconozcan.
    if (isCancel(error)) {
      throw error;
    }

    const normalized = normalizeApiError(error);
    if (isAxiosError(error) && normalized.status === 401 &&
      !isPublicAuthRequest(error.config?.url)) {
      const authorization = error.config?.headers.get('Authorization');
      const token = typeof authorization === 'string' ? /^Bearer\s+(.+)$/i.exec(authorization)?.[1] : undefined;
      if (token) {
        try {
          await expireSession(token);
        } catch {
          throw new ApiError(
            'Tu sesión venció, pero no se pudo completar el cierre de sesión. Vuelve a iniciar sesión.',
            'SESSION_EXPIRED',
            401,
          );
        }
        throw new ApiError(SESSION_EXPIRED_MESSAGE, 'SESSION_EXPIRED', 401, normalized.details);
      }
    }

    throw normalized;
  },
);
