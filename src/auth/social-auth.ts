import type { GitHubCredentials } from '@/api/auth';

export function canUseGoogleSignIn(): boolean {
  return false;
}

export async function getGoogleIdToken(): Promise<string | null> {
  return null;
}

export async function getGitHubCredentials(): Promise<GitHubCredentials | null> {
  return null;
}
