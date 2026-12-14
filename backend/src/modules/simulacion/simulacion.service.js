import { query } from '../../config/db.js';
import { registrarPosicion } from '../posiciones/posiciones.service.js';
import {
  INTERVALO_SIMULACION_MS,
  MAX_CAMIONES_SIMULTANEOS,
} from './simulacion.schema.js';
import {
  avanzarSobreTrazado,
  longitudTrazadoMetros,
  metrosPorTick,
} from './geometria.js';

// Estado en memoria por vehiculo_id. No almacena datos personales de conductores (RNF-19).
const simulacionesActivas = new Map();

const resumirSimulacion = (sim) => ({
  vehiculo_id: sim.vehiculo_id,
  placa: sim.placa,
  numero_interno: sim.numero_interno,
  programacion_id: sim.programacion_id,
  ruta_id: sim.ruta_id,
  ruta: sim.ruta,
  velocidad_kmh: sim.velocidad_kmh,
  bucle: sim.bucle,
  longitud_total_m: sim.longitud_total_m,
  distancia_recorrida_m: sim.distancia_recorrida_m,
  distancia_restante_m: sim.distancia_restante_m,
  progreso_porcentaje: sim.progreso_porcentaje,
  completado: sim.completado,
  ultima_posicion: sim.ultima_posicion,
  pasos: sim.pasos,
  iniciado_en: sim.iniciado_en,
});

const limpiarSimulacion = (vehiculoId) => {
  const sim = simulacionesActivas.get(vehiculoId);
  if (!sim) return null;
  if (sim.timer) clearInterval(sim.timer);
  simulacionesActivas.delete(vehiculoId);
  return sim;
};

const validarTrazado = (trazado) =>
  Array.isArray(trazado) &&
  trazado.length >= 2 &&
  trazado.every(
    (punto) =>
      Array.isArray(punto) &&
      punto.length >= 2 &&
      Number.isFinite(Number(punto[0])) &&
      Number.isFinite(Number(punto[1]))
  );

// Consulta solo datos operativos (vehículo, programación y ruta). Nunca consulta conductores (RNF-19).
const CONSULTA_BASE_SERVICIO = `
  SELECT p.id             AS programacion_id,
         p.estado         AS programacion_estado,
         p.vehiculo_id,
         v.placa,
         v.numero_interno,
         v.activo         AS vehiculo_activo,
         r.id             AS ruta_id,
         r.nombre         AS ruta,
         r.estado         AS ruta_estado,
         r.trazado
    FROM programaciones p
    JOIN vehiculos v ON v.id = p.vehiculo_id
    JOIN rutas     r ON r.id = p.ruta_id
`;

