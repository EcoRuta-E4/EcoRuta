import { z } from 'zod';

export const loginSchema = z
  .object({
    correo: z
      .string()
      .trim()
      .email('El formato del correo electrónico no es válido.')
      .optional(),
    email: z
      .string()
      .trim()
      .email('El formato del correo electrónico no es válido.')
      .optional(),
    contrasena: z
      .string()
      .min(1, 'La contraseña es requerida.')
      .optional(),
    password: z
      .string()
      .min(1, 'La contraseña es requerida.')
      .optional(),
  })
  .refine((data) => data.correo || data.email, {
    message: 'Debes proporcionar un correo electrónico (campo "correo" o "email").',
    path: ['correo'],
  })
  .refine((data) => data.contrasena || data.password, {
    message: 'Debes proporcionar una contraseña (campo "contrasena" o "password").',
    path: ['contrasena'],
  });

// ---------------------------------------------------------------------------
// Cuentas de ciudadano (panel ciudadano)
// ---------------------------------------------------------------------------

const MENSAJE_CONTRASENA =
  'La contraseña debe tener mínimo 8 caracteres, con al menos una letra y un número.';

// bcrypt solo usa los primeros 72 bytes: se limita a 72 caracteres para que no haya sorpresas.
export const contrasenaSeguraSchema = z
  .string({ error: 'La contraseña es obligatoria.' })
  .min(8, MENSAJE_CONTRASENA)
  .max(72, 'La contraseña no puede tener más de 72 caracteres.')
  .refine((v) => /[A-Za-zÁÉÍÓÚáéíóúÑñÜü]/.test(v) && /\d/.test(v), MENSAJE_CONTRASENA);

const nombreSchema = z
  .string({ error: 'El nombre es obligatorio.' })
  .trim()
  .transform((v) => v.replace(/\s+/g, ' '))
  .pipe(
    z
      .string()
      .min(3, 'El nombre debe tener entre 3 y 100 caracteres.')
      .max(100, 'El nombre debe tener entre 3 y 100 caracteres.')
  );

// Barrio opcional: acepta número, texto numérico, null o vacío (sin barrio)
const barrioIdOpcional = z.preprocess(
  (v) => {
    if (v === '' || v === null) return null;
    if (typeof v === 'string' && /^\d+$/.test(v.trim())) return Number(v.trim());
    return v;
  },
  z
    .number({ error: 'El barrio no es válido.' })
    .int('El barrio no es válido.')
    .positive('El barrio no es válido.')
    .nullable()
    .optional()
);

/**
 * POST /api/auth/registro. Cualquier campo que no esté aquí (por ejemplo, "rol") se descarta:
 * el rol lo pone siempre el servidor.
 */
export const registroSchema = z.object({
  nombre: nombreSchema,
  correo: z
    .string({ error: 'El correo es obligatorio.' })
    .trim()
    .toLowerCase()
    .max(150, 'El correo no puede tener más de 150 caracteres.')
    .email('El formato del correo electrónico no es válido.'),
  contrasena: contrasenaSeguraSchema,
  barrioId: barrioIdOpcional,
  aceptaDatos: z.literal(true, {
    error: 'Debes aceptar los términos y la política de tratamiento de datos (Ley 1581 de 2012).',
  }),
});

/** PUT /api/auth/perfil: el correo no se puede cambiar. */
export const actualizarPerfilSchema = z
  .object({
    nombre: nombreSchema.optional(),
    barrioId: barrioIdOpcional,
  })
  .refine((d) => d.nombre !== undefined || d.barrioId !== undefined, {
    message: 'Envía al menos un dato para actualizar (nombre o barrio).',
  });

/** PUT /api/auth/contrasena */
export const cambiarContrasenaSchema = z
  .object({
    actual: z.string({ error: 'Escribe tu contraseña actual.' }).min(1, 'Escribe tu contraseña actual.'),
    nueva: contrasenaSeguraSchema,
  })
  .refine((d) => d.actual !== d.nueva, {
    message: 'La nueva contraseña debe ser diferente de la actual.',
    path: ['nueva'],
  });

// ---------- Correo: confirmación y recuperación de contraseña ----------

const tokenEnlace = z
  .string({ error: 'El enlace no es válido.' })
  .trim()
  .regex(/^[A-Za-z0-9_-]{30,100}$/, 'El enlace no es válido o está incompleto.');

/** POST /api/auth/verificar-correo */
export const verificarCorreoSchema = z.object({ token: tokenEnlace });

/** POST /api/auth/olvide-contrasena */
export const olvideContrasenaSchema = z.object({
  correo: z
    .string({ error: 'Escribe tu correo.' })
    .trim()
    .toLowerCase()
    .max(150, 'El correo no puede tener más de 150 caracteres.')
    .email('El formato del correo electrónico no es válido.'),
});

/** POST /api/auth/restablecer-contrasena */
export const restablecerContrasenaSchema = z.object({
  token: tokenEnlace,
  nueva: contrasenaSeguraSchema,
});
