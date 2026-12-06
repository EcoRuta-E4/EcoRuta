import { ApiError } from '../../../api/client.js';

export const TIPO_SERVICIO_INFO = {
  recoleccion: { label: 'Recolección', clase: 'recoleccion' },
  barrido: { label: 'Barrido', clase: 'barrido' },
};

export const ESTADO_RUTA_INFO = {
  activa: { label: 'Activa', dot: 'ok', pill: 'activa' },
  suspendida: { label: 'Suspendida', dot: 'idle', pill: 'suspendida' },
};

export const ZONA_LABEL = {
  isla: 'Isla',
  continente: 'Continente',
};

/** Normaliza texto para búsquedas sin tildes ni distinción de mayúsculas. */
export function normalizarTexto(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Distancia aproximada en kilómetros a lo largo de un trazado [[lat, lng], ...]. */
export function calcularDistanciaKm(puntos) {
  if (!Array.isArray(puntos) || puntos.length < 2) return 0;
  const R = 6371;
  const rad = (g) => (g * Math.PI) / 180;
  let total = 0;
  for (let i = 1; i < puntos.length; i += 1) {
    const [lat1, lng1] = puntos[i - 1];
    const [lat2, lng2] = puntos[i];
    const dLat = rad(lat2 - lat1);
    const dLng = rad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
    total += 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  return total;
}

/**
 * Enriquecimiento de una ruta con su comuna principal, comunas y localidades
 * a partir del mapa de barrios (barrioId -> barrio con comuna/localidad).
 */
export function enriquecerRuta(ruta, mapaBarrios) {
  const barriosDetalle = (ruta.barrios || []).map((b) => mapaBarrios.get(b.id) || b);
  const conteoComunas = new Map();
  const localidadIds = new Set();
  const comunaIds = new Set();

  barriosDetalle.forEach((b) => {
    if (b.localidad_id) localidadIds.add(b.localidad_id);
    if (b.comuna_id) {
      comunaIds.add(b.comuna_id);
      const actual = conteoComunas.get(b.comuna_id) || {
        id: b.comuna_id,
        numero: b.comuna_numero ?? 99,
        nombre: b.comuna_nombre || `Comuna ${b.comuna_numero}`,
        localidad_id: b.localidad_id,
        localidad_nombre: b.localidad_nombre,
        zona: b.zona,
        cuenta: 0,
      };
      actual.cuenta += 1;
      conteoComunas.set(b.comuna_id, actual);
    }
  });

  const comunasOrdenadas = [...conteoComunas.values()].sort(
    (a, b) => b.cuenta - a.cuenta || a.numero - b.numero,
  );
  const principal = comunasOrdenadas[0] || null;

  return {
    ...ruta,
    barriosDetalle,
    comunaPrincipal: principal,
    comunaIds,
    localidadIds,
  };
}

/** Extrae las localidades únicas a partir del listado de comunas. */
export function localidadesDeComunas(comunas) {
  const mapa = new Map();
  (comunas || []).forEach((c) => {
    if (c.localidad_id && !mapa.has(c.localidad_id)) {
      mapa.set(c.localidad_id, {
        id: c.localidad_id,
        nombre: c.localidad_nombre,
        zona: c.zona,
      });
    }
  });
  return [...mapa.values()];
}

/** Convierte errores 400/409 de barrios o rutas en { mensaje, campos }. */
export function errorParaFormulario(err, fallback = 'No pudimos guardar los cambios. Intenta de nuevo.') {
  const mensaje = err?.message || fallback;
  const campos = {};
  const datos = err instanceof ApiError ? err.data : null;
  (datos?.detalles || []).forEach((d) => {
    if (d?.campo && !campos[d.campo]) campos[d.campo] = d.mensaje;
  });
  if (datos?.campo && !campos[datos.campo]) {
    campos[datos.campo] = mensaje;
  }
  if (err instanceof ApiError && err.status === 409 && !campos.nombre) {
    campos.nombre = mensaje;
  }
  return { mensaje, campos };
}
