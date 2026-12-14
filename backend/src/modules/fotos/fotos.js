import { z } from 'zod';
import { query } from '../../config/db.js';
import { revisarFoto } from '../denuncias/foto.js';

/**
 * Fotos de perfil: la de cada cuenta (usuario_fotos) y la de cada conductor (conductor_fotos).
 * Migración 1795219200020. Se guardan en PostgreSQL (BYTEA), como las fotos de denuncias,
 * y se revisan con la misma función: tipo real por los primeros bytes (JPG, PNG o WebP) y máximo 500 KB.
 *
 * Los nombres de tabla y columna salen de esta lista fija, nunca de lo que envía el cliente.
 */
const DUENOS = {
  usuario: { tabla: 'usuario_fotos', columna: 'usuario_id' },
  conductor: { tabla: 'conductor_fotos', columna: 'conductor_id' },
};

/** Cuerpo de PUT .../foto: { foto: { tipo, datos } } (datos en base64, con o sin "data:...;base64,"). */
export const subirFotoSchema = z.object({
  foto: z.object(
    {
      tipo: z.string({ error: 'Indica el tipo de la foto.' }),
      datos: z.string({ error: 'La foto no llegó completa.' }).min(1, 'La foto no llegó completa.'),
    },
    { error: 'Elige una foto para subir.' }
  ),
});

export async function leerFoto(dueno, id) {
  const { tabla, columna } = DUENOS[dueno];
  const { rows } = await query(`SELECT tipo_mime, datos, actualizado_en FROM ${tabla} WHERE ${columna} = $1`, [id]);
  return rows[0] || null;
}

/** Crea o reemplaza la foto. Devuelve la fecha de actualización (sirve para refrescar la imagen). */
export async function guardarFoto(dueno, id, { tipo, datos }) {
  const { tabla, columna } = DUENOS[dueno];
  const { rows } = await query(
    `INSERT INTO ${tabla} (${columna}, tipo_mime, datos) VALUES ($1, $2, $3)
     ON CONFLICT (${columna}) DO UPDATE SET tipo_mime = EXCLUDED.tipo_mime, datos = EXCLUDED.datos, actualizado_en = NOW()
     RETURNING actualizado_en`,
    [id, tipo, datos]
  );
  return rows[0].actualizado_en;
}

/** Devuelve true si había foto y se borró. */
export async function borrarFoto(dueno, id) {
  const { tabla, columna } = DUENOS[dueno];
  const { rowCount } = await query(`DELETE FROM ${tabla} WHERE ${columna} = $1`, [id]);
  return rowCount > 0;
}

/** Revisa la foto del cuerpo. Si no sirve, responde 400 y devuelve null. */
export function fotoRevisada(req, res) {
  const revisada = revisarFoto(req.body.foto);
  if (revisada.error) {
    res.status(400).json({
      error: 'Foto inválida',
      mensaje: revisada.error,
      detalles: [{ campo: 'foto', mensaje: revisada.error }],
    });
    return null;
  }
  return revisada;
}

/** Envía la imagen tal cual. Caché privada y corta: la foto puede cambiar en cualquier momento. */
export function enviarFoto(res, fila) {
  res.set({
    'Content-Type': fila.tipo_mime,
    'Cache-Control': 'private, max-age=60',
    'X-Content-Type-Options': 'nosniff',
  });
  return res.status(200).send(fila.datos);
}

export const responderSinFoto = (res, mensaje) => res.status(404).json({ error: 'Foto no encontrada', mensaje });
