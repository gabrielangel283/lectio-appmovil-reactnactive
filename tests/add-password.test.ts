import { beforeEach, expect, test, vi } from 'vitest';

import { addGooglePassword, getPasswordStatus } from '@/api/auth';
import { confirmGooglePassword } from '@/auth/add-password';
import { addPasswordSchema } from '@/schemas/add-password';

const mock = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), google: vi.fn(), token: vi.fn() }));
vi.mock('@/api/client', () => ({ apiClient: { get: mock.get, post: mock.post } }));
vi.mock('@/auth/social-auth', () => ({ getGoogleIdToken: mock.google }));
vi.mock('@/auth/token-store', () => ({ getAccessToken: mock.token }));

beforeEach(() => {
  vi.resetAllMocks();
  mock.token.mockResolvedValue('session-token');
  mock.google.mockResolvedValue('google-proof');
  mock.post.mockResolvedValue({ data: { has_password: true, can_add_password: false } });
});

test('valida confirmación, mínimo de caracteres y límite de bytes UTF-8', () => {
  for (const password of ['short', 'a'.repeat(73), 'é'.repeat(37), '😀'.repeat(4)]) {
    expect(addPasswordSchema.safeParse({ password, confirmation: password }).success).toBe(false);
  }
  for (const password of ['contraseña válida', 'é'.repeat(36), '😀'.repeat(8), ' con espacios ']) {
    expect(addPasswordSchema.parse({ password, confirmation: password }).password).toBe(password);
  }
  expect(addPasswordSchema.safeParse({ password: 'password123', confirmation: 'different' }).success).toBe(false);
});

test('informa por separado la contraseña corta y la falta de coincidencia', () => {
  const different = addPasswordSchema.safeParse({ password: 'corta', confirmation: 'otra' });
  expect(different.error?.issues).toEqual(expect.arrayContaining([
    expect.objectContaining({ path: ['password'], message: 'Usa al menos 8 caracteres.' }),
    expect.objectContaining({ path: ['confirmation'], message: 'Las contraseñas no coinciden.' }),
  ]));

  const matching = addPasswordSchema.safeParse({ password: 'corta', confirmation: 'corta' });
  expect(matching.error?.issues.map((issue) => issue.path)).toEqual([['password']]);
});

test('consulta y guarda con Bearer y devuelve solo el estado de contraseña', async () => {
  const signal = new AbortController().signal;
  mock.get.mockResolvedValue({ data: { has_password: false, can_add_password: true } });
  await expect(getPasswordStatus('session-token', signal)).resolves.toEqual({ has_password: false, can_add_password: true });
  expect(mock.get).toHaveBeenCalledWith('/auth/password', { headers: { Authorization: 'Bearer session-token' }, signal });
  await expect(confirmGooglePassword('password123', 'session-token', signal))
    .resolves.toEqual({ has_password: true, can_add_password: false });
  expect(mock.post).toHaveBeenCalledWith('/auth/password', { password: 'password123', id_token: 'google-proof' }, {
    headers: { Authorization: 'Bearer session-token' }, signal,
  });
});

test('cancelar Google conserva la sesión sin enviar una contraseña', async () => {
  mock.google.mockResolvedValue(null);
  await expect(confirmGooglePassword('password123', 'session-token', new AbortController().signal)).resolves.toBeNull();
  expect(mock.post).not.toHaveBeenCalled();
});

test('no envía la contraseña si la sesión cambia durante Google', async () => {
  mock.token.mockResolvedValueOnce('session-token').mockResolvedValueOnce('another-session');
  await expect(confirmGooglePassword('password123', 'session-token', new AbortController().signal))
    .rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  expect(mock.post).not.toHaveBeenCalled();
});

test('descarta respuestas tardías y respeta la cancelación', async () => {
  mock.token.mockResolvedValueOnce('session-token').mockResolvedValueOnce('session-token').mockResolvedValueOnce(null);
  await expect(confirmGooglePassword('password123', 'session-token', new AbortController().signal))
    .rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  const controller = new AbortController();
  controller.abort();
  mock.post.mockClear();
  await expect(confirmGooglePassword('password123', 'session-token', controller.signal))
    .rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  expect(mock.post).not.toHaveBeenCalled();
});

test('propaga los conflictos y errores de verificación para refrescar el perfil', async () => {
  const failure = new Error('La cuenta ya tiene contraseña');
  mock.post.mockRejectedValue(failure);
  await expect(addGooglePassword('password123', 'proof', 'session-token', new AbortController().signal)).rejects.toBe(failure);
});
