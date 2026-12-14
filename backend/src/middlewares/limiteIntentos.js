import { rateLimit } from 'express-rate-limit';

const QUINCE_MINUTOS = 15 * 60 * 1000;

/**
 * Crea un limitador de intentos por IP (por ejemplo, para /login y /registro).
 * Con `omitirEnPruebas` (por defecto) no actúa al correr Vitest, para que las pruebas que
 * inician sesión muchas veces no se bloqueen; la prueba del limitador lo crea con `omitirEnPruebas: false`.
 */
export const crearLimitador = ({
  max = Number(process.env.LIMITE_INTENTOS) || 10,
  ventanaMs = QUINCE_MINUTOS,
  omitirEnPruebas = true,
  omitirExitosos = false,
} = {}) =>
  rateLimit({
    windowMs: ventanaMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => omitirEnPruebas && Boolean(process.env.VITEST),
    // En el login solo cuentan los intentos fallidos: en Buenaventura muchas personas salen a internet
    // con la misma IP (datos móviles, wifi de la universidad) y los ingresos correctos no deben bloquearlas.
    skipSuccessfulRequests: omitirExitosos,
    handler: (req, res) =>
      res.status(429).json({
        error: 'Demasiados intentos',
        mensaje: `Hiciste demasiados intentos. Espera ${Math.round(ventanaMs / 60000)} minutos e inténtalo de nuevo.`,
      }),
  });

// 10 intentos cada 15 minutos por IP (configurable con LIMITE_INTENTOS).
// Cada ruta tiene su propio contador: confirmar el correo no gasta los intentos de iniciar sesión.
export const limiteLogin = crearLimitador({ omitirExitosos: true });
export const limiteRegistro = crearLimitador();
export const limiteVerificarCorreo = crearLimitador({ omitirExitosos: true });
export const limiteRestablecer = crearLimitador({ omitirExitosos: true });
// Correos que se envían a pedido (olvidé mi contraseña, reenviar confirmación): 5 por hora por IP
export const limiteCorreos = crearLimitador({ max: 5, ventanaMs: 60 * 60 * 1000 });
