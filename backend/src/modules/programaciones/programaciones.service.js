import pool, { query } from '../../config/db.js';
import { algunDiaEnRango, nombrarDias, revisarFechasYDias } from './programaciones.schema.js';

/**
 * Error para casos de negocio que el controlador convierte en respuesta HTTP.
 * codigo: REFERENCIA_INEXISTENTE (400), DATOS_INVALIDOS (400), RECURSO_NO_DISPONIBLE (422),
 *         CONFLICTO (409) o NO_EDITABLE (409).
 */
export class ErrorProgramacion extends Error {
  constructor(codigo, mensaje, detalle = {}) {
    super(mensaje);
    this.codigo = codigo;
    this.detalle = detalle;
  }
}

// Fechas como 'AAAA-MM-DD' y horas como 'HH:MM' (TO_CHAR), para que la zona horaria
// no corra las fechas un día: Neon trabaja en UTC y Buenaventura en UTC-5.
const COLUMNAS_DETALLE = `
  d.programacion_id AS id, d.estado,
  TO_CHAR(d.fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
  TO_CHAR(d.fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
  d.dias_semana,
  d.ruta_id, d.ruta, d.ruta_con_trazado,
  d.vehiculo_id, d.placa,
  d.conductor_id, d.conductor,
  d.turno_id, d.turno,
  TO_CHAR(d.hora_inicio, 'HH24:MI') AS hora_inicio,
  TO_CHAR(d.hora_fin, 'HH24:MI') AS hora_fin,
  p.creado_en`;

const FROM_DETALLE = `FROM v_programaciones_detalle d JOIN programaciones p ON p.id = d.programacion_id`;

/**
 * Ejecuta fn dentro de BEGIN/COMMIT y hace ROLLBACK si algo falla, para que la
 * programación y sus días se guarden juntos o no se guarde nada.
 */
