import { query } from '../../config/db.js';
import { formatearJornada } from '../comunidad/comunidad.service.js';

const POR_PAGINA = 20;

const paginar = (rows, pagina, formatear) => {
  const total = rows[0]?.total ?? 0;
  return {
    elementos: rows.map(formatear),
    pagina,
    porPagina: POR_PAGINA,
    total,
    totalPaginas: Math.ceil(total / POR_PAGINA),
  };
};

// ---------- Denuncias ----------

const formatearDenuncia = (f) => ({
  id: f.id,
  categoria: f.categoria,
  titulo: f.titulo,
  descripcion: f.descripcion,
  estado: f.estado,
  respuestaAdmin: f.respuesta_admin,
  oculta: f.oculta,
  barrio: { id: f.barrio_id, nombre: f.barrio_nombre },
  autor: { nombre: f.autor_nombre, correo: f.autor_correo },
  tieneFoto: f.tiene_foto,
  apoyos: f.apoyos,
  creadoEn: f.creado_en,
  actualizadoEn: f.actualizado_en,
});

export const listarDenuncias = async ({ estado, barrioId, oculta, q, pagina = 1 } = {}) => {
  const condiciones = [];
  const valores = [];
  // Cada filtro agrega su valor y escribe su condición con el número de parámetro ($n) que le tocó
  const agregar = (valor, condicion) => {
    valores.push(valor);
    condiciones.push(condicion(`$${valores.length}`));
  };
  if (estado) agregar(estado, (p) => `d.estado = ${p}`);
  if (barrioId) agregar(barrioId, (p) => `d.barrio_id = ${p}`);
  if (oculta !== undefined) agregar(oculta, (p) => `d.oculta = ${p}`);
  if (q) agregar(`%${q}%`, (p) => `(d.titulo ILIKE ${p} OR d.descripcion ILIKE ${p})`);
  const where = condiciones.join(' AND ');
  valores.push(POR_PAGINA, (pagina - 1) * POR_PAGINA);
  const { rows } = await query(
    `SELECT d.*, b.nombre AS barrio_nombre, u.nombre AS autor_nombre, u.correo AS autor_correo,
            EXISTS (SELECT 1 FROM denuncia_fotos f WHERE f.denuncia_id = d.id) AS tiene_foto,
            (SELECT COUNT(*) FROM denuncia_apoyos a WHERE a.denuncia_id = d.id)::INT AS apoyos,
            COUNT(*) OVER()::INT AS total
       FROM denuncias d
       JOIN barrios b  ON b.id = d.barrio_id
       JOIN usuarios u ON u.id = d.usuario_id
      ${where ? `WHERE ${where}` : ''}
      ORDER BY (d.estado = 'pendiente') DESC, d.creado_en DESC
      LIMIT $${valores.length - 1} OFFSET $${valores.length}`,
    valores
  );
  return paginar(rows, pagina, formatearDenuncia);
};

export const obtenerEstadoDenuncia = async (id) => {
  const { rows } = await query('SELECT estado FROM denuncias WHERE id = $1', [id]);
  return rows[0]?.estado ?? null;
};

/**
 * Actualiza estado, respuesta pública u ocultamiento. Si cambia el estado (o llega una respuesta),
 * queda una entrada en el historial con el administrador que lo hizo. Todo en una sola sentencia.
 */
export const actualizarDenuncia = async (id, adminId, { estado, respuesta, oculta }, estadoActual) => {
  const cambiaEstado = estado !== undefined && estado !== estadoActual;
  const registraHistorial = cambiaEstado || (respuesta !== undefined && respuesta !== null && respuesta !== '');
  const { rows } = await query(
    `WITH cambio AS (
       UPDATE denuncias
          SET estado          = COALESCE($2, estado),
              respuesta_admin = CASE WHEN $3::BOOLEAN THEN NULLIF($4, '') ELSE respuesta_admin END,
              oculta          = COALESCE($5, oculta),
              actualizado_en  = NOW()
        WHERE id = $1
       RETURNING id, estado
     ), historial AS (
       INSERT INTO denuncia_historial (denuncia_id, estado, comentario, usuario_id)
       SELECT id, estado, NULLIF($4, ''), $6 FROM cambio WHERE $7::BOOLEAN
     )
     SELECT id, estado FROM cambio`,
    [id, estado ?? null, respuesta !== undefined, respuesta ?? null, oculta ?? null, adminId, registraHistorial]
  );
  return rows[0] || null;
};

