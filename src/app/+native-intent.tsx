import { isGitHubRedirect } from '@/auth/github-redirect';

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  // AuthSession recibe el enlace original. El enrutador solo necesita la ruta de inicio de sesión.
  return isGitHubRedirect(path) ? '/login' : path;
}
