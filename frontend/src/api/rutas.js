const API_BASE = import.meta.env.VITE_API_URL || '';

function getAuthHeaders() {
  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token') ||
    '';
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function obtenerRutaPorId(rutaId) {
  const res = await fetch(`${API_BASE}/api/rutas/${rutaId}`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || 'No se pudo cargar la ruta');
  }
  return data;
}

export async function guardarTrazadoRuta(rutaId, coordenadas) {
  const res = await fetch(`${API_BASE}/api/rutas/${rutaId}/trazado`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({ trazado: coordenadas }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || 'No se pudo guardar el trazado');
  }
  return data;
}