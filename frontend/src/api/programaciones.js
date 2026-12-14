import { apiFetch } from './client.js';

/*
 * API de programaciones (ECO-24, backend/src/modules/programaciones/). Solo administrador.
 *
 *   GET    /api/admin/programaciones?estado=programada|cancelada|inactiva|todas
 *            &ruta_id &vehiculo_id &conductor_id &turno_id &fecha=AAAA-MM-DD
 *            200 -> { datos: [programacion, ...] }
 *   POST   /api/admin/programaciones                201 -> { mensaje, datos }
 *   POST   /api/admin/programaciones/verificar      200 -> { mensaje, datos: { se_puede_programar, problemas, conflictos } }
 *   PUT    /api/admin/programaciones/:id            200 -> { mensaje, datos }
 *   PATCH  /api/admin/programaciones/:id/estado     { estado }  200 -> { mensaje, datos }
 *
 *   Cuerpo: { ruta_id, vehiculo_id, conductor_id, turno_id, fecha_inicio, fecha_fin, dias_semana: [1..7] }
 *   (1 = lunes ... 7 = domingo). Para verificar una edición se agrega ignorar_id.
 *
 *   Errores: 400 -> datos inválidos o inexistentes { mensaje, detalles | motivos }
 *            422 -> recurso no disponible (RF-20) { mensaje, campo, motivos: [{ campo, mensaje }] }
 *            409 -> conflicto (RF-21) { mensaje, campo, conflictos: [{ tipo, mensaje, ... }] }
 *
 *   programacion = { id, estado, fecha_inicio, fecha_fin, dias_semana, ruta_id, ruta, ruta_con_trazado,
 *                    vehiculo_id, placa, conductor_id, conductor, turno_id, turno, hora_inicio, hora_fin, creado_en }
 */

const BASE = '/api/admin/programaciones';

export const ESTADOS_PROGRAMACION = ['programada', 'cancelada', 'inactiva'];

// Arma ?clave=valor solo con los filtros que tienen valor.
function conFiltros(filtros = {}) {
  const params = new URLSearchParams();
  Object.entries(filtros).forEach(([clave, valor]) => {
    if (valor !== undefined && valor !== null && String(valor).trim() !== '') params.set(clave, String(valor).trim());
  });
  const texto = params.toString();
  return texto ? `${BASE}?${texto}` : BASE;
}

export async function listarProgramaciones(filtros) {
  const respuesta = await apiFetch(conFiltros(filtros));
  return respuesta?.datos ?? [];
}

/** Revisa sin guardar (RF-20, RF-21). Devuelve { se_puede_programar, problemas, conflictos }. */
export async function verificarProgramacion(datos) {
  const respuesta = await apiFetch(`${BASE}/verificar`, { method: 'POST', body: datos });
  return respuesta?.datos ?? { se_puede_programar: false, problemas: [], conflictos: [] };
}

export function crearProgramacion(datos) {
  return apiFetch(BASE, { method: 'POST', body: datos });
}

export function actualizarProgramacion(id, datos) {
  return apiFetch(`${BASE}/${id}`, { method: 'PUT', body: datos });
}

/** estado: 'programada' (volver a activar), 'cancelada' o 'inactiva'. Nunca borra. */
export function cambiarEstadoProgramacion(id, estado) {
  return apiFetch(`${BASE}/${id}/estado`, { method: 'PATCH', body: { estado } });
}
