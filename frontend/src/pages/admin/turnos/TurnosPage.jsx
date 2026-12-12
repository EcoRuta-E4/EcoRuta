import { useEffect, useState } from 'react';
import { crearTurno, listarTurnos } from '../../../api/programaciones.js';

const FORM_INICIAL = { nombre: '', hora_inicio: '06:00', hora_fin: '14:00' };

export default function TurnosPage() {
  const [turnos, setTurnos] = useState([]);
  const [form, setForm] = useState(FORM_INICIAL);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  async function cargar() {
    setError('');
    try {
      setTurnos(await listarTurnos());
    } catch (err) {
      setError(err?.message || 'No se pudieron cargar los turnos.');
    }
  }

  useEffect(() => { cargar(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setMensaje('');
    setError('');
    if (!form.hora_inicio || !form.hora_fin) {
      setError('Debes indicar la hora de inicio y la hora de fin.');
      return;
    }
    setCargando(true);
    try {
      await crearTurno(form);
      setForm(FORM_INICIAL);
      setMensaje('Turno guardado correctamente.');
      await cargar();
    } catch (err) {
      setError(err?.message || 'No se pudo guardar el turno.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <section className="admin-page">
      <h1>Turnos</h1>
      {error && <div role="alert">{error}</div>}
      {mensaje && <div role="status">{mensaje}</div>}
      <form onSubmit={handleSubmit}>
        <label>Nombre del turno
          <input type="text" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
        </label>
        <label>Hora de inicio
          <input type="time" value={form.hora_inicio} onChange={(e) => setForm({ ...form, hora_inicio: e.target.value })} required />
        </label>
        <label>Hora de fin
          <input type="time" value={form.hora_fin} onChange={(e) => setForm({ ...form, hora_fin: e.target.value })} required />
        </label>
        <button type="submit" disabled={cargando}>{cargando ? 'Guardando...' : 'Guardar turno'}</button>
      </form>
      <table>
        <thead><tr><th>Turno</th><th>Inicio</th><th>Fin</th></tr></thead>
        <tbody>
          {turnos.map((t) => (
            <tr key={t.id}>
              <td>{t.nombre || `Turno #${t.id}`}</td>
              <td>{t.hora_inicio}</td>
              <td>{t.hora_fin}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
