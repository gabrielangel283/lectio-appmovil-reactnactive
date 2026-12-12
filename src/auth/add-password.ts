import { addGooglePassword, type PasswordStatus } from '@/api/auth';
import { ApiError } from '@/api/errors';

import { getGoogleIdToken } from './social-auth';
import { getAccessToken } from './token-store';

export async function confirmGooglePassword(
  password: string, token: string, signal: AbortSignal,
): Promise<PasswordStatus | null> {
  async function requireSameSession() {
    if (signal.aborted || await getAccessToken() !== token) {
      throw new ApiError('La sesión cambió. Vuelve a abrir tu perfil.', 'SESSION_EXPIRED');
    }
  }

  await requireSameSession();
  const idToken = await getGoogleIdToken();
  if (!idToken) return null;
  await requireSameSession();
  const status = await addGooglePassword(password, idToken, token, signal);
  await requireSameSession();
  return status;
}
