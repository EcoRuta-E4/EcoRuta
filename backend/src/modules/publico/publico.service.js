import { query } from '../../config/db.js';
import { ahoraBogota } from '../../utils/horaBogota.js';
import { proyectarEnTrazado } from '../../utils/geometria.js';
import { proximoServicio, serviciosDeHoy, diasDeServicio } from './programacion.js';

// Consultas del panel ciudadano (sin sesión). NUNCA devuelven datos del conductor, la placa,
// el teléfono ni el id del vehículo: el camión se identifica como "Camión 1", "Camión 2", ...

// Velocidad simulada del camión para estimar la hora de llegada (km/h). Configurable.
const velocidadKmh = () => Number(process.env.VELOCIDAD_SIMULADA_KMH) || 15;
// Una posición más vieja que esto ya no se considera "en vivo" (minutos).
const vigenciaMin = () => Number(process.env.POSICIONES_VIGENCIA_MIN) || 10;
// Un punto a más de esta distancia del trazado no se toma como parada de la ruta (metros).
const MAX_SEPARACION_PUNTO_M = 400;

// Búsqueda que ignora tildes, mayúsculas y espacios: "bellavista" y "Bella Vísta" encuentran "Bella Vista".
const SIN_TILDES = (expr) => `replace(translate(lower(${expr}), 'áéíóúüñ', 'aeiouun'), ' ', '')`;

/** Quita la nota de fuente "(OSM node/...)" que traen las referencias de los puntos reales. */
const limpiarReferencia = (texto) => (texto ? texto.replace(/\s*\(OSM [^)]*\)\s*/g, ' ').trim() : null);

const formatearProgramacion = (f) => ({
  id: f.id,
  rutaId: f.ruta_id,
  fechaInicio: f.fecha_inicio,
  fechaFin: f.fecha_fin,
  turno: f.turno,
  horaInicio: f.hora_inicio,
  horaFin: f.hora_fin,
  dias: (f.dias || []).map(Number),
});

// Programaciones vigentes (programadas y sin terminar) de varias rutas. Sin vehículo ni conductor.
const programacionesDeRutas = async (rutaIds, hoy) => {
  if (!rutaIds.length) return [];
  const { rows } = await query(
    `SELECT p.id, p.ruta_id, p.fecha_inicio::TEXT AS fecha_inicio, p.fecha_fin::TEXT AS fecha_fin,
            t.nombre AS turno, TO_CHAR(t.hora_inicio, 'HH24:MI') AS hora_inicio, TO_CHAR(t.hora_fin, 'HH24:MI') AS hora_fin,
            COALESCE((SELECT ARRAY_AGG(d.dia_semana ORDER BY d.dia_semana)
                        FROM programacion_dias d WHERE d.programacion_id = p.id), '{}') AS dias
       FROM programaciones p
       JOIN turnos t ON t.id = p.turno_id
      WHERE p.ruta_id = ANY($1::INT[])
        AND p.estado = 'programada'
        AND p.fecha_fin >= $2::DATE
      ORDER BY t.hora_inicio`,
    [rutaIds, hoy]
  );
  return rows.map(formatearProgramacion);
};

// Puntos de recolección activos de los barrios de varias rutas
const puntosDeRutas = async (rutaIds) => {
  if (!rutaIds.length) return [];
  const { rows } = await query(
    `SELECT rb.ruta_id, p.id, p.nombre, p.referencia, p.latitud, p.longitud, p.barrio_id
       FROM ruta_barrios rb
       JOIN puntos_recoleccion p ON p.barrio_id = rb.barrio_id AND p.activo
      WHERE rb.ruta_id = ANY($1::INT[])
      ORDER BY p.id`,
    [rutaIds]
  );
  return rows.map((f) => ({
    rutaId: f.ruta_id,
    id: f.id,
    barrioId: f.barrio_id,
    nombre: f.nombre,
    referencia: limpiarReferencia(f.referencia),
    lat: Number(f.latitud),
    lng: Number(f.longitud),
  }));
};

