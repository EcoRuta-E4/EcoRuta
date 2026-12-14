import { query } from '../../config/db.js';
import { nombreCorto } from '../../utils/autor.js';
import { ahoraBogota } from '../../utils/horaBogota.js';

const POR_PAGINA = 10;

/** El autor se muestra solo como nombre corto; "esMia" permite mostrar el botón de borrar sin exponer ids. */
const formatearPublicacion = (f, usuarioId) => ({
  id: f.id,
  categoria: f.categoria,
  titulo: f.titulo,
  ...(f.contenido !== undefined ? { contenido: f.contenido } : { extracto: f.extracto }),
  barrio: f.barrio_id ? { id: f.barrio_id, nombre: f.barrio_nombre } : null,
  autorNombre: nombreCorto(f.autor_nombre),
  totalComentarios: Number(f.total_comentarios) || 0,
  esMia: usuarioId !== null && f.usuario_id === usuarioId,
  creadoEn: f.creado_en,
});

const COLUMNAS = `
  p.id, p.categoria, p.titulo, p.usuario_id, p.creado_en, p.oculta, p.barrio_id, b.nombre AS barrio_nombre,
  u.nombre AS autor_nombre,
  (SELECT COUNT(*) FROM comentarios c WHERE c.publicacion_id = p.id AND NOT c.oculto)::INT AS total_comentarios`;

const DESDE = `FROM publicaciones p
  JOIN usuarios u ON u.id = p.usuario_id
  LEFT JOIN barrios b ON b.id = p.barrio_id`;

export const listarPublicaciones = async (filtros = {}, usuarioId = null) => {
  const pagina = filtros.pagina || 1;
  const condiciones = ['NOT p.oculta'];
  const valores = [];
  if (filtros.categoria) {
    valores.push(filtros.categoria);
    condiciones.push(`p.categoria = $${valores.length}`);
  }
  if (filtros.barrioId) {
    valores.push(filtros.barrioId);
    condiciones.push(`p.barrio_id = $${valores.length}`);
  }
  valores.push(POR_PAGINA, (pagina - 1) * POR_PAGINA);
  const { rows } = await query(
    `SELECT ${COLUMNAS}, LEFT(p.contenido, 220) AS extracto, COUNT(*) OVER()::INT AS total
     ${DESDE}
     WHERE ${condiciones.join(' AND ')}
     ORDER BY p.creado_en DESC
     LIMIT $${valores.length - 1} OFFSET $${valores.length}`,
    valores
  );
  const total = rows[0]?.total ?? 0;
  return {
    elementos: rows.map((f) => formatearPublicacion(f, usuarioId)),
    pagina,
    porPagina: POR_PAGINA,
    total,
    totalPaginas: Math.ceil(total / POR_PAGINA),
  };
};

/** Detalle con comentarios visibles en orden cronológico. null si no existe o está oculta. */
export const obtenerPublicacion = async (id, usuarioId = null) => {
  const { rows } = await query(`SELECT ${COLUMNAS}, p.contenido ${DESDE} WHERE p.id = $1 AND NOT p.oculta`, [id]);
  if (!rows[0]) return null;
  const { rows: comentarios } = await query(
    `SELECT c.id, c.contenido, c.usuario_id, c.creado_en, u.nombre AS autor_nombre
       FROM comentarios c JOIN usuarios u ON u.id = c.usuario_id
      WHERE c.publicacion_id = $1 AND NOT c.oculto
      ORDER BY c.creado_en, c.id`,
    [id]
  );
  return {
    ...formatearPublicacion(rows[0], usuarioId),
    comentarios: comentarios.map((c) => ({
      id: c.id,
      contenido: c.contenido,
      autorNombre: nombreCorto(c.autor_nombre),
      esMio: usuarioId !== null && c.usuario_id === usuarioId,
      creadoEn: c.creado_en,
    })),
  };
};

export const listarMias = async (usuarioId) => {
  const { rows } = await query(
    `SELECT ${COLUMNAS}, LEFT(p.contenido, 220) AS extracto ${DESDE} WHERE p.usuario_id = $1 ORDER BY p.creado_en DESC`,
    [usuarioId]
  );
  return rows.map((f) => ({ ...formatearPublicacion(f, usuarioId), oculta: f.oculta }));
};