export const historialDenuncia = async (id) => {
  const { rows } = await query(
    `SELECT h.estado, h.comentario, h.creado_en, u.nombre AS admin_nombre
       FROM denuncia_historial h LEFT JOIN usuarios u ON u.id = h.usuario_id
      WHERE h.denuncia_id = $1 ORDER BY h.creado_en, h.id`,
    [id]
  );
  return rows.map((h) => ({ estado: h.estado, comentario: h.comentario, por: h.admin_nombre || null, creadoEn: h.creado_en }));
};

// ---------- Foro ----------

export const listarPublicaciones = async ({ oculta, pagina = 1 } = {}) => {
  const valores = [];
  let where = '';
  if (oculta !== undefined) {
    valores.push(oculta);
    where = 'WHERE p.oculta = $1';
  }
  valores.push(POR_PAGINA, (pagina - 1) * POR_PAGINA);
  const { rows } = await query(
    `SELECT p.id, p.categoria, p.titulo, LEFT(p.contenido, 300) AS extracto, p.oculta, p.creado_en,
            u.nombre AS autor_nombre, u.correo AS autor_correo,
            (SELECT COUNT(*) FROM comentarios c WHERE c.publicacion_id = p.id)::INT AS total_comentarios,
            COUNT(*) OVER()::INT AS total
       FROM publicaciones p JOIN usuarios u ON u.id = p.usuario_id
      ${where}
      ORDER BY p.creado_en DESC
      LIMIT $${valores.length - 1} OFFSET $${valores.length}`,
    valores
  );
  return paginar(rows, pagina, (f) => ({
    id: f.id,
    categoria: f.categoria,
    titulo: f.titulo,
    extracto: f.extracto,
    oculta: f.oculta,
    autor: { nombre: f.autor_nombre, correo: f.autor_correo },
    totalComentarios: f.total_comentarios,
    creadoEn: f.creado_en,
  }));
};

export const listarComentarios = async ({ oculta, pagina = 1 } = {}) => {
  const valores = [];
  let where = '';
  if (oculta !== undefined) {
    valores.push(oculta);
    where = 'WHERE c.oculto = $1';
  }
  valores.push(POR_PAGINA, (pagina - 1) * POR_PAGINA);
  const { rows } = await query(
    `SELECT c.id, c.contenido, c.oculto, c.creado_en, p.id AS publicacion_id, p.titulo AS publicacion_titulo,
            u.nombre AS autor_nombre, u.correo AS autor_correo, COUNT(*) OVER()::INT AS total
       FROM comentarios c
       JOIN publicaciones p ON p.id = c.publicacion_id
       JOIN usuarios u ON u.id = c.usuario_id
      ${where}
      ORDER BY c.creado_en DESC
      LIMIT $${valores.length - 1} OFFSET $${valores.length}`,
    valores
  );
  return paginar(rows, pagina, (f) => ({
    id: f.id,
    contenido: f.contenido,
    oculto: f.oculto,
    publicacion: { id: f.publicacion_id, titulo: f.publicacion_titulo },
    autor: { nombre: f.autor_nombre, correo: f.autor_correo },
    creadoEn: f.creado_en,
  }));
};

export const ocultarPublicacion = async (id, oculta) => {
  const { rows } = await query('UPDATE publicaciones SET oculta = $2 WHERE id = $1 RETURNING id, oculta', [id, oculta]);
  return rows[0] || null;
};

export const ocultarComentario = async (id, oculta) => {
  const { rows } = await query('UPDATE comentarios SET oculto = $2 WHERE id = $1 RETURNING id, oculto', [id, oculta]);
  return rows[0] || null;
};