const cargarServiciosObjetivo = async (objetivos, velocidadGeneral) => {
  if (!objetivos) {
    const cuposDisponibles = MAX_CAMIONES_SIMULTANEOS - simulacionesActivas.size;
    if (cuposDisponibles <= 0) {
      return { error: 'LIMITE_CAMIONES' };
    }

    const vehiculosEnUso = [...simulacionesActivas.keys()];
    const { rows } = await query(
      `${CONSULTA_BASE_SERVICIO}
        WHERE p.estado = 'programada'
          AND v.activo = TRUE
          AND r.estado = 'activa'
          AND r.trazado IS NOT NULL
          AND jsonb_typeof(r.trazado) = 'array'
          AND jsonb_array_length(r.trazado) >= 2
          AND NOT (p.vehiculo_id = ANY($1::int[]))
        ORDER BY p.id ASC
        LIMIT $2`,
      [vehiculosEnUso, cuposDisponibles]
    );

    if (rows.length === 0) {
      return { error: 'SIN_SERVICIOS_DISPONIBLES' };
    }

    return {
      servicios: rows.map((fila) => ({
        ...fila,
        velocidad_kmh: velocidadGeneral,
      })),
    };
  }

  if (simulacionesActivas.size + objetivos.length > MAX_CAMIONES_SIMULTANEOS) {
    return { error: 'LIMITE_CAMIONES' };
  }

  const ids = objetivos.map((o) => o.programacion_id);
  const { rows } = await query(
    `${CONSULTA_BASE_SERVICIO}
      WHERE p.id = ANY($1::int[])
      ORDER BY p.id ASC`,
    [ids]
  );

  const porId = new Map(rows.map((fila) => [fila.programacion_id, fila]));
  const vehiculosSolicitados = new Set();
  const servicios = [];

  for (const objetivo of objetivos) {
    const fila = porId.get(objetivo.programacion_id);
    if (!fila) {
      return {
        error: 'PROGRAMACION_NO_ENCONTRADA',
        detalle: objetivo.programacion_id,
      };
    }

    if (fila.programacion_estado !== 'programada') {
      return {
        error: 'PROGRAMACION_NO_ACTIVA',
        detalle: `La programación ${fila.programacion_id} tiene estado "${fila.programacion_estado}".`,
      };
    }

    if (!fila.vehiculo_activo) {
      return {
        error: 'VEHICULO_INACTIVO',
        detalle: `El vehículo ${fila.placa} está desactivado.`,
      };
    }

    if (fila.ruta_estado !== 'activa' || !validarTrazado(fila.trazado)) {
      return {
        error: 'RUTA_SIN_TRAZADO',
        detalle: `La ruta "${fila.ruta}" no está activa o no tiene un trazado válido de al menos 2 puntos.`,
      };
    }

    if (simulacionesActivas.has(fila.vehiculo_id) || vehiculosSolicitados.has(fila.vehiculo_id)) {
      return {
        error: 'CAMION_YA_SIMULANDO',
        detalle: `El vehículo ${fila.placa} (id ${fila.vehiculo_id}) ya tiene una simulación activa.`,
      };
    }

    vehiculosSolicitados.add(fila.vehiculo_id);
    servicios.push({
      ...fila,
      velocidad_kmh: objetivo.velocidad_kmh,
    });
  }

  return { servicios };
};

const ejecutarPasoSimulacion = async (sim, registrarFn, intervaloMs) => {
  if (sim.enTick || !simulacionesActivas.has(sim.vehiculo_id)) return;
  sim.enTick = true;

  try {
    const siguienteDistancia =
      sim.distancia_recorrida_m + metrosPorTick(sim.velocidad_kmh, intervaloMs);
    const estadoPunto = avanzarSobreTrazado(sim.trazado, siguienteDistancia, {
      bucle: sim.bucle,
    });

    await registrarFn({
      vehiculo_id: sim.vehiculo_id,
      programacion_id: sim.programacion_id,
      latitud: estadoPunto.latitud,
      longitud: estadoPunto.longitud,
      velocidad_kmh: sim.velocidad_kmh,
      registrado_en: new Date().toISOString(),
    });

    sim.distancia_recorrida_m = estadoPunto.distanciaRecorridaMetros;
    sim.distancia_restante_m = estadoPunto.distanciaRestanteMetros;
    sim.progreso_porcentaje = estadoPunto.progresoPorcentaje;
    sim.completado = estadoPunto.completado;
    sim.ultima_posicion = {
      latitud: estadoPunto.latitud,
      longitud: estadoPunto.longitud,
    };
    sim.pasos += 1;

    if (estadoPunto.completado && !sim.bucle) {
      limpiarSimulacion(sim.vehiculo_id);
    }
  } catch (error) {
    console.error(
      `Error en tick de simulación del vehículo ${sim.placa} (id ${sim.vehiculo_id}):`,
      error.message
    );
  } finally {
    sim.enTick = false;
  }
};

/**
 * Inicia la simulación de 1 o hasta 2 servicios programados (RF-26, RF-27).
 * Registra la posición inicial de inmediato y luego avanza cada 5 segundos.
 */
// Cola de inicios: si llegan dos POST /iniciar a la vez (doble clic), el segundo espera a que termine
// el primero. Así ve los camiones que el primero ya puso en marcha y no se pasa del límite de 2
// ni deja temporizadores duplicados que /detener no alcanza.
let colaDeInicio = Promise.resolve();

export const iniciarSimulacion = (opciones, dependencias) => {
  const turno = colaDeInicio.then(() => iniciarSimulacionSinCola(opciones, dependencias));
  colaDeInicio = turno.catch(() => {});
  return turno;
};

