import { createHash, timingSafeEqual } from 'node:crypto';

// Se comparan los hash SHA-256 para que las dos entradas midan lo mismo:
// timingSafeEqual exige igual longitud y así no se revela el largo de la clave.
const hash = (texto) => createHash('sha256').update(String(texto)).digest();

/**
 * Protege los endpoints que usan los camiones (simulador o GPS real), que no tienen
 * sesión de administrador. El dispositivo envía la clave compartida en el encabezado
 * X-Dispositivo-Token; la clave real vive en la variable POSICIONES_TOKEN (Render / .env),
 * nunca en GitHub (RNF-03).
 */
export const autenticarDispositivo = (req, res, next) => {
  const esperado = process.env.POSICIONES_TOKEN;

  // Sin clave configurada el endpoint queda cerrado: mejor un 503 claro que un endpoint abierto.
  if (!esperado) {
    return res.status(503).json({
      error: 'Endpoint no configurado',
      mensaje: 'El servidor no tiene definida la variable POSICIONES_TOKEN. Pide al equipo configurarla.',
    });
  }

  const recibido = req.get('X-Dispositivo-Token');
  if (!recibido || !timingSafeEqual(hash(recibido), hash(esperado))) {
    return res.status(401).json({
      error: 'Dispositivo no autorizado',
      mensaje: 'Falta el encabezado X-Dispositivo-Token o la clave no es válida.',
    });
  }

  return next();
};
