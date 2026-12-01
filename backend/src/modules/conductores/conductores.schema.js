import { z } from 'zod';

// Valores permitidos por la tabla conductores (migración 1795219200003_crear-conductores.sql).
export const CATEGORIAS_LICENCIA = ['A1', 'A2', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3'];
export const ESTADOS_CONDUCTOR = ['activo', 'inactivo'];

/**
 * Deja la cédula en un único formato: solo dígitos. Así "1.111.111.101", "1111 111 101"
 * y "1111111101" son el mismo documento y la regla de documento único no se puede evitar (RF-11).
 */
export const normalizarDocumento = (valor) =>
  typeof valor === 'string' ? valor.replace(/[\s.,-]/g, '') : valor;

/**
 * Deja el número de licencia en un único formato: mayúsculas, solo letras y números.
 * Así "lic-0099", "LIC 0099" y "LIC0099" son la misma licencia (RF-11).
 */
export const normalizarLicencia = (valor) =>
  typeof valor === 'string' ? valor.toUpperCase().replace(/[^A-Z0-9]/g, '') : valor;

// Convierte cadenas vacías (o solo espacios) en undefined para ignorar filtros vacíos (?estado=).
const filtroOpcional = (schema) =>
  z.preprocess(
    (valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor),
    schema.optional()
  );

const textoObligatorio = (max, nombreCampo, articulo = 'Los') =>
  z
    .string({
      error: (issue) =>
        issue.input === undefined ? `${articulo} ${nombreCampo} son obligatorios.` : `${articulo} ${nombreCampo} deben ser texto.`,
    })
    .trim()
    .min(1, `${articulo} ${nombreCampo} son obligatorios.`)
    .max(max, `${articulo} ${nombreCampo} no pueden superar ${max} caracteres.`);

const documentoSchema = z.preprocess(
  normalizarDocumento,
  z
    .string({
      error: (issue) => (issue.input === undefined ? 'El documento es obligatorio.' : 'El documento debe ser texto.'),
    })
    .regex(
      /^\d{5,20}$/,
      'El documento debe tener solo números, entre 5 y 20 dígitos (los puntos y espacios se quitan solos).'
    )
);

const licenciaSchema = z.preprocess(
  normalizarLicencia,
  z
    .string({
      error: (issue) =>
        issue.input === undefined ? 'El número de licencia es obligatorio.' : 'El número de licencia debe ser texto.',
    })
    .min(4, 'El número de licencia debe tener al menos 4 letras o números.')
    .max(30, 'El número de licencia no puede superar 30 caracteres.')
);

const categoriaSchema = z.preprocess(
  (valor) => (typeof valor === 'string' ? valor.trim().toUpperCase() : valor),
  z.enum(CATEGORIAS_LICENCIA, {
    error: 'La categoría de licencia debe ser A1, A2, B1, B2, B3, C1, C2 o C3.',
  })
);

// Fecha real del calendario en formato AAAA-MM-DD (rechaza, por ejemplo, 2027-02-30).
const esFechaReal = (texto) => {
  const [a, m, d] = texto.split('-').map(Number);
  const fecha = new Date(Date.UTC(a, m - 1, d));
  return fecha.getUTCFullYear() === a && fecha.getUTCMonth() === m - 1 && fecha.getUTCDate() === d;
};

const vencimientoSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined
        ? 'La fecha de vencimiento de la licencia es obligatoria.'
        : 'La fecha de vencimiento debe ser texto con formato AAAA-MM-DD.',
  })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha de vencimiento debe tener el formato AAAA-MM-DD.')
  .refine(esFechaReal, 'La fecha de vencimiento no es una fecha válida.')
  .refine((texto) => texto >= '2000-01-01' && texto <= '2100-12-31', 'La fecha de vencimiento debe estar entre 2000 y 2100.');

// Teléfono opcional: se quitan espacios, guiones y paréntesis; queda + opcional y de 7 a 15 dígitos.
const telefonoSchema = z.preprocess(
  (valor) => {
    if (valor === undefined) return undefined;
    if (valor === null) return null;
    if (typeof valor === 'string') {
      const limpio = valor.replace(/[\s()-]/g, '');
      return limpio === '' ? null : limpio;
    }
    return valor;
  },
  z
    .string({ error: 'El teléfono debe ser texto.' })
    .regex(/^\+?\d{7,15}$/, 'El teléfono debe tener entre 7 y 15 dígitos (puede empezar con +).')
    .nullable()
    .optional()
);

const estadoSchema = z.enum(ESTADOS_CONDUCTOR, { error: 'El estado debe ser activo o inactivo.' });

/**
 * Parámetro :id de ruta.
 */
export const idConductorParamSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, 'El identificador del conductor debe ser un número entero positivo.')
    .transform(Number),
});

/**
 * Filtros de GET /api/admin/conductores. Sin ?estado se devuelven activos e inactivos.
 */
export const listarConductoresQuerySchema = z.object({
  estado: filtroOpcional(
    z.preprocess(
      (valor) => (typeof valor === 'string' ? valor.trim().toLowerCase() : valor),
      z.enum([...ESTADOS_CONDUCTOR, 'todos'], { error: 'El filtro estado debe ser activo, inactivo o todos.' })
    )
  ),
  categoria: filtroOpcional(categoriaSchema),
  buscar: filtroOpcional(
    z
      .string({ error: 'El término de búsqueda debe ser texto.' })
      .trim()
      .max(60, 'El término de búsqueda no puede superar 60 caracteres.')
  ),
});

/**
 * Cuerpo para registrar (POST /api/admin/conductores) — RF-10, RF-11, RF-12.
 */
export const crearConductorSchema = z.object({
  nombres: textoObligatorio(100, 'nombres'),
  apellidos: textoObligatorio(100, 'apellidos'),
  documento: documentoSchema,
  telefono: telefonoSchema,
  numero_licencia: licenciaSchema,
  categoria_licencia: categoriaSchema,
  vencimiento_licencia: vencimientoSchema,
  estado: estadoSchema.default('activo'),
});

/**
 * Cuerpo para editar (PUT / PATCH /api/admin/conductores/:id): todos opcionales, al menos uno.
 */
export const actualizarConductorSchema = z
  .object({
    nombres: textoObligatorio(100, 'nombres').optional(),
    apellidos: textoObligatorio(100, 'apellidos').optional(),
    documento: documentoSchema.optional(),
    telefono: telefonoSchema,
    numero_licencia: licenciaSchema.optional(),
    categoria_licencia: categoriaSchema.optional(),
    vencimiento_licencia: vencimientoSchema.optional(),
    estado: estadoSchema.optional(),
  })
  .refine((datos) => Object.values(datos).some((valor) => valor !== undefined), {
    message: 'Debes enviar al menos un campo para actualizar el conductor.',
  });

/**
 * Cuerpo para activar o desactivar (PATCH /api/admin/conductores/:id/estado) — RF-10.
 */
export const cambiarEstadoConductorSchema = z.object({
  estado: estadoSchema,
});
