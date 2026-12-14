import { apiFetch } from './client.js';

/*
 * Contrato con el backend (backend/src/routes):
 *   POST /api/auth/login            body: { correo, contrasena }
 *     200 -> { mensaje, token, usuario: { id, nombre, correo, rol } }
 *     401 -> { error, mensaje }
 *   GET  /api/admin/dashboard-resumen   (Authorization: Bearer <token>, solo rol admin)
 *     200 -> { mensaje, datos: { ...columnas de fn_dashboard_resumen() } }
 *   GET  /api/admin/servicios-hoy       (mismo Bearer; solo rol admin; filtros opcionales: zona, comuna_id, estado)
 *     200 -> { datos: [ { id, ruta_id, ruta, sector, zona, comuna, vehiculo, conductor,
 *                         hora_inicio, hora_fin, estado: 'en_curso'|'programada'|'conflicto' } ] }
 *   GET  /api/admin/programaciones      (mismo Bearer; filtros: fecha=AAAA-MM-DD, ruta_id, conductor_id,
 *                                        vehiculo_id, estado=programada|cancelada|inactiva|todas)
 *     200 -> { datos: [ { id, estado, fecha_inicio, fecha_fin, dias_semana, ruta_id, ruta, vehiculo_id, placa,
 *                         conductor_id, conductor, turno_id, turno, hora_inicio, hora_fin } ] }
 *     Con fecha, solo trae las programaciones que se ejecutan ese día (vigentes y con ese día de la semana).
 *   GET  /api/admin/simulacion/estado   (mismo Bearer; solo rol admin)
 *     200 -> { datos: { activas: [...], total_activas, maximo_simultaneos, intervalo_ms } }
 */

export const ENDPOINTS = {
  LOGIN: '/api/auth/login',
  RESUMEN: '/api/admin/dashboard-resumen',
  SERVICIOS_HOY: '/api/admin/servicios-hoy',
  PROGRAMACIONES: '/api/admin/programaciones',
  SIMULACION_ESTADO: '/api/admin/simulacion/estado',
};

export function login(correo, contrasena) {
  return apiFetch(ENDPOINTS.LOGIN, { method: 'POST', body: { correo, contrasena }, auth: false });
}

export function getResumen() {
  return apiFetch(ENDPOINTS.RESUMEN);
}

export function getServiciosHoy() {
  return apiFetch(ENDPOINTS.SERVICIOS_HOY);
}

/**
 * Servicios de un día para la tabla del dashboard (RF-23, RF-24).
 * filtros: { fecha, ruta_id, conductor_id, vehiculo_id, estado }; los vacíos no se envían.
 */
export function getServiciosDelDia(filtros = {}) {
  const params = new URLSearchParams();
  Object.entries(filtros).forEach(([clave, valor]) => {
    if (valor !== undefined && valor !== null && String(valor) !== '') params.set(clave, String(valor));
  });
  const texto = params.toString();
  return apiFetch(texto ? `${ENDPOINTS.PROGRAMACIONES}?${texto}` : ENDPOINTS.PROGRAMACIONES);
}

/** Cuántos camiones se están simulando ahora (panel «Simulación de Flota en Vivo»). */
export function getEstadoSimulacion() {
  return apiFetch(ENDPOINTS.SIMULACION_ESTADO);
}
