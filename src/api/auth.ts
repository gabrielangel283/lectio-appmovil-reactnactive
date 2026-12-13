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

export type GitHubCredentials = {
  code: string;
  redirect_uri: string;
  code_verifier: string;
};

async function requestSession(path: string, credentials: LoginCredentials | { id_token: string } | GitHubCredentials) {
  const { data } = await apiClient.post<LoginResponse>(path, credentials);
  if (typeof data?.access_token !== 'string' || !data.access_token.trim() || !data.user) {
    throw new ApiError('El servidor no devolvió un token válido.', 'UNAUTHORIZED', 401);
  }

  return data;
}

export function authenticate(credentials: LoginCredentials): Promise<LoginResponse> {
  return requestSession('/auth/login', credentials);
}

export function authenticateGoogle(idToken: string): Promise<LoginResponse> {
  return requestSession('/auth/google', { id_token: idToken });
}

export function authenticateGitHub(credentials: GitHubCredentials): Promise<LoginResponse> {
  return requestSession('/auth/github', credentials);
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

export async function saveReadingGoal(dailyPageGoal: number, token: string): Promise<number> {
  const { data } = await apiClient.put<{ daily_page_goal: number }>(
    '/users/me/reading-goal', { daily_page_goal: dailyPageGoal },
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data.daily_page_goal;
}

export type PasswordStatus = { has_password: boolean; can_add_password: boolean };

export async function getPasswordStatus(token: string, signal?: AbortSignal): Promise<PasswordStatus> {
  const { data } = await apiClient.get<PasswordStatus>('/auth/password', {
    headers: { Authorization: `Bearer ${token}` }, signal,
  });
  return data;
}

export async function addGooglePassword(
  password: string, idToken: string, token: string, signal: AbortSignal,
): Promise<PasswordStatus> {
  const { data } = await apiClient.post<PasswordStatus>('/auth/password', { password, id_token: idToken }, {
    headers: { Authorization: `Bearer ${token}` }, signal,
  });
  return data;
}
