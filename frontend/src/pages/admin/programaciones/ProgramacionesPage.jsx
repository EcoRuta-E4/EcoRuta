import { useEffect, useMemo, useState } from 'react';
import {
  cambiarEstadoProgramacion,
  guardarProgramacion,
  listarProgramaciones,
  obtenerCatalogosProgramacion,
} from '../../../api/programaciones.js';

const DIAS_SEMANA = [
  { key: 'LUN', label: 'Lun' },
  { key: 'MAR', label: 'Mar' },
  { key: 'MIE', label: 'Mié' },
  { key: 'JUE', label: 'Jue' },
  { key: 'VIE', label: 'Vie' },
  { key: 'SAB', label: 'Sáb' },
  { key: 'DOM', label: 'Dom' },
];

const FORM_VACIO = { id: null, ruta_id: '', vehiculo_id: '', conductor_id: '', turno_id: '', fecha_inicio: '', dias: [] };

function estaDisponible(item) {
  if (!item) return false;
  if (typeof item.disponible === 'boolean') return item.disponible;
  const estado = String(item.estado || '').toUpperCase();
  return estado !== 'INACTIVO' && estado !== 'SUSPENDIDO' && estado !== 'NO_DISPONIBLE';
}

export default function ProgramacionesPage() {
  const [programaciones, setProgramaciones] = useState([]);
  const [catalogos, setCatalogos] = useState({ rutas: [], vehiculos: [], conductores: [], turnos: [] });
  const [form, setForm] = useState(FORM_VACIO);
  const [error, setError] = useState('');
  const [conflicto, setConflictos] = useState([]);
  const [aviso, setAviso] = useState('');
  const [guardando, setGuardando] = useState(false);

  const disponibles = useMemo(() => ({
    rutas: catalogos.rutas.filter(estaDisponible),
    vehiculos: catalogos.vehiculos.filter(estaDisponible),
    conductores: catalogos.conductores.filter(estaDisponible),
    turnos: catalogos.turnos.filter(estaDisponible),
  }), [catalogos]);

  async function cargarTodo() {
    setError('');
    try {
      const [lista, cats] = await Promise.all([listarProgramaciones(), obtenerCatalogosProgramacion()]);
      setProgramaciones(lista);
      setCatalogos(cats);
    } catch (err) {
      setError(err?.message || 'No se pudieron cargar las programaciones.');
    }
  }

  useEffect(() => { cargarTodo(); }, []);

  function toggleDia(diaKey) {
    setForm((prev) => ({
      ...prev,
      dias: prev.dias.includes(diaKey) ? prev.dias.filter((d) => d !== diaKey) : [...prev.dias, diaKey],
    }));
  }

  function empezarEdicion(prog) {
    setError(''); setAviso(''); setConflictos([]);
    setForm({
      id: prog.id,
      ruta_id: prog.ruta_id ?? '',
      vehiculo_id: prog.vehiculo_id ?? '',
      conductor_id: prog.conductor_id ?? '',
      turno_id: prog.turno_id ?? '',
      fecha_inicio: (prog.fecha_inicio || prog.fecha || '').slice(0, 10),
      dias: Array.isArray(prog.dias) ? prog.dias : [],
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(''); setAviso(''); setConflictos([]);
    if (!form.ruta_id || !form.vehiculo_id || !form.conductor_id || !form.turno_id || !form.fecha_inicio) {
      setError('Completa ruta, vehículo, conductor, turno y fecha.');
      return;
    }
    if (form.dias.length === 0) {
      setError('Selecciona al menos un día de la semana.');
      return;
    }
    setGuardando(true);
    try {
      const res = await guardarProgramacion(form, form.id);
      const advertencias = res?.conflictos ?? res?.advertencias ?? [];
      setConflictos(Array.isArray(advertencias) ? advertencias : []);
      setAviso(form.id ? 'Programación actualizada.' : 'Programación registrada.');
      setForm(FORM_VACIO);
      await cargarTodo();
    } catch (err) {
      const detalles = err?.data?.conflictos ?? err?.data?.errores ?? [];
      setConflictos(Array.isArray(detalles) ? detalles : []);
      setError(err?.message || 'Se detectó un conflicto o error de validación.');
    } finally {
      setGuardando(false);
    }
  }

  async function handleEstado(id, nuevoEstado) {
    setError(''); setAviso('');
    try {
      await cambiarEstadoProgramacion(id, nuevoEstado);
      setAviso(`Programación marcada como ${nuevoEstado.toLowerCase()}.`);
      await cargarTodo();
    } catch (err) {
      setError(err?.message || 'No se pudo actualizar el estado de la programación.');
    }
  }

  return (
    <section className="admin-page">
      <h1>Programación de rutas</h1>
      {error && <div role="alert">{error}</div>}
      {aviso && <div role="status">{aviso}</div>}
      {conflicto.length > 0 && (
        <div role="alert">
          <strong>Advertencias de conflicto:</strong>
          <ul>
            {conflicto.map((item, idx) => (
              <li key={idx}>{typeof item === 'string' ? item : item?.mensaje || JSON.stringify(item)}</li>
            ))}
          </ul>
        </div>
      )}
      <form onSubmit={handleSubmit}>
        <label>Ruta
          <select value={form.ruta_id} onChange={(e) => setForm({ ...form, ruta_id: e.target.value })} required>
            <option value="">Selecciona una ruta</option>
            {disponibles.rutas.map((r) => <option key={r.id} value={r.id}>{r.nombre || `Ruta #${r.id}`}</option>)}
          </select>
        </label>
        <label>Vehículo disponible
          <select value={form.vehiculo_id} onChange={(e) => setForm({ ...form, vehiculo_id: e.target.value })} required>
            <option value="">Selecciona un vehículo</option>
            {disponibles.vehiculos.map((v) => <option key={v.id} value={v.id}>{v.placa || v.codigo || `Vehículo #${v.id}`}</option>)}
          </select>
        </label>
        <label>Conductor disponible
          <select value={form.conductor_id} onChange={(e) => setForm({ ...form, conductor_id: e.target.value })} required>
            <option value="">Selecciona un conductor</option>
            {disponibles.conductores.map((c) => <option key={c.id} value={c.id}>{c.nombre || c.nombres || `Conductor #${c.id}`}</option>)}
          </select>
        </label>
        <label>Turno disponible
          <select value={form.turno_id} onChange={(e) => setForm({ ...form, turno_id: e.target.value })} required>
            <option value="">Selecciona un turno</option>
            {disponibles.turnos.map((t) => <option key={t.id} value={t.id}>{t.nombre ? `${t.nombre} (${t.hora_inicio} - ${t.hora_fin})` : `${t.hora_inicio} - ${t.hora_fin}`}</option>)}
          </select>
        </label>
        <label>Fecha
          <input type="date" value={form.fecha_inicio} onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })} required />
        </label>
        <fieldset>
          <legend>Días de la semana</legend>
          {DIAS_SEMANA.map((dia) => (
            <label key={dia.key}>
              <input type="checkbox" checked={form.dias.includes(dia.key)} onChange={() => toggleDia(dia.key)} />
              {dia.label}
            </label>
          ))}
        </fieldset>
        <button type="submit" disabled={guardando}>{guardando ? 'Guardando...' : form.id ? 'Actualizar programación' : 'Crear programación'}</button>
        {form.id && <button type="button" onClick={() => setForm(FORM_VACIO)}>Cancelar edición</button>}
      </form>
      <table>
        <thead>
          <tr><th>Ruta</th><th>Vehículo</th><th>Conductor</th><th>Fecha</th><th>Días</th><th>Estado</th><th>Acciones</th></tr>
        </thead>
        <tbody>
          {programaciones.map((prog) => (
            <tr key={prog.id}>
              <td>{prog.ruta_nombre || prog.ruta?.nombre || prog.ruta_id}</td>
              <td>{prog.vehiculo_placa || prog.vehiculo?.placa || prog.vehiculo_id}</td>
              <td>{prog.conductor_nombre || prog.conductor?.nombre || prog.conductor_id}</td>
              <td>{(prog.fecha_inicio || prog.fecha || '').slice(0, 10)}</td>
              <td>{Array.isArray(prog.dias) ? prog.dias.join(', ') : prog.dias}</td>
              <td>{prog.estado || 'ACTIVA'}</td>
              <td>
                <button type="button" onClick={() => empezarEdicion(prog)}>Editar</button>
                <button type="button" onClick={() => handleEstado(prog.id, 'CANCELADA')}>Cancelar</button>
                <button type="button" onClick={() => handleEstado(prog.id, 'INACTIVA')}>Desactivar</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
