import { useState } from 'react';
import { actualizarProgramacion, crearProgramacion, verificarProgramacion } from '../../../api/programaciones.js';
import Icon from '../../../components/Icon.jsx';
import { DIAS, errorParaFormulario, hoyTexto } from './utilidades.js';

const CAMPOS_ID = ['ruta_id', 'vehiculo_id', 'conductor_id', 'turno_id'];

function valoresIniciales(p) {
  if (!p) {
    return { ruta_id: '', vehiculo_id: '', conductor_id: '', turno_id: '', fecha_inicio: hoyTexto(), fecha_fin: '', dias_semana: [1, 2, 3, 4, 5] };
  }
  return {
    ruta_id: String(p.ruta_id),
    vehiculo_id: String(p.vehiculo_id),
    conductor_id: String(p.conductor_id),
    turno_id: String(p.turno_id),
    fecha_inicio: p.fecha_inicio,
    fecha_fin: p.fecha_fin,
    dias_semana: [...(p.dias_semana || [])],
  };
}

/**
 * Agrega a la lista la opción que ya tiene la programación aunque hoy no esté disponible
 * (por ejemplo, un vehículo que pasó a mantenimiento), para que el formulario la muestre.
 */
function conActual(opciones, id, texto) {
  if (!id || opciones.some((o) => String(o.valor) === String(id))) return opciones;
  return [{ valor: id, texto: `${texto} (no disponible)` }, ...opciones];
}

/** Revisión local antes de llamar al backend: campos vacíos y fechas invertidas. */
function revisarLocal(v) {
  const campos = {};
  if (!v.ruta_id) campos.ruta_id = 'Elige una ruta.';
  if (!v.vehiculo_id) campos.vehiculo_id = 'Elige un vehículo.';
  if (!v.conductor_id) campos.conductor_id = 'Elige un conductor.';
  if (!v.turno_id) campos.turno_id = 'Elige un turno.';
  if (!v.fecha_inicio) campos.fecha_inicio = 'Indica la fecha de inicio.';
  if (!v.fecha_fin) campos.fecha_fin = 'Indica la fecha de finalización.';
  if (v.fecha_inicio && v.fecha_fin && v.fecha_fin < v.fecha_inicio) {
    campos.fecha_fin = 'La fecha de finalización no puede ser anterior a la fecha de inicio.';
  }
  if (!v.dias_semana.length) campos.dias_semana = 'Elige al menos un día de la semana.';
  return campos;
}

/**
 * Formulario para crear o editar una programación (RF-19).
 * Antes de guardar consulta POST /verificar y muestra los problemas (RF-20) y los
 * conflictos con otras programaciones (RF-21) con los mensajes del backend.
 */
