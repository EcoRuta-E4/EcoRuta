import { ApiError, NetworkError } from '../../api/client.js';

// Utilidades del panel ciudadano: fechas en hora de Colombia, días, etiquetas y mensajes de error.
const ZONA = 'America/Bogota';

export const DIAS = [
  { n: 1, corto: 'L', nombre: 'lunes' },
  { n: 2, corto: 'M', nombre: 'martes' },
  { n: 3, corto: 'X', nombre: 'miércoles' },
  { n: 4, corto: 'J', nombre: 'jueves' },
  { n: 5, corto: 'V', nombre: 'viernes' },
  { n: 6, corto: 'S', nombre: 'sábado' },
  { n: 7, corto: 'D', nombre: 'domingo' },
];

/** [1,3,5] → "lunes, miércoles y viernes" */
export function diasEnTexto(dias = []) {
  const nombres = DIAS.filter((d) => dias.includes(d.n)).map((d) => d.nombre);
  if (nombres.length === 0) return 'Sin días programados';
  if (nombres.length === 7) return 'Todos los días';
  if (nombres.length === 1) return nombres[0];
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
}

/** [1,3,5] → "L · X · V" */
export function diasCortos(dias = []) {
  return DIAS.filter((d) => dias.includes(d.n)).map((d) => d.corto).join(' · ') || 'Sin servicio programado';
}

/** '06:00' → '6:00 a. m.' */
export function hora12(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const sufijo = h < 12 ? 'a. m.' : 'p. m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${sufijo}`;
}

export const rangoHoras = (ini, fin) => `${hora12(ini)} – ${hora12(fin)}`;

/** Hora de un instante ISO en Bogotá: '8:42 a. m.' */
export function horaDeInstante(iso) {
  if (!iso) return '';
  const partes = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA }).format(new Date(iso));
  return hora12(partes);
}

/** 'YYYY-MM-DD' → '7 de diciembre' (sin corrimientos por zona horaria) */
export function fechaLarga(fecha, { conDia = false, conAnio = false } = {}) {
  if (!fecha) return '';
  const d = new Date(`${String(fecha).slice(0, 10)}T12:00:00-05:00`);
  return new Intl.DateTimeFormat('es-CO', {
    weekday: conDia ? 'long' : undefined,
    day: 'numeric',
    month: 'long',
    year: conAnio ? 'numeric' : undefined,
    timeZone: ZONA,
  }).format(d);
}

/** Instante ISO → '3 dic 2026' */
export function fechaCorta(iso) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONA })
    .format(new Date(iso))
    .replace('.', '');
}

/** Instante ISO → 'hace 3 h', 'hace 2 días' o la fecha corta */
export function haceCuanto(iso) {
  if (!iso) return '';
  const seg = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seg < 60) return 'hace un momento';
  if (seg < 3600) return `hace ${Math.floor(seg / 60)} min`;
  if (seg < 86400) return `hace ${Math.floor(seg / 3600)} h`;
  if (seg < 7 * 86400) {
    const d = Math.floor(seg / 86400);
    return `hace ${d} ${d === 1 ? 'día' : 'días'}`;
  }
  return fechaCorta(iso);
}

/** Fecha 'YYYY-MM-DD' de hoy en Bogotá */
export function hoyBogota() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());
}

/** "Hoy", "Mañana" o "sábado 12 de diciembre" */
export function fechaRelativa(fecha) {
  const hoy = hoyBogota();
  const manana = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date(Date.now() + 86400000));
  if (fecha === hoy) return 'Hoy';
  if (fecha === manana) return 'Mañana';
  return fechaLarga(fecha, { conDia: true });
}

export const ZONAS = { isla: 'Isla', continente: 'Continente' };

export const TIPOS_SERVICIO = { recoleccion: 'Recolección de residuos', barrido: 'Barrido de vías' };

/** Texto del barrio con su comuna: "Bella Vista · Comuna 8" */
export function barrioConComuna(b) {
  if (!b) return '';
  const comuna = b.comuna?.nombre || (b.comunaNumero ? `Comuna ${b.comunaNumero}` : null);
  return comuna ? `${b.nombre} · ${comuna}` : b.nombre;
}

/** Mensaje comprensible para mostrar a partir de un error de apiFetch. */
export function mensajeDeError(err, porDefecto = 'Ocurrió un error inesperado. Intenta de nuevo.') {
  if (err instanceof NetworkError) return 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
  if (err instanceof ApiError) {
    if (err.status === 401) return 'Tu sesión expiró o no es válida. Vuelve a ingresar.';
    return err.message || porDefecto;
  }
  return err?.message || porDefecto;
}

/** Errores por campo que devuelve el backend ({ detalles: [{ campo, mensaje }] }) */
export function erroresPorCampo(err) {
  const detalles = err instanceof ApiError ? err.data?.detalles : null;
  if (!Array.isArray(detalles)) return {};
  return Object.fromEntries(detalles.filter((d) => d.campo).map((d) => [d.campo, d.mensaje]));
}
