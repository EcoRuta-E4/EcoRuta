import { ApiError } from '../../../api/client.js';

/** Días como los guarda el backend: 1 = lunes ... 7 = domingo (programacion_dias). */
export const DIAS = [
  { numero: 1, corto: 'Lun', nombre: 'lunes' },
  { numero: 2, corto: 'Mar', nombre: 'martes' },
  { numero: 3, corto: 'Mié', nombre: 'miércoles' },
  { numero: 4, corto: 'Jue', nombre: 'jueves' },
  { numero: 5, corto: 'Vie', nombre: 'viernes' },
  { numero: 6, corto: 'Sáb', nombre: 'sábado' },
  { numero: 7, corto: 'Dom', nombre: 'domingo' },
];

export const ESTADO_PROGRAMACION = {
  programada: { etiqueta: 'Programada', clase: 'programada' },
  cancelada: { etiqueta: 'Cancelada', clase: 'cancelada' },
  inactiva: { etiqueta: 'Inactiva', clase: 'inactiva' },
};

/** Fecha de hoy en Buenaventura como 'AAAA-MM-DD' (para los valores por defecto). */
export function hoyTexto() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** '2026-12-14' -> '14/12/2026' sin pasar por Date (evita que la zona horaria corra el día). */
export function fechaCorta(valor) {
  if (typeof valor !== 'string' || valor.length < 10) return '—';
  const [a, m, d] = valor.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

/** [1, 3, 5] -> 'Lun, Mié, Vie'; los 7 días -> 'Todos los días'. */
export function diasTexto(dias = []) {
  if (dias.length === 7) return 'Todos los días';
  if (dias.length === 5 && [1, 2, 3, 4, 5].every((d) => dias.includes(d))) return 'Lunes a viernes';
  return [...dias]
    .sort((a, b) => a - b)
    .map((d) => DIAS[d - 1]?.corto)
    .filter(Boolean)
    .join(', ');
}

/** 480 -> '8 h'; 450 -> '7 h 30 min'. */
export function duracionTexto(minutos) {
  const total = Number(minutos) || 0;
  const horas = Math.floor(total / 60);
  const resto = total % 60;
  if (!horas) return `${resto} min`;
  return resto ? `${horas} h ${resto} min` : `${horas} h`;
}

/**
 * Convierte el error del backend en { mensaje, campos, motivos, conflictos } para el formulario.
 *   400 -> detalles (Zod) o motivos (ruta, vehículo, conductor o turno inexistente)
 *   422 -> motivos: el recurso existe pero no se puede programar (RF-20)
 *   409 -> conflictos con otra programación (RF-21) o turno en uso
 */
export function errorParaFormulario(err, porDefecto = 'No pudimos guardar los cambios. Intenta de nuevo.') {
  const mensaje = err?.message || porDefecto;
  const datos = err instanceof ApiError ? err.data : null;
  const campos = {};
  [...(datos?.detalles || []), ...(datos?.motivos || [])].forEach((d) => {
    if (d?.campo && !campos[d.campo]) campos[d.campo] = d.mensaje;
  });
  if (datos?.campo && !campos[datos.campo]) campos[datos.campo] = mensaje;
  return {
    mensaje,
    campos,
    motivos: datos?.motivos || [],
    conflictos: datos?.conflictos || [],
  };
}
