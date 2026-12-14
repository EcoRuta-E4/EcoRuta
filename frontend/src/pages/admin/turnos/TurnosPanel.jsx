import { useEffect, useState } from 'react';
import { actualizarTurno, cambiarActivoTurno, crearTurno, listarTurnos } from '../../../api/turnos.js';
import Icon from '../../../components/Icon.jsx';
import { duracionTexto, errorParaFormulario } from '../programaciones/utilidades.js';
import './turnos.css';

const VACIO = { nombre: '', hora_inicio: '', hora_fin: '' };

/**
 * Turnos de trabajo con hora de inicio y de finalización (RF-18).
 * Crear, editar y activar o desactivar (desactivar no borra el turno).
 * onCambio avisa a la página para que recargue los turnos del formulario de programación.
 */
export default function TurnosPanel({ sesionVencida, onCambio, onMensaje }) {
  const [turnos, setTurnos] = useState(null);
  const [recarga, setRecarga] = useState(0);
  const [errorLista, setErrorLista] = useState('');
  const [editandoId, setEditandoId] = useState(null); // null = cerrado, 0 = nuevo, id = editar
  const [valores, setValores] = useState(VACIO);
  const [campos, setCampos] = useState({});
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let vivo = true;
    listarTurnos('todos')
      .then((lista) => vivo && setTurnos(lista))
      .catch((err) => {
        if (!vivo || sesionVencida(err)) return;
        setTurnos([]);
        setErrorLista(err.message || 'No pudimos cargar los turnos.');
      });
    return () => {
      vivo = false;
    };
  }, [sesionVencida, recarga]);

  const abrir = (turno) => {
    setEditandoId(turno ? turno.id : 0);
    setValores(turno ? { nombre: turno.nombre, hora_inicio: turno.hora_inicio, hora_fin: turno.hora_fin } : VACIO);
    setCampos({});
    setError('');
  };

  const cerrar = () => {
    setEditandoId(null);
    setError('');
    setCampos({});
  };

  const cambiar = (campo, valor) => {
    setValores((v) => ({ ...v, [campo]: valor }));
    setCampos((c) => ({ ...c, [campo]: undefined }));
    setError('');
  };

  const terminar = (mensaje) => {
    onMensaje(mensaje);
    onCambio();
    setRecarga((n) => n + 1);
  };

  const guardar = async (e) => {
    e.preventDefault();
    const locales = {};
    if (valores.nombre.trim().length < 3) locales.nombre = 'El nombre debe tener al menos 3 caracteres.';
    if (!valores.hora_inicio) locales.hora_inicio = 'Indica la hora de inicio.';
    if (!valores.hora_fin) locales.hora_fin = 'Indica la hora de finalización.';
    if (valores.hora_inicio && valores.hora_inicio === valores.hora_fin) {
      locales.hora_fin = 'La hora de inicio y la de finalización no pueden ser iguales.';
    }
    if (Object.keys(locales).length) {
      setCampos(locales);
      return;
    }

    setOcupado(true);
    try {
      const datos = { nombre: valores.nombre.trim(), hora_inicio: valores.hora_inicio, hora_fin: valores.hora_fin };
      const r = editandoId ? await actualizarTurno(editandoId, datos) : await crearTurno(datos);
      cerrar();
      terminar(r?.mensaje || 'Turno guardado.');
    } catch (err) {
      if (sesionVencida(err)) return;
      const info = errorParaFormulario(err, 'No pudimos guardar el turno.');
      setError(info.mensaje);
      setCampos(info.campos);
    } finally {
      setOcupado(false);
    }
  };

  const alternarActivo = async (turno) => {
    const pregunta = turno.activo
      ? `¿Desactivar el turno "${turno.nombre}"? No se borra: deja de aparecer para programaciones nuevas y las que ya existen se conservan.`
      : `¿Activar de nuevo el turno "${turno.nombre}"?`;
    if (!window.confirm(pregunta)) return;
    setOcupado(true);
    try {
      const r = await cambiarActivoTurno(turno.id, !turno.activo);
      terminar(r?.mensaje || 'Turno actualizado.');
    } catch (err) {
      if (!sesionVencida(err)) setErrorLista(err.message || 'No pudimos cambiar el estado del turno.');
    } finally {
      setOcupado(false);
    }
  };

  const cruza = valores.hora_inicio && valores.hora_fin && valores.hora_fin < valores.hora_inicio;

  return (
    <div className="prog-dos-columnas">
      <section className="prog-card" aria-labelledby="turnos-titulo">
        <header className="prog-card__head">
          <h2 id="turnos-titulo">Turnos de trabajo</h2>
          <button type="button" className="prog-btn" onClick={() => abrir(null)} disabled={ocupado}>
            <Icon name="plus" size={18} /> Nuevo turno
          </button>
        </header>

        {errorLista && (
          <div className="prog-aviso prog-aviso--error prog-aviso--margen" role="alert">
            {errorLista}{' '}
            <button type="button" className="prog-enlace" onClick={() => { setErrorLista(''); setRecarga((n) => n + 1); }}>
              Intentar de nuevo
            </button>
          </div>
        )}

        <div className="prog-tabla__marco">
          <table className="prog-tabla">
            <thead>
              <tr>
                <th>Turno</th>
                <th>Horario</th>
                <th>Duración</th>
                <th>Programaciones vigentes</th>
                <th>Estado</th>
                <th><span className="prog-oculto">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {turnos === null && (
                <tr><td colSpan={6} className="prog-vacio">Cargando turnos…</td></tr>
              )}
              {turnos?.length === 0 && !errorLista && (
                <tr><td colSpan={6} className="prog-vacio">Todavía no hay turnos. Crea el primero con “Nuevo turno”.</td></tr>
              )}
              {turnos?.map((t) => (
                <tr key={t.id} className={t.activo ? '' : 'is-apagado'}>
                  <td data-titulo="Turno"><b>{t.nombre}</b></td>
                  <td data-titulo="Horario">
                    {t.hora_inicio} a {t.hora_fin}
                    {t.cruza_medianoche && <small className="turno-nocturno">cruza la medianoche</small>}
                  </td>
                  <td data-titulo="Duración">{duracionTexto(t.duracion_minutos)}</td>
                  <td data-titulo="Programaciones vigentes">{t.programaciones_vigentes}</td>
                  <td data-titulo="Estado">
                    <span className={`prog-pill prog-pill--${t.activo ? 'programada' : 'inactiva'}`}>{t.activo ? 'Activo' : 'Inactivo'}</span>
                  </td>
                  <td className="prog-acciones">
                    <button type="button" className="prog-enlace" onClick={() => abrir(t)} disabled={ocupado}>
                      <Icon name="pencil" size={16} /> Editar
                    </button>
                    <button type="button" className="prog-enlace prog-enlace--tenue" onClick={() => alternarActivo(t)} disabled={ocupado}>
                      {t.activo ? 'Desactivar' : 'Activar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {editandoId !== null && (
        <form className="prog-card prog-form" onSubmit={guardar} noValidate>
          <header className="prog-card__head">
            <h2>{editandoId ? 'Editar turno' : 'Nuevo turno'}</h2>
            <button type="button" className="prog-icono" onClick={cerrar} aria-label="Cerrar formulario">
              <Icon name="x" size={20} />
            </button>
          </header>
          <div className="prog-form__cuerpo">
            <label className={`prog-campo ${campos.nombre ? 'is-error' : ''}`}>
              <span>Nombre <em>*</em></span>
              <input type="text" maxLength={50} placeholder="Ej.: Mañana" value={valores.nombre} onChange={(e) => cambiar('nombre', e.target.value)} disabled={ocupado} />
              {campos.nombre && campos.nombre !== error && <small>{campos.nombre}</small>}
            </label>
            <div className="prog-form__grid">
              <label className={`prog-campo ${campos.hora_inicio ? 'is-error' : ''}`}>
                <span>Hora de inicio <em>*</em></span>
                <input type="time" value={valores.hora_inicio} onChange={(e) => cambiar('hora_inicio', e.target.value)} disabled={ocupado} />
                {campos.hora_inicio && campos.hora_inicio !== error && <small>{campos.hora_inicio}</small>}
              </label>
              <label className={`prog-campo ${campos.hora_fin ? 'is-error' : ''}`}>
                <span>Hora de finalización <em>*</em></span>
                <input type="time" value={valores.hora_fin} onChange={(e) => cambiar('hora_fin', e.target.value)} disabled={ocupado} />
                {campos.hora_fin && campos.hora_fin !== error && <small>{campos.hora_fin}</small>}
              </label>
            </div>
            {cruza && <p className="prog-nota">Este turno termina al día siguiente (turno nocturno).</p>}
            {editandoId > 0 && (
              <p className="prog-nota">
                Si el turno ya tiene programaciones vigentes, el sistema no deja cambiar su horario: crea un turno nuevo.
              </p>
            )}
            {error && <div className="prog-aviso prog-aviso--error" role="alert">{error}</div>}
          </div>
          <footer className="prog-form__pie">
            <button type="button" className="prog-btn prog-btn--borde" onClick={cerrar} disabled={ocupado}>Cancelar</button>
            <button type="submit" className="prog-btn" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar turno'}</button>
          </footer>
        </form>
      )}
    </div>
  );
}