export default function ProgramacionForm({ programacion, opciones, onGuardada, onCancelar, sesionVencida }) {
  const editando = Boolean(programacion);
  const [valores, setValores] = useState(() => valoresIniciales(programacion));
  const [campos, setCampos] = useState({});
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(null); // { se_puede_programar, problemas, conflictos }
  const [ocupado, setOcupado] = useState(false);

  const cambiar = (campo, valor) => {
    setValores((v) => ({ ...v, [campo]: valor }));
    setCampos((c) => ({ ...c, [campo]: undefined }));
    setRevision(null);
    setError('');
  };

  const alternarDia = (numero) => {
    const dias = valores.dias_semana.includes(numero)
      ? valores.dias_semana.filter((d) => d !== numero)
      : [...valores.dias_semana, numero].sort((a, b) => a - b);
    cambiar('dias_semana', dias);
  };

  const cuerpo = () => ({
    ...Object.fromEntries(CAMPOS_ID.map((c) => [c, Number(valores[c])])),
    fecha_inicio: valores.fecha_inicio,
    fecha_fin: valores.fecha_fin,
    dias_semana: valores.dias_semana,
  });

  const manejarError = (err, porDefecto) => {
    if (sesionVencida(err)) return;
    const info = errorParaFormulario(err, porDefecto);
    setError(info.mensaje);
    setCampos(info.campos);
    if (info.conflictos.length || info.motivos.length) {
      setRevision({ se_puede_programar: false, problemas: info.motivos, conflictos: info.conflictos });
    }
  };

  /** Pide al backend la revisión sin guardar. Devuelve true si se puede programar. */
  const revisar = async () => {
    const locales = revisarLocal(valores);
    if (Object.keys(locales).length) {
      setCampos(locales);
      setError('Revisa los campos marcados.');
      return false;
    }
    setOcupado(true);
    setError('');
    try {
      const datos = await verificarProgramacion(editando ? { ...cuerpo(), ignorar_id: programacion.id } : cuerpo());
      setRevision(datos);
      const marcados = {};
      (datos.problemas || []).forEach((p) => {
        if (p.campo && !marcados[p.campo]) marcados[p.campo] = p.mensaje;
      });
      // Un conflicto se marca en el vehículo o en el conductor que ya está ocupado (RF-21).
      (datos.conflictos || []).forEach((c) => {
        const campo = c.tipo === 'conductor' ? 'conductor_id' : 'vehiculo_id';
        if (!marcados[campo]) marcados[campo] = 'Ya está programado en ese horario.';
      });
      setCampos(marcados);
      return datos.se_puede_programar;
    } catch (err) {
      manejarError(err, 'No pudimos revisar la programación.');
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!(await revisar())) return;
    setOcupado(true);
    try {
      const r = editando ? await actualizarProgramacion(programacion.id, cuerpo()) : await crearProgramacion(cuerpo());
      onGuardada(r?.mensaje || (editando ? 'Programación actualizada.' : 'Programación creada.'));
    } catch (err) {
      manejarError(err, 'No pudimos guardar la programación.');
    } finally {
      setOcupado(false);
    }
  };

  const listas = {
    ruta_id: conActual(opciones.rutas, programacion?.ruta_id, programacion?.ruta),
    vehiculo_id: conActual(opciones.vehiculos, programacion?.vehiculo_id, programacion?.placa),
    conductor_id: conActual(opciones.conductores, programacion?.conductor_id, programacion?.conductor),
    turno_id: conActual(opciones.turnos, programacion?.turno_id, programacion?.turno),
  };

  const selector = (campo, etiqueta, vacio) => (
    <label className={`prog-campo ${campos[campo] ? 'is-error' : ''}`}>
      <span>{etiqueta} <em>*</em></span>
      <select value={valores[campo]} onChange={(e) => cambiar(campo, e.target.value)} disabled={ocupado}>
        <option value="">{listas[campo].length ? 'Selecciona…' : vacio}</option>
        {listas[campo].map((o) => (
          <option key={o.valor} value={o.valor}>{o.texto}</option>
        ))}
      </select>
      {campos[campo] && campos[campo] !== error && <small>{campos[campo]}</small>}
    </label>
  );

  return (
    <form className="prog-card prog-form" onSubmit={guardar} noValidate>
      <header className="prog-card__head">
        <h2>{editando ? `Editar programación #${programacion.id}` : 'Nueva programación'}</h2>
        <button type="button" className="prog-icono" onClick={onCancelar} aria-label="Cerrar formulario">
          <Icon name="x" size={20} />
        </button>
      </header>

      <div className="prog-form__cuerpo">
        <p className="prog-nota">
          Solo aparecen las rutas activas con trazado, los vehículos disponibles o en servicio, los conductores activos y los turnos activos.
        </p>

        <div className="prog-form__grid">
          {selector('ruta_id', 'Ruta', 'No hay rutas activas con trazado')}
          {selector('turno_id', 'Turno', 'No hay turnos activos')}
          {selector('vehiculo_id', 'Vehículo', 'No hay vehículos disponibles')}
          {selector('conductor_id', 'Conductor', 'No hay conductores activos')}

          <label className={`prog-campo ${campos.fecha_inicio ? 'is-error' : ''}`}>
            <span>Fecha de inicio <em>*</em></span>
            <input type="date" value={valores.fecha_inicio} onChange={(e) => cambiar('fecha_inicio', e.target.value)} disabled={ocupado} />
            {campos.fecha_inicio && campos.fecha_inicio !== error && <small>{campos.fecha_inicio}</small>}
          </label>
          <label className={`prog-campo ${campos.fecha_fin ? 'is-error' : ''}`}>
            <span>Fecha de finalización <em>*</em></span>
            <input
              type="date"
              value={valores.fecha_fin}
              min={valores.fecha_inicio || undefined}
              onChange={(e) => cambiar('fecha_fin', e.target.value)}
              disabled={ocupado}
            />
            {campos.fecha_fin && campos.fecha_fin !== error && <small>{campos.fecha_fin}</small>}
          </label>
        </div>

        <fieldset className={`prog-dias ${campos.dias_semana ? 'is-error' : ''}`} disabled={ocupado}>
          <legend>Días de la semana <em>*</em></legend>
          <div className="prog-dias__lista">
            {DIAS.map((d) => (
              <label key={d.numero} className={`prog-dia ${valores.dias_semana.includes(d.numero) ? 'is-sel' : ''}`}>
                <input type="checkbox" checked={valores.dias_semana.includes(d.numero)} onChange={() => alternarDia(d.numero)} />
                <span title={d.nombre}>{d.corto}</span>
              </label>
            ))}
          </div>
          {campos.dias_semana && campos.dias_semana !== error && <small>{campos.dias_semana}</small>}
        </fieldset>

        {error && !revision && (
          <div className="prog-aviso prog-aviso--error" role="alert">{error}</div>
        )}

        {revision && (
          <div className={`prog-revision ${revision.se_puede_programar ? 'is-ok' : 'is-problema'}`} role="status" aria-live="polite">
            {revision.se_puede_programar ? (
              <p><Icon name="check" size={18} /> Se puede programar: no hay problemas ni conflictos.</p>
            ) : (
              <>
                <p><Icon name="alert" size={18} /> No se puede guardar todavía:</p>
                <ul>
                  {(revision.problemas || []).map((p, i) => (
                    <li key={`p-${i}`}>{p.mensaje}</li>
                  ))}
                  {(revision.conflictos || []).map((c, i) => (
                    <li key={`c-${i}`} className="prog-revision__conflicto">
                      <b>Conflicto de {c.tipo === 'conductor' ? 'conductor' : 'vehículo'}:</b> {c.mensaje}
                    </li>
                  ))}
                </ul>
                {!(revision.problemas || []).length && !(revision.conflictos || []).length && error && <p>{error}</p>}
              </>
            )}
          </div>
        )}
      </div>

      <footer className="prog-form__pie">
        <button type="button" className="prog-btn prog-btn--borde" onClick={onCancelar} disabled={ocupado}>Cancelar</button>
        <button type="button" className="prog-btn prog-btn--borde" onClick={revisar} disabled={ocupado}>Revisar conflictos</button>
        <button type="submit" className="prog-btn" disabled={ocupado}>
          {ocupado ? 'Revisando…' : editando ? 'Guardar cambios' : 'Programar'}
        </button>
      </footer>
    </form>
  );
}
