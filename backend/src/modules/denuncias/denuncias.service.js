import { query } from '../../config/db.js';
import { nombreCorto } from '../../utils/autor.js';

export const LIMITE_DIARIO = 5;
const POR_PAGINA = 9;

const numeroONull = (v) => (v === null || v === undefined ? null : Number(v));

/** Forma pública de una denuncia: el autor solo como nombre corto, nunca su correo ni su id. */
const formatear = (f, { completa = false } = {}) => ({
  id: f.id,
  categoria: f.categoria,
  titulo: f.titulo,
  ...(completa ? { descripcion: f.descripcion } : { extracto: f.extracto }),
  estado: f.estado,
  respuestaAdmin: f.respuesta_admin ?? null,
  barrio: { id: f.barrio_id, nombre: f.barrio_nombre },
  lat: numeroONull(f.latitud),
  lng: numeroONull(f.longitud),
  tieneFoto: Boolean(f.tiene_foto),
  apoyos: Number(f.apoyos) || 0,
  yoApoyo: Boolean(f.yo_apoyo),
  autorNombre: nombreCorto(f.autor_nombre),
  creadoEn: f.creado_en,
  actualizadoEn: f.actualizado_en,
});

const COLUMNAS = `
  d.id, d.categoria, d.titulo, d.estado, d.respuesta_admin, d.barrio_id, b.nombre AS barrio_nombre,
  d.latitud, d.longitud, d.creado_en, d.actualizado_en, d.oculta,
  LEFT(d.descripcion, 180) AS extracto,
  EXISTS (SELECT 1 FROM denuncia_fotos f WHERE f.denuncia_id = d.id) AS tiene_foto,
  (SELECT COUNT(*) FROM denuncia_apoyos a WHERE a.denuncia_id = d.id)::INT AS apoyos,
  u.nombre AS autor_nombre`;

/** Lista pública con filtros y paginación (excluye las ocultas por moderación). */
export const listarDenuncias = async (filtros = {}, usuarioId = null) => {
  const pagina = filtros.pagina || 1;
  const porPagina = filtros.porPagina || POR_PAGINA;
  const condiciones = ['NOT d.oculta'];
  const valores = [];
  if (filtros.barrioId) {
    valores.push(filtros.barrioId);
    condiciones.push(`d.barrio_id = $${valores.length}`);
  }
  if (filtros.categoria) {
    valores.push(filtros.categoria);
    condiciones.push(`d.categoria = $${valores.length}`);
  }
  if (filtros.estado) {
    valores.push(filtros.estado);
    condiciones.push(`d.estado = $${valores.length}`);
  }
  valores.push(usuarioId);
  const pUsuario = valores.length;
  valores.push(porPagina, (pagina - 1) * porPagina);

  const orden = filtros.orden === 'apoyadas' ? 'apoyos DESC, d.creado_en DESC' : 'd.creado_en DESC';
  const { rows } = await query(
    `SELECT ${COLUMNAS},
            EXISTS (SELECT 1 FROM denuncia_apoyos a WHERE a.denuncia_id = d.id AND a.usuario_id = $${pUsuario}) AS yo_apoyo,
            COUNT(*) OVER()::INT AS total
       FROM denuncias d
       JOIN barrios b  ON b.id = d.barrio_id
       JOIN usuarios u ON u.id = d.usuario_id
      WHERE ${condiciones.join(' AND ')}
      ORDER BY ${orden}
      LIMIT $${pUsuario + 1} OFFSET $${pUsuario + 2}`,
    valores
  );
  const total = rows[0]?.total ?? 0;
  return {
    elementos: rows.map((f) => formatear(f)),
    pagina,
    porPagina,
    total,
    totalPaginas: Math.ceil(total / porPagina),
  };
};

