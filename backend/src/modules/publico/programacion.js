import { ahoraBogota, sumarDias, aMinutos, instanteBogota } from '../../utils/horaBogota.js';

// Cálculos de horarios para el panel ciudadano a partir de programaciones + programacion_dias + turnos.
// Cada programación llega como { rutaId, fechaInicio, fechaFin, horaInicio, horaFin, dias: [1..7] }.

const DIAS_A_REVISAR = 28;

/** ¿La programación aplica en esa fecha ('YYYY-MM-DD') y día de la semana? */
export const aplicaEnFecha = (prog, fecha, diaSemana) =>
  fecha >= prog.fechaInicio && fecha <= prog.fechaFin && prog.dias.includes(diaSemana);

/** Minuto final del turno; si cruza la medianoche (22:00 a 06:00) termina al día siguiente. */
const finEnMinutos = (prog) => {
  const ini = aMinutos(prog.horaInicio);
  const fin = aMinutos(prog.horaFin);
  return fin > ini ? fin : fin + 24 * 60;
};

/** Servicios de hoy (Bogotá), ordenados por hora de inicio. */
export const serviciosDeHoy = (programaciones, instante = new Date()) => {
  const hoy = ahoraBogota(instante);
  return programaciones
    .filter((p) => aplicaEnFecha(p, hoy.fecha, hoy.diaSemana))
    .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
};

/**
 * Próximo servicio desde "ahora": el turno en curso o el siguiente que empiece.
 * Devuelve { rutaId, fecha, horaInicio, horaFin, inicio (ISO), enCurso } o null si no hay ninguno
 * en las próximas 4 semanas.
 */
export const proximoServicio = (programaciones, instante = new Date()) => {
  const hoy = ahoraBogota(instante);

  for (let d = 0; d < DIAS_A_REVISAR; d += 1) {
    const dia = sumarDias(hoy.fecha, d);
    const candidatos = programaciones
      .filter((p) => aplicaEnFecha(p, dia.fecha, dia.diaSemana))
      .filter((p) => d > 0 || hoy.minutos < finEnMinutos(p))
      .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));

    if (candidatos.length) {
      const p = candidatos[0];
      return {
        rutaId: p.rutaId,
        fecha: dia.fecha,
        horaInicio: p.horaInicio,
        horaFin: p.horaFin,
        inicio: instanteBogota(dia.fecha, p.horaInicio).toISOString(),
        enCurso: d === 0 && hoy.minutos >= aMinutos(p.horaInicio),
      };
    }
  }
  return null;
};

/** Días de la semana (1..7) en que pasa al menos una programación, sin repetir y ordenados. */
export const diasDeServicio = (programaciones) =>
  [...new Set(programaciones.flatMap((p) => p.dias))].sort((a, b) => a - b);
