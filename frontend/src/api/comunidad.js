import { apiFetch } from './client.js';
import { conFiltros } from './publico.js';

/*
 * Comunidad (backend/src/modules/comunidad):
 *   GET    /api/comunidad/publicaciones?categoria=&barrioId=&pagina=  -> { datos: { elementos (con totalComentarios), pagina, ... } }
 *   GET    /api/comunidad/publicaciones/:id    -> { datos: { ..., comentarios: [...] } }
 *   GET    /api/comunidad/publicaciones/mias   -> { datos: [...] }                     (ciudadano)
 *   POST   /api/comunidad/publicaciones        { categoria, titulo, contenido, barrioId? }  (ciudadano)
 *   DELETE /api/comunidad/publicaciones/:id                                             (autor)
 *   POST   /api/comunidad/publicaciones/:id/comentarios { contenido }                   (ciudadano)
 *   DELETE /api/comunidad/comentarios/:id                                               (autor)
 *   GET    /api/comunidad/jornadas?pasadas=true -> { datos: [...] }
 *   POST   /api/comunidad/jornadas/:id/asistencia · DELETE ... -> { datos: { asistentes, yoAsisto } }
 */

export const listarPublicaciones = (filtros) => apiFetch(conFiltros('/api/comunidad/publicaciones', filtros));
export const obtenerPublicacion = (id) => apiFetch(`/api/comunidad/publicaciones/${id}`);
export const misPublicaciones = () => apiFetch('/api/comunidad/publicaciones/mias');
export const crearPublicacion = (datos) => apiFetch('/api/comunidad/publicaciones', { method: 'POST', body: datos });
export const eliminarPublicacion = (id) => apiFetch(`/api/comunidad/publicaciones/${id}`, { method: 'DELETE' });
export const comentar = (id, contenido) =>
  apiFetch(`/api/comunidad/publicaciones/${id}/comentarios`, { method: 'POST', body: { contenido } });
export const eliminarComentario = (id) => apiFetch(`/api/comunidad/comentarios/${id}`, { method: 'DELETE' });
export const listarJornadas = (filtros) => apiFetch(conFiltros('/api/comunidad/jornadas', filtros));
export const asistirJornada = (id) => apiFetch(`/api/comunidad/jornadas/${id}/asistencia`, { method: 'POST' });
export const cancelarAsistencia = (id) => apiFetch(`/api/comunidad/jornadas/${id}/asistencia`, { method: 'DELETE' });
