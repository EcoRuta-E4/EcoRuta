// Buenaventura usa la hora de Colombia (UTC-5, sin horario de verano). Neon trabaja en UTC,
// así que "hoy" y "ahora" se calculan aquí con ese desfase fijo.
const DESFASE_MS = -5 * 60 * 60 * 1000;

const dosDigitos = (n) => String(n).padStart(2, '0');

/** Fecha y hora local de Bogotá para un instante (por defecto, ahora). */
export const ahoraBogota = (instante = new Date()) => {
  const local = new Date(instante.getTime() + DESFASE_MS);
  const dow = local.getUTCDay(); // 0 = domingo
  return {
    fecha: `${local.getUTCFullYear()}-${dosDigitos(local.getUTCMonth() + 1)}-${dosDigitos(local.getUTCDate())}`,
    hora: `${dosDigitos(local.getUTCHours())}:${dosDigitos(local.getUTCMinutes())}`,
    minutos: local.getUTCHours() * 60 + local.getUTCMinutes(),
    // 1 = lunes ... 7 = domingo, igual que programacion_dias.dia_semana
    diaSemana: dow === 0 ? 7 : dow,
  };
};

/** Suma días a una fecha 'YYYY-MM-DD' y devuelve { fecha, diaSemana }. */
export const sumarDias = (fecha, dias) => {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  const dow = d.getUTCDay();
  return {
    fecha: `${d.getUTCFullYear()}-${dosDigitos(d.getUTCMonth() + 1)}-${dosDigitos(d.getUTCDate())}`,
    diaSemana: dow === 0 ? 7 : dow,
  };
};

/** 'HH:MM' → minutos desde la medianoche */
export const aMinutos = (hora) => {
  const [h, m] = String(hora).split(':').map(Number);
  return h * 60 + m;
};

/** Instante (Date) de una fecha y hora locales de Bogotá. */
export const instanteBogota = (fecha, hora) => new Date(`${fecha}T${hora.slice(0, 5)}:00-05:00`);