export const crearPublicacion = async (usuarioId, d) => {
  const { rows } = await query(
    `INSERT INTO publicaciones (usuario_id, barrio_id, categoria, titulo, contenido)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [usuarioId, d.barrioId ?? null, d.categoria, d.titulo, d.contenido]
  );
  return rows[0].id;
};

/** Dueño de una publicación (o de un comentario), para decidir si puede borrarla. */
export const duenoDe = async (tabla, id) => {
  const sql =
    tabla === 'comentarios'
      ? 'SELECT usuario_id FROM comentarios WHERE id = $1'
      : 'SELECT usuario_id FROM publicaciones WHERE id = $1';
  const { rows } = await query(sql, [id]);
  return rows[0] ? rows[0].usuario_id : null;
};

export const eliminarPublicacion = async (id) => {
  await query('DELETE FROM publicaciones WHERE id = $1', [id]);
};

export const publicacionVisible = async (id) => {
  const { rows } = await query('SELECT 1 FROM publicaciones WHERE id = $1 AND NOT oculta', [id]);
  return rows.length > 0;
};

export const crearComentario = async (publicacionId, usuarioId, contenido) => {
  const { rows } = await query(
    `INSERT INTO comentarios (publicacion_id, usuario_id, contenido) VALUES ($1, $2, $3)
     RETURNING id, contenido, creado_en`,
    [publicacionId, usuarioId, contenido]
  );
  return rows[0];
};

export const eliminarComentario = async (id) => {
  await query('DELETE FROM comentarios WHERE id = $1', [id]);
};

/** Jornadas próximas (desde hoy en Bogotá, de la más cercana a la más lejana) o pasadas. */
export const listarJornadas = async ({ pasadas = false } = {}, usuarioId = null) => {
  const hoy = ahoraBogota().fecha;
  const { rows } = await query(
    `SELECT j.id, j.titulo, j.descripcion, TO_CHAR(j.fecha, 'YYYY-MM-DD') AS fecha,
            TO_CHAR(j.hora_inicio, 'HH24:MI') AS hora_inicio, j.lugar, j.barrio_id, b.nombre AS barrio_nombre,
            (SELECT COUNT(*) FROM jornada_asistentes a WHERE a.jornada_id = j.id)::INT AS asistentes,
            EXISTS (SELECT 1 FROM jornada_asistentes a WHERE a.jornada_id = j.id AND a.usuario_id = $2) AS yo_asisto
       FROM jornadas j LEFT JOIN barrios b ON b.id = j.barrio_id
      WHERE ${pasadas ? 'j.fecha < $1' : 'j.fecha >= $1'}
      ORDER BY j.fecha ${pasadas ? 'DESC' : 'ASC'}, j.hora_inicio
      LIMIT 50`,
    [hoy, usuarioId]
  );
  return rows.map(formatearJornada);
};

export const formatearJornada = (j) => ({
  id: j.id,
  titulo: j.titulo,
  descripcion: j.descripcion,
  fecha: j.fecha,
  horaInicio: j.hora_inicio,
  lugar: j.lugar,
  barrio: j.barrio_id ? { id: j.barrio_id, nombre: j.barrio_nombre } : null,
  asistentes: Number(j.asistentes) || 0,
  yoAsisto: Boolean(j.yo_asisto),
});

export const jornadaExiste = async (id) => {
  const { rows } = await query('SELECT 1 FROM jornadas WHERE id = $1', [id]);
  return rows.length > 0;
};

/** "Asistiré" (idempotente) o cancelar la asistencia. */
export const cambiarAsistencia = async (id, usuarioId, asistir) => {
  if (asistir) {
    await query('INSERT INTO jornada_asistentes (jornada_id, usuario_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
      id,
      usuarioId,
    ]);
  } else {
    await query('DELETE FROM jornada_asistentes WHERE jornada_id = $1 AND usuario_id = $2', [id, usuarioId]);
  }
  const { rows } = await query(
    'SELECT COUNT(*)::INT AS asistentes, BOOL_OR(usuario_id = $2) AS yo_asisto FROM jornada_asistentes WHERE jornada_id = $1',
    [id, usuarioId]
  );
  return { asistentes: rows[0]?.asistentes ?? 0, yoAsisto: Boolean(rows[0]?.yo_asisto) };
};
