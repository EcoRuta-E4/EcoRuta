import { getToken } from '../auth/storage.js';

const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');

/** Error devuelto por el backend (4xx / 5xx). `message` es el texto que envió el backend. */
export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

/** No se pudo llegar al servidor (caído, sin red, CORS). */
export class NetworkError extends Error {
  constructor() {
    super('No pudimos conectar con el servidor.');
    this.name = 'NetworkError';
  }
}

/**
 * fetch al backend con Authorization: Bearer <token> cuando hay sesión.
 * Devuelve el JSON de la respuesta.
 */
export async function apiFetch(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = auth ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new NetworkError();
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    // Se muestra el mensaje que devuelve el backend (campos habituales: mensaje, message, error).
    const msg = data?.mensaje || data?.message || data?.error || null;
    throw new ApiError(msg, res.status, data);
  }
  return data;
}

/**
 * Descarga una imagen que pide sesión (fotos de perfil y de conductores) y la devuelve como Blob.
 * Las etiquetas <img> no pueden enviar el token, por eso se descarga con fetch.
 * Devuelve null si no hay foto (404).
 */
export async function apiImagen(path) {
  const token = getToken();
  let res;
  try {
    res = await fetch(`${BASE}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new NetworkError();
  }
  if (res.status === 404) return null;
  if (!res.ok) {
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    throw new ApiError(data?.mensaje || 'No se pudo cargar la foto.', res.status, data);
  }
  return res.blob();
}
