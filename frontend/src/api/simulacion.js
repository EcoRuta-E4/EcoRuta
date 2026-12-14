import { apiFetch } from './client.js';

/*
 * Simulación de camiones y posiciones (ECO-27, backend/src/modules/simulacion/ y posiciones/).
 * Solo administrador: apiFetch envía el token (ecoruta_token).
 *
 *   GET  /api/admin/simulacion/estado
 *          200 -> { datos: { activas: [sim, ...], total_activas, maximo_simultaneos, intervalo_ms } }
 *   POST /api/admin/simulacion/iniciar   { programacion_ids?: [id, id], velocidad_kmh?, bucle? }
 *          ({} inicia hasta 2 servicios programados disponibles)
 *          200 -> { mensaje, datos: { iniciadas, activas, intervalo_ms } }
 *          404 / 409 -> { error, mensaje }  (sin servicios, límite de 2, ruta sin trazado, ...)
 *   POST /api/admin/simulacion/detener   { vehiculo_id? } ({} detiene todos)
 *          200 -> { mensaje, datos: { detenidas, activas } }
 *   GET  /api/admin/posiciones/ultimas?minutos=
 *          200 -> { datos: [{ vehiculo_id, placa, numero_interno, vehiculo_estado, programacion_id,
 *                             ruta_id, ruta, latitud, longitud, registrado_en }, ...] }
 *
 *   sim = { vehiculo_id, placa, programacion_id, ruta_id, ruta, velocidad_kmh, bucle,
 *           longitud_total_m, distancia_recorrida_m, distancia_restante_m, progreso_porcentaje,
 *           completado, ultima_posicion: { latitud, longitud }, pasos, iniciado_en }
 */

const BASE = '/api/admin/simulacion';

export async function estadoSimulacion() {
  const respuesta = await apiFetch(`${BASE}/estado`);
  return respuesta?.datos ?? { activas: [], total_activas: 0, maximo_simultaneos: 2, intervalo_ms: 5000 };
}

export function iniciarSimulacion(datos = {}) {
  return apiFetch(`${BASE}/iniciar`, { method: 'POST', body: datos });
}

/** Sin vehiculoId detiene todos los camiones simulados. */
export function detenerSimulacion(vehiculoId) {
  return apiFetch(`${BASE}/detener`, { method: 'POST', body: vehiculoId ? { vehiculo_id: vehiculoId } : {} });
}

/** Última posición de cada camión. minutos limita a las recibidas en ese tiempo. */
export async function ultimasPosiciones(minutos) {
  const respuesta = await apiFetch(`/api/admin/posiciones/ultimas${minutos ? `?minutos=${minutos}` : ''}`);
  return respuesta?.datos ?? [];
}