/** Cifras públicas para Inicio */
export const obtenerResumen = async () => {
  const { rows } = await query(
    `SELECT
       (SELECT COUNT(DISTINCT rb.barrio_id) FROM ruta_barrios rb
          JOIN rutas r ON r.id = rb.ruta_id AND r.estado = 'activa'
          JOIN barrios b ON b.id = rb.barrio_id AND b.activo)::INT          AS barrios_con_servicio,
       (SELECT COUNT(*) FROM rutas WHERE estado = 'activa')::INT            AS rutas_activas,
       (SELECT COUNT(*) FROM puntos_recoleccion WHERE activo)::INT          AS puntos_recoleccion,
       (SELECT COUNT(*) FROM barrios WHERE activo)::INT                     AS total_barrios`
  );
  const f = rows[0];
  return {
    barriosConServicio: f.barrios_con_servicio,
    rutasActivas: f.rutas_activas,
    puntosRecoleccion: f.puntos_recoleccion,
    totalBarrios: f.total_barrios,
  };
};

/** Lista paginada de barrios activos con número de rutas y días de servicio. */
export const listarBarrios = async ({ q, zona, comunaId, pagina = 1, porPagina = 12 } = {}) => {
  const hoy = ahoraBogota().fecha;
  const condiciones = ['b.activo'];
  const parametros = [hoy];

  if (q) {
    parametros.push(`%${q}%`);
    condiciones.push(`${SIN_TILDES('b.nombre')} LIKE ${SIN_TILDES(`$${parametros.length}`)}`);
  }
  if (zona) {
    parametros.push(zona);
    condiciones.push(`l.zona = $${parametros.length}`);
  }
  if (comunaId) {
    parametros.push(comunaId);
    condiciones.push(`b.comuna_id = $${parametros.length}`);
  }
  parametros.push(porPagina, (pagina - 1) * porPagina);

  const { rows } = await query(
    `SELECT b.id, b.nombre, c.id AS comuna_id, c.numero AS comuna_numero, c.nombre AS comuna_nombre, l.zona,
            COUNT(*) OVER()::INT AS total,
            (SELECT COUNT(*) FROM ruta_barrios rb JOIN rutas r ON r.id = rb.ruta_id AND r.estado = 'activa'
              WHERE rb.barrio_id = b.id)::INT AS total_rutas,
            COALESCE((SELECT ARRAY_AGG(DISTINCT d.dia_semana ORDER BY d.dia_semana)
                        FROM ruta_barrios rb
                        JOIN rutas r ON r.id = rb.ruta_id AND r.estado = 'activa'
                        JOIN programaciones p ON p.ruta_id = r.id AND p.estado = 'programada' AND p.fecha_fin >= $1::DATE
                        JOIN programacion_dias d ON d.programacion_id = p.id
                       WHERE rb.barrio_id = b.id), '{}') AS dias
       FROM barrios b
       LEFT JOIN comunas c     ON c.id = b.comuna_id
       LEFT JOIN localidades l ON l.id = c.localidad_id
      WHERE ${condiciones.join(' AND ')}
      ORDER BY c.numero NULLS LAST, b.nombre
      LIMIT $${parametros.length - 1} OFFSET $${parametros.length}`,
    parametros
  );

  const total = rows[0]?.total ?? 0;
  return {
    elementos: rows.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      comuna: f.comuna_id ? { id: f.comuna_id, numero: f.comuna_numero, nombre: f.comuna_nombre } : null,
      zona: f.zona,
      totalRutas: f.total_rutas,
      dias: (f.dias || []).map(Number),
    })),
    pagina,
    porPagina,
    total,
    totalPaginas: Math.max(1, Math.ceil(total / porPagina)),
  };
};

/** Comunas con su zona, para los filtros */
export const listarComunas = async () => {
  const { rows } = await query(
    `SELECT c.id, c.numero, c.nombre, l.nombre AS localidad, l.zona,
            (SELECT COUNT(*) FROM barrios b WHERE b.comuna_id = c.id AND b.activo)::INT AS total_barrios
       FROM comunas c JOIN localidades l ON l.id = c.localidad_id
      ORDER BY c.numero`
  );
  return rows.map((f) => ({
    id: f.id,
    numero: f.numero,
    nombre: f.nombre,
    localidad: f.localidad,
    zona: f.zona,
    totalBarrios: f.total_barrios,
  }));
};

/**
 * Posiciones en vivo de los camiones en servicio, con el próximo punto y la hora estimada de llegada.
 * Solo se muestran camiones con una programación en curso (o la que reportó el GPS) y una posición reciente.
 */
