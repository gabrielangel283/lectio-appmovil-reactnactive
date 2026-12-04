import { expect, test } from 'vitest';

import { loginSchema } from '@/schemas/login';

test('acepta credenciales y recorta únicamente los espacios del correo', () => {
  const result = loginSchema.parse({ email: '  reader@example.com  ', password: '  contraseña  ' });
  expect(result).toStrictEqual({ email: 'reader@example.com', password: '  contraseña  ' });
});

test('informa ambos campos obligatorios', () => {
  const result = loginSchema.safeParse({ email: '   ', password: '' });
  expect(result.success).toBe(false);
  expect(result.error?.issues.map((issue) => [issue.path[0], issue.message])).toStrictEqual([
    ['email', 'Ingresa tu correo electrónico.'],
    ['password', 'Ingresa tu contraseña.'],
  ]);
});

test('rechaza correos mal formados', () => {
  for (const email of ['reader', 'reader@', '@example.com', 'reader@example', 'reader name@example.com']) {
    const result = loginSchema.safeParse({ email, password: 'password' });
    expect(result.success, email).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe('email');
  }
});

test('no impone la longitud mínima de registro a usuarios existentes', () => {
  expect(loginSchema.safeParse({ email: 'reader@example.com', password: 'a' }).success).toBe(true);
});

test('respeta el máximo de 72 bytes tanto en ASCII como en Unicode', () => {
  for (const [character, allowedCount] of [['a', 72], ['é', 36], ['€', 24], ['😀', 18]] as const) {
    expect(loginSchema.safeParse({
      email: 'reader@example.com', password: character.repeat(allowedCount),
    }).success).toBe(true);
    const result = loginSchema.safeParse({
      email: 'reader@example.com', password: character.repeat(allowedCount + 1),
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe('password');
  }
});

test('rechaza campos ausentes o de tipos incorrectos sin lanzar excepciones', () => {
  for (const input of [null, {}, { email: null, password: 123 }, { email: 'reader@example.com' }]) {
    expect(loginSchema.safeParse(input).success).toBe(false);
  }
});
