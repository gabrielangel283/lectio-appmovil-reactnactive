import { z } from 'zod';

import { loginSchema } from './login';

export const addPasswordSchema = z.object({
  password: loginSchema.shape.password.refine((value) => Array.from(value).length >= 8, {
    error: 'Usa al menos 8 caracteres.',
  }),
  confirmation: z.string(),
}).refine((values) => values.password === values.confirmation, {
  path: ['confirmation'], error: 'Las contraseñas no coinciden.',
});
