import type { LoginCredentials } from '../schemas/login';

import { apiClient } from './client';
import { ApiError } from './errors';

export type { LoginCredentials } from '../schemas/login';

export type User = {
  id: number;
  email: string;
  name: string;
  daily_page_goal: number;
}

export type LoginResponse = {
  access_token: string;
  user: User;
};

export async function authenticate(credentials: LoginCredentials): Promise<LoginResponse> {
  const { data } = await apiClient.post<LoginResponse>('/auth/login', credentials);

  if (typeof data?.access_token !== 'string' || !data.access_token.trim() || !data.user) {
    throw new ApiError('El servidor no devolvió un token válido.', 'UNAUTHORIZED', 401);
  }

  return data;
}

export async function validateSession(token: string, signal: AbortSignal): Promise<User> {
  const { data } = await apiClient.get<User>('/auth/me', {
    headers: { Authorization: `Bearer ${token}` }, signal,
  });
  return data;
}

export async function logout(token: string): Promise<void> {
  await apiClient.post('/auth/logout', undefined, {
    headers: { Authorization: `Bearer ${token}` },
  });
}
