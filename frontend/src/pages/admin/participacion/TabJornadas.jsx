import { useEffect, useState } from 'react';
import {
  crearJornadaAdmin,
  editarJornadaAdmin,
  eliminarJornadaAdmin,
  listarJornadasAdmin,
} from '../../../api/participacion.js';
import { buscarBarrios } from '../../../api/publico.js';
import { useSesionVencida } from '../conductores/utilidades.js';
import { Avisos } from './piezas.jsx';
import { useAvisoTemporal, useLista } from './comun.js';

const VACIA = { titulo: '', descripcion: '', fecha: '', horaInicio: '08:00', lugar: '', barrioId: '' };

/** Los 104 barrios en páginas de 50 (máximo que permite la API pública), para el selector. */
async function todosLosBarrios() {
  const primera = await buscarBarrios({ pagina: 1, porPagina: 50 });
  const { totalPaginas } = primera.datos;
  const resto = await Promise.all(
    Array.from({ length: Math.max(totalPaginas - 1, 0) }, (_, i) => buscarBarrios({ pagina: i + 2, porPagina: 50 })),
  );
  return [primera, ...resto]
    .flatMap((r) => r.datos.elementos)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export default function TabJornadas() {
  const sesionVencida = useSesionVencida();
  const [barrios, setBarrios] = useState([]);
  const [form, setForm] = useState(VACIA);
  const [editando, setEditando] = useState(null);
  const [errores, setErrores] = useState({});
  const [exito, setExito] = useAvisoTemporal();
  const [recarga, setRecarga] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const { datos: jornadas, error, setError } = useLista(listarJornadasAdmin, [recarga], sesionVencida);

  useEffect(() => {
    let vivo = true;
    todosLosBarrios()
      .then((lista) => vivo && setBarrios(lista))
      .catch(() => vivo && setBarrios([]));
    return () => {
      vivo = false;
    };
  }, []);

  const cambiar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  function editar(j) {
    setEditando(j.id);
    setErrores({});
    setError('');
    setForm({
      titulo: j.titulo,
      descripcion: j.descripcion,
      fecha: j.fecha,
      horaInicio: j.horaInicio,
      lugar: j.lugar,
      barrioId: j.barrio ? String(j.barrio.id) : '',
    });
  }

  function cancelar() {
    setEditando(null);
    setForm(VACIA);
    setErrores({});
  }

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setError('');
    setErrores({});
    const datos = { ...form, barrioId: form.barrioId ? Number(form.barrioId) : null };
    try {
      const r = editando ? await editarJornadaAdmin(editando, datos) : await crearJornadaAdmin(datos);
      setExito(r.mensaje);
      cancelar();
      setRecarga((n) => n + 1);
    } catch (err) {
      if (sesionVencida(err)) return;
      const detalles = err.data?.detalles || [];
      setErrores(Object.fromEntries(detalles.map((d) => [d.campo, d.mensaje])));
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(j) {
    if (!window.confirm(`¿Eliminar la jornada "${j.titulo}"? También se borran las confirmaciones de asistencia.`)) return;
    try {
      const r = await eliminarJornadaAdmin(j.id);
      setExito(r.mensaje);
      if (editando === j.id) cancelar();
      setRecarga((n) => n + 1);
    } catch (err) {
      if (!sesionVencida(err)) setError(err.message);
    }
  }

  const campo = (nombre, etiqueta, control) => (
    <label className={`cond-fila cond-fila--campo ${errores[nombre] ? 'is-error' : ''}`}>
      <span>
        {etiqueta} <em>*</em>
      </span>
      {control}
      {errores[nombre] && <small>{errores[nombre]}</small>}
    </label>
  );

  return (
    <div className="par-dos-columnas">
      <section className="cond-card par-bloque" aria-label={editando ? 'Editar jornada' : 'Nueva jornada'}>
        <header className="cond-card__head">
          <h2>{editando ? 'Editar jornada' : 'Nueva jornada'}</h2>
        </header>
        <form className="par-bloque__cuerpo" onSubmit={guardar} noValidate>
          <Avisos error={error} exito={exito} />
          {campo('titulo', 'Título', <input value={form.titulo} onChange={cambiar('titulo')} maxLength={120} />)}
          <div className="cond-form__grid">
            {campo('fecha', 'Fecha', <input type="date" value={form.fecha} onChange={cambiar('fecha')} />)}
            {campo(
              'horaInicio',
              'Hora de inicio',
              <input type="time" value={form.horaInicio} onChange={cambiar('horaInicio')} />,
            )}
          </div>
          {campo('lugar', 'Lugar', <input value={form.lugar} onChange={cambiar('lugar')} maxLength={150} />)}
          <label className={`cond-fila cond-fila--campo ${errores.barrioId ? 'is-error' : ''}`}>
            <span>Barrio (opcional)</span>
            <select value={form.barrioId} onChange={cambiar('barrioId')}>
              <option value="">Sin barrio</option>
              {barrios.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nombre}
                  {b.comuna ? ` · ${b.comuna.nombre}` : ''}
                </option>
              ))}
            </select>
            {errores.barrioId && <small>{errores.barrioId}</small>}
          </label>
          {campo(
            'descripcion',
            'Descripción',
            <textarea rows={4} value={form.descripcion} onChange={cambiar('descripcion')} maxLength={3000} />,
          )}
          <div className="par-acciones par-acciones--form">
            <button type="submit" className="cond-btn" disabled={guardando}>
              {editando ? 'Guardar cambios' : 'Crear jornada'}
            </button>
            {editando && (
              <button type="button" className="cond-btn cond-btn--borde" onClick={cancelar}>
                Cancelar
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="cond-card par-bloque" aria-label="Jornadas creadas">
        <header className="cond-card__head">
          <h2>Jornadas</h2>
        </header>
        <div className="par-bloque__cuerpo">
          {!jornadas && !error && <p className="cond-vacio">Cargando…</p>}
          {jornadas && !jornadas.length && <p className="cond-vacio">Todavía no hay jornadas.</p>}
          <ul className="par-lista">
            {jornadas?.map((j) => (
              <li key={j.id} className={editando === j.id ? 'is-editando' : ''}>
                <div className="par-lista__texto">
                  <b>{j.titulo}</b>
                  <small>
                    {j.fecha} · {j.horaInicio} · {j.lugar}
                    {j.barrio ? ` · ${j.barrio.nombre}` : ''} · {j.asistentes}{' '}
                    {j.asistentes === 1 ? 'asistirá' : 'asistirán'}
                  </small>
                </div>
                <div className="par-acciones">
                  <button type="button" className="cond-btn cond-btn--borde cond-btn--sm" onClick={() => editar(j)}>
                    Editar
                  </button>
                  <button type="button" className="cond-btn cond-btn--peligro cond-btn--sm" onClick={() => eliminar(j)}>
                    Eliminar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