export const listarPosiciones = async ({ rutaId, barrioId } = {}) => {
  const parametros = [vigenciaMin()];
  const filtros = [];
  if (rutaId) {
    parametros.push(rutaId);
    filtros.push(`p.ruta_id = $${parametros.length}`);
  }
  if (barrioId) {
    parametros.push(barrioId);
    filtros.push(`EXISTS (SELECT 1 FROM ruta_barrios rb WHERE rb.ruta_id = p.ruta_id AND rb.barrio_id = $${parametros.length})`);
  }

  const { rows } = await query(
    `WITH en_curso AS (
       SELECT e.programacion_id FROM fn_programaciones_en_curso() e
     ),
     numerados AS (
       -- Número estable y anónimo de cada camión: su posición en la lista de vehículos
       SELECT id, ROW_NUMBER() OVER (ORDER BY id)::INT AS numero FROM vehiculos
     ),
     vivos AS (
       SELECT up.vehiculo_id, up.latitud, up.longitud, up.registrado_en,
              COALESCE(
                (SELECT up.programacion_id WHERE up.programacion_id IN (SELECT programacion_id FROM en_curso)),
                (SELECT px.id FROM programaciones px
                  WHERE px.vehiculo_id = up.vehiculo_id AND px.id IN (SELECT programacion_id FROM en_curso)
                  ORDER BY px.id LIMIT 1)
              ) AS programacion_id
         FROM ultima_posicion up
        WHERE up.registrado_en > NOW() - ($1 || ' minutes')::INTERVAL
     )
     SELECT n.numero, v.latitud, v.longitud, v.registrado_en, p.ruta_id, r.trazado
       FROM vivos v
       JOIN programaciones p ON p.id = v.programacion_id
       JOIN rutas r          ON r.id = p.ruta_id AND r.estado = 'activa'
       JOIN numerados n      ON n.id = v.vehiculo_id
      ${filtros.length ? `WHERE ${filtros.join(' AND ')}` : ''}
      ORDER BY n.numero`,
    parametros
  );

  if (!rows.length) return [];
  const puntos = await puntosDeRutas([...new Set(rows.map((f) => f.ruta_id))]);
  const ahora = Date.now();
  const metrosPorMinuto = (velocidadKmh() * 1000) / 60;

  return rows.map((f) => {
    const lat = Number(f.latitud);
    const lng = Number(f.longitud);
    const base = {
      camion: `Camión ${f.numero}`,
      rutaId: f.ruta_id,
      lat,
      lng,
      actualizadoEn: f.registrado_en,
      proximoPunto: null,
      etaMin: null,
      horaEstimada: null,
      progreso: null,
    };

    const trazado = Array.isArray(f.trazado) ? f.trazado : null;
    const camion = trazado ? proyectarEnTrazado(trazado, [lat, lng]) : null;
    if (!camion) return base;

    // Paradas de la ruta: puntos de sus barrios que quedan cerca del trazado, en orden de recorrido
    const paradas = puntos
      .filter((p) => p.rutaId === f.ruta_id)
      .map((p) => ({ ...p, proy: proyectarEnTrazado(trazado, [p.lat, p.lng]) }))
      .filter((p) => p.proy.separacion <= MAX_SEPARACION_PUNTO_M && p.proy.recorrido > camion.recorrido)
      .sort((a, b) => a.proy.recorrido - b.proy.recorrido);

    const siguiente = paradas[0];
    const metrosFaltantes = (siguiente ? siguiente.proy.recorrido : camion.total) - camion.recorrido;
    const etaMin = Math.max(1, Math.ceil(metrosFaltantes / metrosPorMinuto));

    return {
      ...base,
      proximoPunto: siguiente
        ? { id: siguiente.id, nombre: siguiente.nombre, lat: siguiente.lat, lng: siguiente.lng }
        : null,
      etaMin,
      horaEstimada: new Date(ahora + etaMin * 60000).toISOString(),
      progreso: camion.total > 0 ? Math.round((camion.recorrido / camion.total) * 100) / 100 : 0,
    };
  });
};