const enTransaccion = async (fn) => {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await fn(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (error) {
    await cliente.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    cliente.release();
  }
};

/**
 * Lista programaciones con filtros (RF-19, RF-24). Con fecha devuelve solo las que se
 * ejecutan ese día: vigentes en la fecha y con ese día de la semana.
 */
export const listarProgramaciones = async ({ estado, ruta_id, vehiculo_id, conductor_id, turno_id, fecha } = {}) => {
  const condiciones = [];
  const parametros = [];
  const agregar = (valor, condicion) => {
    parametros.push(valor);
    condiciones.push(condicion(`$${parametros.length}`));
  };

  if (estado && estado !== 'todas') agregar(estado, (p) => `d.estado = ${p}`);
  if (ruta_id) agregar(ruta_id, (p) => `d.ruta_id = ${p}`);
  if (vehiculo_id) agregar(vehiculo_id, (p) => `d.vehiculo_id = ${p}`);
  if (conductor_id) agregar(conductor_id, (p) => `d.conductor_id = ${p}`);
  if (turno_id) agregar(turno_id, (p) => `d.turno_id = ${p}`);
  if (fecha) {
    agregar(
      fecha,
      (p) => `${p}::date BETWEEN d.fecha_inicio AND d.fecha_fin AND EXTRACT(ISODOW FROM ${p}::date)::SMALLINT = ANY (d.dias_semana)`
    );
  }

  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const { rows } = await query(
    `SELECT ${COLUMNAS_DETALLE} ${FROM_DETALLE} ${donde} ORDER BY d.fecha_inicio, d.hora_inicio, d.programacion_id`,
    parametros
  );
  return rows;
};

export const obtenerProgramacionPorId = async (id, cliente = { query }) => {
  const { rows } = await cliente.query(`SELECT ${COLUMNAS_DETALLE} ${FROM_DETALLE} WHERE d.programacion_id = $1`, [id]);
  return rows[0] || null;
};

/**
 * Carga la ruta, el vehículo, el conductor y el turno, y revisa RF-20:
 * - vehículo activo y no en mantenimiento ni fuera de servicio,
 * - conductor activo,
 * - ruta activa y con trazado,
 * - turno activo.
 * Con bloquear, el vehículo y el conductor quedan con FOR UPDATE hasta el COMMIT: si dos
 * personas programan el mismo camión al mismo tiempo, la segunda espera y ve el conflicto.
 * revisar dice qué recursos se validan (al editar, solo los que cambian).
 * Devuelve { recursos, inexistentes, motivos }.
 */
const revisarRecursos = async (cliente, ids, { bloquear = false, revisar = ['ruta', 'vehiculo', 'conductor', 'turno'] } = {}) => {
  const bloqueo = bloquear ? 'FOR UPDATE' : '';
  const compartido = bloquear ? 'FOR SHARE' : '';

  // Una consulta tras otra: un mismo cliente de pg no puede ejecutar dos a la vez (pg 9 lo prohíbe) y
  // el orden fijo (ruta, vehículo, conductor, turno) evita bloqueos cruzados entre dos transacciones.
  const primera = async (sql, valores) => (await cliente.query(sql, valores)).rows[0] || null;
  const ruta = await primera(`SELECT id, nombre, estado, (trazado IS NOT NULL) AS tiene_trazado FROM rutas WHERE id = $1 ${compartido}`, [ids.ruta_id]);
  const vehiculo = await primera(`SELECT id, placa, estado, activo FROM vehiculos WHERE id = $1 ${bloqueo}`, [ids.vehiculo_id]);
  const conductor = await primera(`SELECT id, nombres || ' ' || apellidos AS nombre, estado FROM conductores WHERE id = $1 ${bloqueo}`, [ids.conductor_id]);
  const turno = await primera(`SELECT id, nombre, activo FROM turnos WHERE id = $1 ${compartido}`, [ids.turno_id]);

  const recursos = { ruta, vehiculo, conductor, turno };
  const inexistentes = [];
  const motivos = [];

  if (!ruta) inexistentes.push({ campo: 'ruta_id', mensaje: `No existe una ruta con identificador ${ids.ruta_id}.` });
  if (!vehiculo) inexistentes.push({ campo: 'vehiculo_id', mensaje: `No existe un vehículo con identificador ${ids.vehiculo_id}.` });
  if (!conductor) inexistentes.push({ campo: 'conductor_id', mensaje: `No existe un conductor con identificador ${ids.conductor_id}.` });
  if (!turno) inexistentes.push({ campo: 'turno_id', mensaje: `No existe un turno con identificador ${ids.turno_id}.` });

  if (vehiculo && revisar.includes('vehiculo')) {
    if (!vehiculo.activo) {
      motivos.push({ campo: 'vehiculo_id', mensaje: `El vehículo ${vehiculo.placa} está desactivado y no se puede programar.` });
    } else if (vehiculo.estado === 'mantenimiento') {
      motivos.push({ campo: 'vehiculo_id', mensaje: `El vehículo ${vehiculo.placa} está en mantenimiento y no se puede programar.` });
    } else if (vehiculo.estado === 'fuera_de_servicio') {
      motivos.push({ campo: 'vehiculo_id', mensaje: `El vehículo ${vehiculo.placa} está fuera de servicio y no se puede programar.` });
    }
  }

  if (conductor && revisar.includes('conductor') && conductor.estado !== 'activo') {
    motivos.push({ campo: 'conductor_id', mensaje: `El conductor ${conductor.nombre} está inactivo y no se puede programar.` });
  }

  if (ruta && revisar.includes('ruta')) {
    if (ruta.estado !== 'activa') {
      motivos.push({ campo: 'ruta_id', mensaje: `La ruta "${ruta.nombre}" está suspendida y no se puede programar.` });
    } else if (!ruta.tiene_trazado) {
      motivos.push({ campo: 'ruta_id', mensaje: `La ruta "${ruta.nombre}" todavía no tiene trazado. Dibújala en el mapa antes de programarla.` });
    }
  }

  if (turno && revisar.includes('turno') && !turno.activo) {
    motivos.push({ campo: 'turno_id', mensaje: `El turno "${turno.nombre}" está desactivado y no se puede usar en programaciones.` });
  }

  return { recursos, inexistentes, motivos };
};

/** Convierte el resultado de revisarRecursos en el error que corresponde. */
const exigirRecursosValidos = ({ inexistentes, motivos }) => {
  if (inexistentes.length) {
    throw new ErrorProgramacion('REFERENCIA_INEXISTENTE', inexistentes[0].mensaje, { motivos: inexistentes });
  }
  if (motivos.length) {
    throw new ErrorProgramacion('RECURSO_NO_DISPONIBLE', motivos[0].mensaje, { motivos });
  }
};

const textoConflicto = (c) => {
  const quien = c.tipo === 'vehiculo' ? `El vehículo ${c.placa}` : `El conductor ${c.conductor}`;
  return (
    `${quien} ya está programado en la ruta "${c.ruta}" (turno ${c.turno}, ${c.hora_inicio} a ${c.hora_fin}) ` +
    `del ${c.fecha_inicio} al ${c.fecha_fin}. Se cruzan los ${nombrarDias(c.dias_en_comun)} entre ${c.cruce_desde} y ${c.cruce_hasta}.`
  );
};

/**
 * Busca otras programaciones vigentes del mismo vehículo o conductor que se crucen en
 * fechas, en al menos un día de la semana y en el horario del turno (RF-21).
 * Usa fn_conflictos_programacion de la migración 13 y completa cada caso con sus datos.
 */
const buscarConflictos = async (cliente, datos, ignorarId = null) => {
  const { rows } = await cliente.query(
    `SELECT c.tipo_conflicto AS tipo, ${COLUMNAS_DETALLE}
       FROM fn_conflictos_programacion($1, $2, $3, $4::date, $5::date, $6::smallint[], $7) c
       JOIN v_programaciones_detalle d ON d.programacion_id = c.programacion_id
       JOIN programaciones p ON p.id = d.programacion_id
      ORDER BY c.tipo_conflicto DESC, d.fecha_inicio, d.programacion_id`,
    [datos.vehiculo_id, datos.conductor_id, datos.turno_id, datos.fecha_inicio, datos.fecha_fin, datos.dias_semana, ignorarId]
  );

  return (
    rows
      .map((fila) => {
        const { id, ...resto } = fila;
        return {
          ...resto,
          programacion_id: id,
          dias_en_comun: fila.dias_semana.filter((dia) => datos.dias_semana.includes(dia)),
          cruce_desde: fila.fecha_inicio > datos.fecha_inicio ? fila.fecha_inicio : datos.fecha_inicio,
          cruce_hasta: fila.fecha_fin < datos.fecha_fin ? fila.fecha_fin : datos.fecha_fin,
        };
      })
      // La función de la base solo mira que los rangos se toquen y que haya un día de la semana en común.
      // Si ese día no cae entre las fechas que comparten (por ejemplo, las dos tienen los lunes pero solo
      // se cruzan un martes y un miércoles), no hay conflicto real.
      .filter((c) => algunDiaEnRango(c.cruce_desde, c.cruce_hasta, c.dias_en_comun))
      .map((conflicto) => ({ ...conflicto, mensaje: textoConflicto(conflicto) }))
  );
};

const exigirSinConflictos = (conflictos) => {
  if (!conflictos.length) return;
  const extra = conflictos.length > 1 ? ` Hay ${conflictos.length} conflictos en total.` : '';
  throw new ErrorProgramacion('CONFLICTO', `${conflictos[0].mensaje}${extra}`, { conflictos });
};

const guardarDias = async (cliente, programacionId, dias) => {
  await cliente.query('DELETE FROM programacion_dias WHERE programacion_id = $1', [programacionId]);
  await cliente.query(
    'INSERT INTO programacion_dias (programacion_id, dia_semana) SELECT $1, UNNEST($2::smallint[])',
    [programacionId, dias]
  );
};

/**
 * Programa una ruta con vehículo, conductor, turno, fechas y días (RF-19).
 * Todo en una transacción: valida RF-20, revisa conflictos RF-21 y guarda la programación con sus días.
 */
export const crearProgramacion = async (datos) =>
  enTransaccion(async (cliente) => {
    exigirRecursosValidos(await revisarRecursos(cliente, datos, { bloquear: true }));
    exigirSinConflictos(await buscarConflictos(cliente, datos));

    const { rows } = await cliente.query(
      `INSERT INTO programaciones (ruta_id, vehiculo_id, conductor_id, turno_id, fecha_inicio, fecha_fin, estado)
       VALUES ($1, $2, $3, $4, $5, $6, 'programada') RETURNING id`,
      [datos.ruta_id, datos.vehiculo_id, datos.conductor_id, datos.turno_id, datos.fecha_inicio, datos.fecha_fin]
    );
    const id = rows[0].id;
    await guardarDias(cliente, id, datos.dias_semana);
    return obtenerProgramacionPorId(id, cliente);
  });

/** Carga la programación con sus días y la bloquea hasta el final de la transacción. */
const cargarParaCambio = async (cliente, id) => {
  const { rows } = await cliente.query(
    `SELECT p.id, p.ruta_id, p.vehiculo_id, p.conductor_id, p.turno_id, p.estado,
            TO_CHAR(p.fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
            TO_CHAR(p.fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
            COALESCE((SELECT ARRAY_AGG(dia_semana ORDER BY dia_semana) FROM programacion_dias WHERE programacion_id = p.id), ARRAY[]::SMALLINT[]) AS dias_semana
       FROM programaciones p WHERE p.id = $1 FOR UPDATE`,
    [id]
  );
  return rows[0] || null;
};

const RECURSO_POR_CAMPO = { ruta_id: 'ruta', vehiculo_id: 'vehiculo', conductor_id: 'conductor', turno_id: 'turno' };
const CAMPOS_QUE_CRUZAN = ['vehiculo_id', 'conductor_id', 'turno_id', 'fecha_inicio', 'fecha_fin', 'dias_semana'];
const CAMPOS_DE_CALENDARIO = ['fecha_inicio', 'fecha_fin', 'dias_semana'];

const igual = (a, b) => (Array.isArray(a) ? JSON.stringify(a) === JSON.stringify(b) : a === b);

/**
 * Edita una programación vigente (RF-19). Valida RF-20 sobre lo que cambia (los cuatro recursos si cambian
 * las fechas o los días) y vuelve a revisar conflictos si cambian el vehículo, el conductor, el turno, las fechas o los días.
 * Devuelve null si no existe.
 */
export const actualizarProgramacion = async (id, cambios) =>
  enTransaccion(async (cliente) => {
    const actual = await cargarParaCambio(cliente, id);
    if (!actual) return null;

    if (actual.estado !== 'programada') {
      throw new ErrorProgramacion(
        'NO_EDITABLE',
        `Esta programación está ${actual.estado} y solo se pueden editar las que están programadas. Para usarla de nuevo, cámbiala primero a programada.`
      );
    }

    const final = { ...actual };
    const cambiados = [];
    for (const [campo, valor] of Object.entries(cambios)) {
      if (valor === undefined || !(campo in actual) || igual(actual[campo], valor)) continue;
      final[campo] = valor;
      cambiados.push(campo);
    }
    if (!cambiados.length) return obtenerProgramacionPorId(id, cliente);

    const problema = revisarFechasYDias(final);
    if (problema) throw new ErrorProgramacion('DATOS_INVALIDOS', problema.mensaje, { campo: problema.campo });

    // Si cambian las fechas o los días se programan servicios nuevos: se revisan los cuatro recursos,
    // igual que al crear. Si no, solo los que cambian (RF-20).
    const cambiaCalendario = cambiados.some((campo) => CAMPOS_DE_CALENDARIO.includes(campo));
    const revisar = cambiaCalendario
      ? undefined
      : cambiados.map((campo) => RECURSO_POR_CAMPO[campo]).filter(Boolean);
    exigirRecursosValidos(await revisarRecursos(cliente, final, { bloquear: true, revisar }));

    if (cambiados.some((campo) => CAMPOS_QUE_CRUZAN.includes(campo))) {
      exigirSinConflictos(await buscarConflictos(cliente, final, id));
    }

    await cliente.query(
      `UPDATE programaciones
          SET ruta_id = $1, vehiculo_id = $2, conductor_id = $3, turno_id = $4, fecha_inicio = $5, fecha_fin = $6
        WHERE id = $7`,
      [final.ruta_id, final.vehiculo_id, final.conductor_id, final.turno_id, final.fecha_inicio, final.fecha_fin, id]
    );
    if (cambiados.includes('dias_semana')) await guardarDias(cliente, id, final.dias_semana);

    return obtenerProgramacionPorId(id, cliente);
  });

/**
 * Cancela, desactiva o vuelve a programar (RF-19). Nunca borra: el historial de posiciones
 * sigue apuntando a la programación. Volver a "programada" repite RF-20 y RF-21.
 * Devuelve { programacion, anterior } o null si no existe.
 */
export const cambiarEstadoProgramacion = async (id, estado) =>
  enTransaccion(async (cliente) => {
    const actual = await cargarParaCambio(cliente, id);
    if (!actual) return null;

    if (estado === 'programada' && actual.estado !== 'programada') {
      exigirRecursosValidos(await revisarRecursos(cliente, actual, { bloquear: true }));
      exigirSinConflictos(await buscarConflictos(cliente, actual, id));
    }

    if (actual.estado !== estado) {
      await cliente.query('UPDATE programaciones SET estado = $1 WHERE id = $2', [estado, id]);
    }
    return { programacion: await obtenerProgramacionPorId(id, cliente), anterior: actual.estado };
  });

/**
 * Revisa una programación sin guardarla: sirve para que la pantalla advierta los
 * problemas antes de pulsar "Guardar". ignorar_id se usa al editar.
 */
export const verificarProgramacion = async ({ ignorar_id = null, ...datos }) =>
  enTransaccion(async (cliente) => {
    const { inexistentes, motivos } = await revisarRecursos(cliente, datos);
    const conflictos = inexistentes.length ? [] : await buscarConflictos(cliente, datos, ignorar_id);
    const problemas = [...inexistentes, ...motivos];
    return {
      se_puede_programar: problemas.length === 0 && conflictos.length === 0,
      problemas,
      conflictos,
    };
  });
