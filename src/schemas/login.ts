import { z } from 'zod';

function fitsPasswordByteLimit(password: string): boolean {
  let bytes = 0;
  for (const character of password) {
    const point = character.codePointAt(0) ?? 0;
    bytes += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
    if (bytes > 72) return false;
  }
  return true;
}

export const loginSchema = z.object({
  email: z.string({ error: 'Ingresa tu correo electrónico.' })
    .trim()
    .min(1, { error: 'Ingresa tu correo electrónico.' })
    .pipe(z.email({ error: 'Ingresa un correo electrónico válido.' })),
  password: z.string({ error: 'Ingresa tu contraseña.' })
    .min(1, { error: 'Ingresa tu contraseña.' })
    // El backend usa bcrypt y limita la contraseña a 72 bytes UTF-8.
    .refine(fitsPasswordByteLimit, { error: 'La contraseña supera el tamaño permitido.' }),
});

export type LoginCredentials = z.infer<typeof loginSchema>;
