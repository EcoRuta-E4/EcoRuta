import crypto from 'node:crypto';
import { query } from '../config/db.js';

// Duración de cada enlace enviado por correo
export const VIGENCIA_MINUTOS = { verificacion: 24 * 60, restablecer: 60 };

const hashDe = (token) => crypto.createHash('sha256').update(token).digest('hex');

/**
 * Crea un enlace de un solo uso para la cuenta y anula los anteriores del mismo tipo que no se usaron.
 * Devuelve el token en claro (solo viaja en el correo); en la base queda su hash.
 */
export async function crearToken(usuarioId, tipo) {
  const token = crypto.randomBytes(32).toString('base64url');
  await query(
    `WITH anulados AS (
       UPDATE tokens_cuenta SET usado_en = NOW()
        WHERE usuario_id = $1 AND tipo = $2 AND usado_en IS NULL
     )
     INSERT INTO tokens_cuenta (usuario_id, tipo, token_hash, expira_en)
     VALUES ($1, $2, $3, NOW() + make_interval(mins => $4))`,
    [usuarioId, tipo, hashDe(token), VIGENCIA_MINUTOS[tipo]]
  );
  return token;
}

/**
 * Marca el enlace como usado si es válido (tipo correcto, sin usar y sin vencer), en una sola sentencia
 * para que no se pueda usar dos veces. Devuelve el id de la cuenta o null.
 */
export async function consumirToken(token, tipo) {
  const { rows } = await query(
    `UPDATE tokens_cuenta SET usado_en = NOW()
      WHERE token_hash = $1 AND tipo = $2 AND usado_en IS NULL AND expira_en > NOW()
      RETURNING usuario_id`,
    [hashDe(token), tipo]
  );
  return rows[0]?.usuario_id ?? null;
}