/** Detalle de un barrio: rutas con días y turnos, puntos, próximo servicio y estado de hoy. */
export const obtenerBarrio = async (id) => {
  const { rows } = await query(
    `SELECT b.id, b.nombre, c.id AS comuna_id, c.numero AS comuna_numero, c.nombre AS comuna_nombre,
            l.nombre AS localidad, l.zona
       FROM barrios b
       LEFT JOIN comunas c     ON c.id = b.comuna_id
       LEFT JOIN localidades l ON l.id = c.localidad_id
      WHERE b.id = $1 AND b.activo`,
    [id]
  );
  const barrio = rows[0];
  if (!barrio) return null;

  const hoy = ahoraBogota().fecha;
  const { rows: rutas } = await query(
    `SELECT r.id, r.nombre, r.descripcion, r.tipo_servicio, (r.trazado IS NOT NULL) AS tiene_trazado
       FROM ruta_barrios rb
       JOIN rutas r ON r.id = rb.ruta_id
      WHERE rb.barrio_id = $1 AND r.estado = 'activa'
      ORDER BY r.nombre`,
    [id]
  );
  const rutaIds = rutas.map((r) => r.id);

  const [programaciones, puntosRutas, puntosBarrio, posiciones] = await Promise.all([
    programacionesDeRutas(rutaIds, hoy),
    puntosDeRutas(rutaIds),
    query(
      `SELECT id, nombre, referencia, latitud, longitud FROM puntos_recoleccion
        WHERE barrio_id = $1 AND activo ORDER BY nombre`,
      [id]
    ),
    rutaIds.length ? listarPosiciones({ barrioId: id }) : [],
  ]);

  const rutasFormateadas = rutas.map((r) => {
    const progs = programaciones.filter((p) => p.rutaId === r.id);
    return {
      id: r.id,
      nombre: r.nombre,
      descripcion: r.descripcion,
      tipoServicio: r.tipo_servicio,
      tieneTrazado: r.tiene_trazado,
      dias: diasDeServicio(progs),
      turnos: progs.map(({ turno, horaInicio, horaFin, dias }) => ({ turno, horaInicio, horaFin, dias })),
      totalPuntos: new Set(puntosRutas.filter((p) => p.rutaId === r.id).map((p) => p.id)).size,
      proximoServicio: proximoServicio(progs),
    };
  });

  // Estado del día: camión en camino (en vivo) > hoy hay recolección > sin servicio hoy
  const deHoy = serviciosDeHoy(programaciones);
  const enVivo = posiciones.filter((p) => p.etaMin !== null).sort((a, b) => a.etaMin - b.etaMin)[0];
  let estadoHoy = { tipo: 'sin_servicio' };
  if (enVivo) {
    estadoHoy = { tipo: 'en_camino', etaMin: enVivo.etaMin, rutaId: enVivo.rutaId };
  } else if (deHoy.length) {
    estadoHoy = {
      tipo: 'hoy',
      horarios: deHoy.map((p) => ({ rutaId: p.rutaId, horaInicio: p.horaInicio, horaFin: p.horaFin })),
    };
  }

  return {
    id: barrio.id,
    nombre: barrio.nombre,
    comuna: barrio.comuna_id
      ? { id: barrio.comuna_id, numero: barrio.comuna_numero, nombre: barrio.comuna_nombre }
      : null,
    localidad: barrio.localidad,
    zona: barrio.zona,
    rutas: rutasFormateadas,
    puntos: puntosBarrio.rows.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      referencia: limpiarReferencia(p.referencia),
      lat: Number(p.latitud),
      lng: Number(p.longitud),
    })),
    proximoServicio: proximoServicio(programaciones),
    estadoHoy,
  };
};

/** Ruta activa con su trazado, barrios, puntos y programación (para el mapa). */
export const obtenerRuta = async (id) => {
  const { rows } = await query(
    `SELECT r.id, r.nombre, r.descripcion, r.tipo_servicio, r.trazado,
            COALESCE((SELECT JSON_AGG(JSON_BUILD_OBJECT('id', b.id, 'nombre', b.nombre) ORDER BY b.nombre)
                        FROM ruta_barrios rb JOIN barrios b ON b.id = rb.barrio_id
                       WHERE rb.ruta_id = r.id), '[]') AS barrios
       FROM rutas r
      WHERE r.id = $1 AND r.estado = 'activa'`,
    [id]
  );
  const ruta = rows[0];
  if (!ruta) return null;

  const [programaciones, puntos] = await Promise.all([
    programacionesDeRutas([ruta.id], ahoraBogota().fecha),
    puntosDeRutas([ruta.id]),
  ]);

  return {
    id: ruta.id,
    nombre: ruta.nombre,
    descripcion: ruta.descripcion,
    tipoServicio: ruta.tipo_servicio,
    trazado: ruta.trazado,
    barrios: ruta.barrios,
    puntos: puntos.map(({ rutaId: _r, ...p }) => p),
    dias: diasDeServicio(programaciones),
    turnos: programaciones.map(({ turno, horaInicio, horaFin, dias }) => ({ turno, horaInicio, horaFin, dias })),
    proximoServicio: proximoServicio(programaciones),
  };
};
