// Genera un archivo .ics (calendario) en el navegador con la recolección semanal de un barrio.
const BYDAY = { 1: 'MO', 2: 'TU', 3: 'WE', 4: 'TH', 5: 'FR', 6: 'SA', 7: 'SU' };

const escapar = (t) => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const compacta = (fecha) => fecha.replace(/-/g, '');
const horaCompacta = (hhmm) => `${hhmm.replace(':', '')}00`;

/** Primera fecha >= desde que cae en alguno de los días (1 = lunes ... 7 = domingo). */
function primeraFecha(desde, dias) {
  const d = new Date(`${desde}T12:00:00Z`);
  for (let i = 0; i < 7; i += 1) {
    const dow = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
    if (dias.includes(dow)) return d.toISOString().slice(0, 10);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return desde;
}

/** rutas: [{ nombre, turnos: [{ horaInicio, horaFin, dias }] }] */
export function generarIcs(barrio, rutas, hoy) {
  const ahora = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const eventos = [];
  rutas.forEach((r) =>
    r.turnos.forEach((t, i) => {
      if (!t.dias.length) return;
      const inicio = primeraFecha(hoy, t.dias);
      eventos.push(
        [
          'BEGIN:VEVENT',
          `UID:ecoruta-${barrio.id}-${r.id}-${i}@ecoruta`,
          `DTSTAMP:${ahora}`,
          `DTSTART;TZID=America/Bogota:${compacta(inicio)}T${horaCompacta(t.horaInicio)}`,
          `DTEND;TZID=America/Bogota:${compacta(inicio)}T${horaCompacta(t.horaFin)}`,
          `RRULE:FREQ=WEEKLY;BYDAY=${t.dias.map((d) => BYDAY[d]).join(',')}`,
          `SUMMARY:${escapar(`Pasa el camión · ${barrio.nombre}`)}`,
          `DESCRIPTION:${escapar(`${r.nombre}. Los horarios pueden variar por lluvias o daños en los vehículos.`)}`,
          'END:VEVENT',
        ].join('\r\n')
      );
    })
  );
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//EcoRuta//Panel ciudadano//ES',
    'CALSCALE:GREGORIAN',
    'BEGIN:VTIMEZONE',
    'TZID:America/Bogota',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:-0500',
    'TZOFFSETTO:-0500',
    'END:STANDARD',
    'END:VTIMEZONE',
    ...eventos,
    'END:VCALENDAR',
  ].join('\r\n');
}

export function descargarIcs(nombreArchivo, contenido) {
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
