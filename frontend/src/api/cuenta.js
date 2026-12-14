import { apiFetch } from './client.js';

/*
 * Cuentas de ciudadano (backend/src/routes/authRoutes.js):
 *   POST /api/auth/registro   { nombre, correo, contrasena, barrioId?, aceptaDatos: true }
 *     201 -> { mensaje, token, usuario: { id, nombre, correo, rol: 'ciudadano' } }   409 si el correo existe
 *   GET  /api/auth/perfil     -> { datos: { id, nombre, correo, rol, barrioId, barrioNombre, creadoEn } }
 *   PUT  /api/auth/perfil     { nombre?, barrioId? } -> { mensaje, datos, token, usuario }
 *   PUT  /api/auth/contrasena { actual, nueva } -> { mensaje }
 */

export function registrarCiudadano(datos) {
  return apiFetch('/api/auth/registro', { method: 'POST', body: datos, auth: false });
}

export function obtenerPerfil() {
  return apiFetch('/api/auth/perfil');
}

export function actualizarPerfil(datos) {
  return apiFetch('/api/auth/perfil', { method: 'PUT', body: datos });
}

export function cambiarContrasena(actual, nueva) {
  return apiFetch('/api/auth/contrasena', { method: 'PUT', body: { actual, nueva } });
}

/*
 * Correo de la cuenta:
 *   POST /api/auth/verificar-correo        { token }          -> { mensaje }   400 si el enlace no sirve
 *   POST /api/auth/reenviar-verificacion   (con sesión)       -> { mensaje, datos: { correoVerificado } }
 *   POST /api/auth/olvide-contrasena       { correo }         -> { mensaje }   (igual exista o no la cuenta)
 *   POST /api/auth/restablecer-contrasena  { token, nueva }   -> { mensaje }
 */
export function verificarCorreo(token) {
  return apiFetch('/api/auth/verificar-correo', { method: 'POST', body: { token }, auth: false });
}

export function reenviarVerificacion() {
  return apiFetch('/api/auth/reenviar-verificacion', { method: 'POST' });
}

export function olvideContrasena(correo) {
  return apiFetch('/api/auth/olvide-contrasena', { method: 'POST', body: { correo }, auth: false });
}

export function restablecerContrasena(token, nueva) {
  return apiFetch('/api/auth/restablecer-contrasena', { method: 'POST', body: { token, nueva }, auth: false });
}

/** Evento del navegador al confirmar el correo: el aviso "confirma tu correo" lo escucha para ocultarse. */
export const EVENTO_CORREO_VERIFICADO = 'ecoruta:correo-verificado';

/*
 * Foto de perfil de la cuenta con sesión (migración 1795219200020):
 *   GET    /api/auth/perfil/foto   -> la imagen (404 si no tiene)
 *   PUT    /api/auth/perfil/foto   { foto: { tipo, datos } } -> { mensaje, datos: { fotoActualizadaEn } }
 *   DELETE /api/auth/perfil/foto   -> { mensaje }
 */
export const RUTA_FOTO_PERFIL = '/api/auth/perfil/foto';

export function subirFotoPerfil(foto) {
  return apiFetch(RUTA_FOTO_PERFIL, { method: 'PUT', body: { foto: { tipo: foto.tipo, datos: foto.datos } } });
}

export function quitarFotoPerfil() {
  return apiFetch(RUTA_FOTO_PERFIL, { method: 'DELETE' });
}
