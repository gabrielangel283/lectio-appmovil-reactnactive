export const GITHUB_REDIRECT_URI = 'lectio://auth/github';

export function isGitHubRedirect(url: string): boolean {
  return url.split(/[?#]/, 1)[0] === GITHUB_REDIRECT_URI;
}