// ---------- Jornadas ----------

const SELECT_JORNADA = `
  SELECT j.id, j.titulo, j.descripcion, TO_CHAR(j.fecha, 'YYYY-MM-DD') AS fecha,
         TO_CHAR(j.hora_inicio, 'HH24:MI') AS hora_inicio, j.lugar, j.barrio_id, b.nombre AS barrio_nombre,
         (SELECT COUNT(*) FROM jornada_asistentes a WHERE a.jornada_id = j.id)::INT AS asistentes
    FROM jornadas j LEFT JOIN barrios b ON b.id = j.barrio_id`;

export const listarJornadas = async () => {
  const { rows } = await query(`${SELECT_JORNADA} ORDER BY j.fecha DESC, j.hora_inicio`);
  return rows.map(formatearJornada);
};

export const obtenerJornada = async (id) => {
  const { rows } = await query(`${SELECT_JORNADA} WHERE j.id = $1`, [id]);
  return rows[0] ? formatearJornada(rows[0]) : null;
};

export const crearJornada = async (d, adminId) => {
  const { rows } = await query(
    `INSERT INTO jornadas (titulo, descripcion, fecha, hora_inicio, lugar, barrio_id, creado_por)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [d.titulo, d.descripcion, d.fecha, d.horaInicio, d.lugar, d.barrioId ?? null, adminId]
  );
  return rows[0].id;
};

export const actualizarJornada = async (id, d) => {
  const { rows } = await query(
    `UPDATE jornadas SET titulo = $2, descripcion = $3, fecha = $4, hora_inicio = $5, lugar = $6, barrio_id = $7
      WHERE id = $1 RETURNING id`,
    [id, d.titulo, d.descripcion, d.fecha, d.horaInicio, d.lugar, d.barrioId ?? null]
  );
  return rows[0]?.id ?? null;
};

export const eliminarJornada = async (id) => {
  const { rowCount } = await query('DELETE FROM jornadas WHERE id = $1', [id]);
  return rowCount > 0;
};

// ---------- Ciudadanos ----------

export const listarCiudadanos = async ({ q, activo, pagina = 1 } = {}) => {
  const condiciones = ["u.rol = 'ciudadano'"];
  const valores = [];
  if (q) {
    valores.push(`%${q}%`);
    condiciones.push(`(u.nombre ILIKE $${valores.length} OR u.correo ILIKE $${valores.length})`);
  }
  if (activo !== undefined) {
    valores.push(activo);
    condiciones.push(`u.activo = $${valores.length}`);
  }
  valores.push(POR_PAGINA, (pagina - 1) * POR_PAGINA);
  const { rows } = await query(
    `SELECT u.id, u.nombre, u.correo, u.activo, u.creado_en, b.nombre AS barrio_nombre,
            (SELECT COUNT(*) FROM denuncias d WHERE d.usuario_id = u.id)::INT AS total_denuncias,
            (SELECT COUNT(*) FROM publicaciones p WHERE p.usuario_id = u.id)::INT AS total_publicaciones,
            COUNT(*) OVER()::INT AS total
       FROM usuarios u LEFT JOIN barrios b ON b.id = u.barrio_id
      WHERE ${condiciones.join(' AND ')}
      ORDER BY u.creado_en DESC
      LIMIT $${valores.length - 1} OFFSET $${valores.length}`,
    valores
  );
  return paginar(rows, pagina, (f) => ({
    id: f.id,
    nombre: f.nombre,
    correo: f.correo,
    activo: f.activo,
    barrio: f.barrio_nombre,
    totalDenuncias: f.total_denuncias,
    totalPublicaciones: f.total_publicaciones,
    creadoEn: f.creado_en,
  }));
};

/** Activa o desactiva solo cuentas de ciudadano (nunca un administrador). */
export const cambiarActivoCiudadano = async (id, activo) => {
  const { rows } = await query(
    `UPDATE usuarios SET activo = $2 WHERE id = $1 AND rol = 'ciudadano' RETURNING id, nombre, activo`,
    [id, activo]
  );
  return rows[0] || null;
};
