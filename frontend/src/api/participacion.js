import { apiFetch } from './client.js';
import { conFiltros } from './publico.js';

/*
 * Moderación del panel ciudadano (solo administrador): /api/admin/participacion
 *   GET   /denuncias?estado=&oculta=&q=&pagina=      PATCH /denuncias/:id { estado?, respuesta?, oculta? }
 *   GET   /denuncias/:id/historial
 *   GET   /publicaciones?oculta=&pagina=             PATCH /publicaciones/:id { oculta }
 *   GET   /comentarios?oculta=&pagina=               PATCH /comentarios/:id { oculta }
 *   GET   /jornadas   POST /jornadas   PUT /jornadas/:id   DELETE /jornadas/:id
 *   GET   /ciudadanos?q=&activo=&pagina=             PATCH /ciudadanos/:id { activo }
 */
const BASE = '/api/admin/participacion';

export const listarDenunciasAdmin = (filtros) => apiFetch(conFiltros(`${BASE}/denuncias`, filtros));
export const historialDenunciaAdmin = (id) => apiFetch(`${BASE}/denuncias/${id}/historial`);
export const actualizarDenunciaAdmin = (id, cambios) =>
  apiFetch(`${BASE}/denuncias/${id}`, { method: 'PATCH', body: cambios });

export const listarPublicacionesAdmin = (filtros) => apiFetch(conFiltros(`${BASE}/publicaciones`, filtros));
export const ocultarPublicacionAdmin = (id, oculta) =>
  apiFetch(`${BASE}/publicaciones/${id}`, { method: 'PATCH', body: { oculta } });
export const listarComentariosAdmin = (filtros) => apiFetch(conFiltros(`${BASE}/comentarios`, filtros));
export const ocultarComentarioAdmin = (id, oculta) =>
  apiFetch(`${BASE}/comentarios/${id}`, { method: 'PATCH', body: { oculta } });

export const listarJornadasAdmin = () => apiFetch(`${BASE}/jornadas`);
export const crearJornadaAdmin = (datos) => apiFetch(`${BASE}/jornadas`, { method: 'POST', body: datos });
export const editarJornadaAdmin = (id, datos) => apiFetch(`${BASE}/jornadas/${id}`, { method: 'PUT', body: datos });
export const eliminarJornadaAdmin = (id) => apiFetch(`${BASE}/jornadas/${id}`, { method: 'DELETE' });

export const listarCiudadanosAdmin = (filtros) => apiFetch(conFiltros(`${BASE}/ciudadanos`, filtros));
export const cambiarActivoCiudadanoAdmin = (id, activo) =>
  apiFetch(`${BASE}/ciudadanos/${id}`, { method: 'PATCH', body: { activo } });