const iniciarSimulacionSinCola = async (
  { objetivos = null, velocidad_kmh, bucle = false } = {},
  {
    intervaloMs = INTERVALO_SIMULACION_MS,
    registrarFn = registrarPosicion,
  } = {}
) => {
  const carga = await cargarServiciosObjetivo(objetivos, velocidad_kmh);
  if (carga.error) return carga;

  const iniciadas = [];
  const vehiculosIniciados = [];

  try {
  for (const srv of carga.servicios) {
    const trazado = srv.trazado.map(([lat, lng]) => [Number(lat), Number(lng)]);
    const longitudTotal = Number(longitudTrazadoMetros(trazado).toFixed(2));
    const puntoInicial = avanzarSobreTrazado(trazado, 0, { bucle });

    await registrarFn({
      vehiculo_id: srv.vehiculo_id,
      programacion_id: srv.programacion_id,
      latitud: puntoInicial.latitud,
      longitud: puntoInicial.longitud,
      velocidad_kmh: srv.velocidad_kmh,
      registrado_en: new Date().toISOString(),
    });

    const sim = {
      vehiculo_id: srv.vehiculo_id,
      placa: srv.placa,
      numero_interno: srv.numero_interno,
      programacion_id: srv.programacion_id,
      ruta_id: srv.ruta_id,
      ruta: srv.ruta,
      velocidad_kmh: srv.velocidad_kmh,
      bucle,
      trazado,
      longitud_total_m: longitudTotal,
      distancia_recorrida_m: 0,
      distancia_restante_m: longitudTotal,
      progreso_porcentaje: 0,
      completado: false,
      ultima_posicion: {
        latitud: puntoInicial.latitud,
        longitud: puntoInicial.longitud,
      },
      pasos: 1,
      iniciado_en: new Date().toISOString(),
      enTick: false,
      timer: null,
    };

    const timer = setInterval(() => {
      void ejecutarPasoSimulacion(sim, registrarFn, intervaloMs);
    }, intervaloMs);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
    sim.timer = timer;

    simulacionesActivas.set(sim.vehiculo_id, sim);
    vehiculosIniciados.push(sim.vehiculo_id);
    iniciadas.push(resumirSimulacion(sim));
  }
  } catch (error) {
    // Si falla el 2.º camión, se detiene también el 1.º: o arrancan todos o ninguno.
    vehiculosIniciados.forEach(limpiarSimulacion);
    throw error;
  }

  return {
    datos: {
      iniciadas,
      activas: [...simulacionesActivas.values()].map(resumirSimulacion),
      intervalo_ms: intervaloMs,
    },
  };
};

/**
 * Detiene una simulación específica (por programacion_id o vehiculo_id) o todas.
 */
export const detenerSimulacion = ({ programacion_id, vehiculo_id } = {}) => {
  if (vehiculo_id !== undefined) {
    const detenida = limpiarSimulacion(vehiculo_id);
    if (!detenida) return { error: 'SIMULACION_NO_ACTIVA' };
    return {
      datos: {
        detenidas: [resumirSimulacion(detenida)],
        activas: [...simulacionesActivas.values()].map(resumirSimulacion),
      },
    };
  }

  if (programacion_id !== undefined) {
    const encontrada = [...simulacionesActivas.values()].find(
      (s) => s.programacion_id === programacion_id
    );
    if (!encontrada) return { error: 'SIMULACION_NO_ACTIVA' };
    limpiarSimulacion(encontrada.vehiculo_id);
    return {
      datos: {
        detenidas: [resumirSimulacion(encontrada)],
        activas: [...simulacionesActivas.values()].map(resumirSimulacion),
      },
    };
  }

  const detenidas = [...simulacionesActivas.keys()]
    .map((id) => resumirSimulacion(limpiarSimulacion(id)));

  return {
    datos: {
      detenidas,
      activas: [],
    },
  };
};

/**
 * Devuelve el estado actual de las simulaciones activas en memoria.
 */
export const obtenerEstadoSimulacion = () => ({
  activas: [...simulacionesActivas.values()].map(resumirSimulacion),
  total_activas: simulacionesActivas.size,
  maximo_simultaneos: MAX_CAMIONES_SIMULTANEOS,
  intervalo_ms: INTERVALO_SIMULACION_MS,
});

/**
 * Utilidad para limpiar timers en pruebas automatizadas o cierre del proceso.
 */
export const detenerTodasLasSimulaciones = () => {
  for (const id of [...simulacionesActivas.keys()]) {
    limpiarSimulacion(id);
  }
};