/** Detalle público con historial y apoyos. Devuelve null si no existe o está oculta. */
export const obtenerDenuncia = async (id, usuarioId = null) => {
  const { rows } = await query(
    `SELECT ${COLUMNAS}, d.descripcion,
            EXISTS (SELECT 1 FROM denuncia_apoyos a WHERE a.denuncia_id = d.id AND a.usuario_id = $2) AS yo_apoyo
       FROM denuncias d
       JOIN barrios b  ON b.id = d.barrio_id
       JOIN usuarios u ON u.id = d.usuario_id
      WHERE d.id = $1 AND NOT d.oculta`,
    [id, usuarioId]
  );
  if (!rows[0]) return null;
  const { rows: historial } = await query(
    `SELECT estado, comentario, creado_en FROM denuncia_historial WHERE denuncia_id = $1 ORDER BY creado_en, id`,
    [id]
  );
  return {
    ...formatear(rows[0], { completa: true }),
    historial: historial.map((h) => ({ estado: h.estado, comentario: h.comentario, creadoEn: h.creado_en })),
  };
};

/** Foto de una denuncia visible. */
export const obtenerFoto = async (id) => {
  const { rows } = await query(
    `SELECT f.tipo_mime, f.datos, f.creado_en
       FROM denuncia_fotos f JOIN denuncias d ON d.id = f.denuncia_id
      WHERE f.denuncia_id = $1 AND NOT d.oculta`,
    [id]
  );
  return rows[0] || null;
};

/** Denuncias del propio ciudadano (incluye las ocultas, marcadas como tal). */
export const listarMias = async (usuarioId) => {
  const { rows } = await query(
    `SELECT ${COLUMNAS},
            EXISTS (SELECT 1 FROM denuncia_apoyos a WHERE a.denuncia_id = d.id AND a.usuario_id = $1) AS yo_apoyo
       FROM denuncias d
       JOIN barrios b  ON b.id = d.barrio_id
       JOIN usuarios u ON u.id = d.usuario_id
      WHERE d.usuario_id = $1
      ORDER BY d.creado_en DESC`,
    [usuarioId]
  );
  return rows.map((f) => ({ ...formatear(f), oculta: f.oculta }));
};

/** ¿Cuántas denuncias creó el usuario en las últimas 24 horas? */
export const contarRecientes = async (usuarioId) => {
  const { rows } = await query(
    `SELECT COUNT(*)::INT AS total FROM denuncias WHERE usuario_id = $1 AND creado_en > NOW() - INTERVAL '24 hours'`,
    [usuarioId]
  );
  return rows[0]?.total ?? 0;
};

/**
 * Crea la denuncia, su foto (si llega) y la primera entrada del historial en una sola sentencia
 * (si algo falla, no queda nada a medias).
 */
export const crearDenuncia = async (usuarioId, d, foto) => {
  const { rows } = await query(
    `WITH nueva AS (
       INSERT INTO denuncias (usuario_id, barrio_id, categoria, titulo, descripcion, latitud, longitud)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id
     ), con_foto AS (
       INSERT INTO denuncia_fotos (denuncia_id, tipo_mime, datos)
       SELECT id, $8, $9::BYTEA FROM nueva WHERE $9::BYTEA IS NOT NULL
     ), historial AS (
       INSERT INTO denuncia_historial (denuncia_id, estado, comentario, usuario_id)
       SELECT id, 'pendiente', 'Denuncia recibida.', NULL FROM nueva
     )
     SELECT id FROM nueva`,
    [usuarioId, d.barrioId, d.categoria, d.titulo, d.descripcion, d.lat ?? null, d.lng ?? null, foto.tipo, foto.datos]
  );
  return rows[0].id;
};

/** ¿Existe y es visible? (para apoyar) */
export const existeVisible = async (id) => {
  const { rows } = await query('SELECT 1 FROM denuncias WHERE id = $1 AND NOT oculta', [id]);
  return rows.length > 0;
};

/** Apoyar (idempotente: apoyar dos veces no suma dos) o quitar el apoyo. */
export const cambiarApoyo = async (id, usuarioId, apoyar) => {
  if (apoyar) {
    await query(
      `INSERT INTO denuncia_apoyos (denuncia_id, usuario_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [id, usuarioId]
    );
  } else {
    await query('DELETE FROM denuncia_apoyos WHERE denuncia_id = $1 AND usuario_id = $2', [id, usuarioId]);
  }
  const { rows } = await query(
    `SELECT COUNT(*)::INT AS apoyos, BOOL_OR(usuario_id = $2) AS yo_apoyo FROM denuncia_apoyos WHERE denuncia_id = $1`,
    [id, usuarioId]
  );
  return { apoyos: rows[0]?.apoyos ?? 0, yoApoyo: Boolean(rows[0]?.yo_apoyo) };
};
