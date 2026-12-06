import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { listarBarrios, listarComunas } from '../../../api/barrios.js';
import { actualizarRuta, crearRuta, obtenerRuta } from '../../../api/rutas.js';
import Icon from '../../../components/Icon.jsx';
import { useSesionVencida } from '../vehiculos/utilidades.js';
import { errorParaFormulario, normalizarTexto } from '../barrios/utilidades.js';
import '../barrios/barrios.css';

/** /rutas/nueva y /rutas/:id/editar (ECO-17 / RF-14) */
export default function RutaFormPage() {
  const { id } = useParams();
  return <FormularioRuta key={id ?? 'nueva'} id={id} />;
}

function FormularioRuta({ id }) {
  const navigate = useNavigate();
  const sesionVencida = useSesionVencida();
  const esEdicion = id !== undefined;

  const [barriosDisponibles, setBarriosDisponibles] = useState([]);
  const [comunas, setComunas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [noEncontrada, setNoEncontrada] = useState('');

  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [tipoServicio, setTipoServicio] = useState('recoleccion');
  const [estado, setEstado] = useState('activa');
  const [barriosSel, setBarriosSel] = useState([]);

  const [filtroComuna, setFiltroComuna] = useState('');
  const [busquedaBarrio, setBusquedaBarrio] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [errores, setErrores] = useState({});

  useEffect(() => {
    let vivo = true;
    const promesas = [listarBarrios({ activo: 'true' }), listarComunas()];
    if (esEdicion) promesas.push(obtenerRuta(id));

    Promise.all(promesas)
      .then(([listaBarrios, listaComunas, ruta]) => {
        if (!vivo) return;
        setBarriosDisponibles(listaBarrios);
        setComunas(listaComunas);
        if (esEdicion && ruta) {
          setNombre(ruta.nombre || '');
          setDescripcion(ruta.descripcion || '');
          setTipoServicio(ruta.tipo_servicio || 'recoleccion');
          setEstado(ruta.estado || 'activa');
          setBarriosSel((ruta.barrios || []).map((b) => b.id));
        }
      })
      .catch((err) => {
        if (!vivo || sesionVencida(err)) return;
        if (esEdicion) setNoEncontrada(err.message || 'No pudimos cargar la ruta.');
        else setError(err.message || 'No pudimos cargar los barrios.');
      })
      .finally(() => vivo && setCargando(false));

    return () => {
      vivo = false;
    };
  }, [id, esEdicion, sesionVencida]);

  const setBarrios = useMemo(() => new Set(barriosSel), [barriosSel]);

  const barriosFiltrados = useMemo(() => {
    const q = normalizarTexto(busquedaBarrio);
    return barriosDisponibles.filter((b) => {
      if (filtroComuna && String(b.comuna_id) !== filtroComuna) return false;
      if (!q) return true;
      return normalizarTexto(`${b.nombre} ${b.comuna_nombre || ''}`).includes(q);
    });
  }, [barriosDisponibles, filtroComuna, busquedaBarrio]);

  const toggleBarrio = (barrioId) => {
    setBarriosSel((prev) =>
      prev.includes(barrioId) ? prev.filter((item) => item !== barrioId) : [...prev, barrioId],
    );
    setErrores((prev) => ({ ...prev, barrios: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const nombreLimpio = nombre.trim().replace(/\s+/g, ' ');
    const descLimpia = descripcion.trim();

    const nuevos = {};
    if (nombreLimpio.length < 3) nuevos.nombre = 'El nombre de la ruta debe tener al menos 3 caracteres.';
    else if (nombreLimpio.length > 100) nuevos.nombre = 'El nombre de la ruta no puede superar 100 caracteres.';
    if (descLimpia.length > 500) nuevos.descripcion = 'La descripción no puede superar 500 caracteres.';
    if (barriosSel.length > 60) nuevos.barrios = 'Una ruta no puede tener más de 60 barrios.';

    setErrores(nuevos);
    if (Object.keys(nuevos).length) {
      setError('Revisa los campos marcados.');
      return;
    }

    const payload = {
      nombre: nombreLimpio,
      descripcion: descLimpia || null,
      tipo_servicio: tipoServicio,
      estado,
      barrios: barriosSel,
    };

    setGuardando(true);
    setError('');
    try {
      const r = esEdicion ? await actualizarRuta(id, payload) : await crearRuta(payload);
      const destinoId = r?.datos?.id ?? id;
      navigate(`/rutas/${destinoId}`, {
        state: { mensaje: r?.mensaje || 'Ruta guardada correctamente.' },
      });
    } catch (err) {
      if (sesionVencida(err)) return;
      const { mensaje, campos } = errorParaFormulario(err, 'No pudimos guardar la ruta.');
      setError(mensaje);
      setErrores(campos);
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <section className="byr-page">
        <div className="byr-card byr-form-card">
          <p className="byr-vacio">Cargando formulario de ruta…</p>
        </div>
      </section>
    );
  }

  if (noEncontrada) {
    return (
      <section className="byr-page">
        <div className="byr-card byr-form-card">
          <h1 className="byr-title">Ruta no encontrada</h1>
          <p className="byr-subtitle">{noEncontrada}</p>
          <div className="byr-form-pie">
            <Link to="/barrios" className="byr-btn byr-btn--sec">
              <Icon name="back" size={16} /> Volver a Barrios y Rutas
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="byr-page">
      <nav className="byr-migas" aria-label="Ruta de navegación">
        <Link to="/barrios">Barrios y Rutas</Link>
        <span aria-hidden="true">/</span>
        <span>{esEdicion ? 'Editar ruta' : 'Nueva ruta'}</span>
      </nav>

      <header className="byr-head">
        <div>
          <h1 className="byr-title">{esEdicion ? 'Editar Ruta' : 'Registrar Nueva Ruta'}</h1>
          <p className="byr-subtitle">
            Define el nombre, servicio y los barrios por los que pasa. El trazado se dibuja en el detalle o en el mapa.
          </p>
        </div>
      </header>

      {error && (
        <div className="notice notice--error" role="alert">
          <span className="notice__icon"><Icon name="alert" size={24} /></span>
          <div className="notice__text">
            <strong>{error}</strong>
          </div>
        </div>
      )}

      <form className="byr-card byr-form-card" onSubmit={handleSubmit} noValidate>
        <div className="byr-form-grid">
          <div className={`byr-campo ${errores.nombre ? 'is-error' : ''}`}>
            <label htmlFor="ruta-nombre">
              Nombre de la ruta <em>*</em>
            </label>
            <input
              id="ruta-nombre"
              type="text"
              maxLength={100}
              placeholder="Ej: Ruta 01 · Centro - Cascajal"
              value={nombre}
              onChange={(e) => {
                setNombre(e.target.value);
                setErrores((prev) => ({ ...prev, nombre: undefined }));
              }}
              required
            />
            {errores.nombre && <small>{errores.nombre}</small>}
          </div>

          <div className={`byr-campo ${errores.tipo_servicio ? 'is-error' : ''}`}>
            <label htmlFor="ruta-tipo">
              Tipo de servicio <em>*</em>
            </label>
            <select
              id="ruta-tipo"
              value={tipoServicio}
              onChange={(e) => setTipoServicio(e.target.value)}
            >
              <option value="recoleccion">Recolección</option>
              <option value="barrido">Barrido</option>
            </select>
            {errores.tipo_servicio && <small>{errores.tipo_servicio}</small>}
          </div>

          <div className={`byr-campo ${errores.estado ? 'is-error' : ''}`}>
            <label htmlFor="ruta-estado">Estado inicial</label>
            <select id="ruta-estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
              <option value="activa">Activa</option>
              <option value="suspendida">Suspendida</option>
            </select>
            {errores.estado && <small>{errores.estado}</small>}
          </div>

          <div className={`byr-campo byr-campo--full ${errores.descripcion ? 'is-error' : ''}`}>
            <label htmlFor="ruta-desc">Descripción</label>
            <textarea
              id="ruta-desc"
              rows={3}
              maxLength={500}
              placeholder="Describe el recorrido, sectores clave u observaciones operativas..."
              value={descripcion}
              onChange={(e) => {
                setDescripcion(e.target.value);
                setErrores((prev) => ({ ...prev, descripcion: undefined }));
              }}
            />
            {errores.descripcion && <small>{errores.descripcion}</small>}
          </div>

          <div className={`byr-campo byr-campo--full ${errores.barrios ? 'is-error' : ''}`}>
            <label>Barrios por los que pasa la ruta ({barriosSel.length} seleccionados)</label>
            <div className="byr-selector-barrios">
              <div className="byr-selector-top">
                <label className="byr-search" style={{ flex: 1, minWidth: 210 }}>
                  <Icon name="search" size={16} />
                  <input
                    type="search"
                    placeholder="Filtrar barrios por nombre..."
                    value={busquedaBarrio}
                    onChange={(e) => setBusquedaBarrio(e.target.value)}
                  />
                </label>

                <label className="byr-sel">
                  <span>Comuna</span>
                  <select value={filtroComuna} onChange={(e) => setFiltroComuna(e.target.value)}>
                    <option value="">Todas</option>
                    {comunas.map((c) => (
                      <option key={c.id} value={c.id}>{c.nombre}</option>
                    ))}
                  </select>
                </label>

                {barriosSel.length > 0 && (
                  <button
                    type="button"
                    className="byr-btn byr-btn--sec byr-btn--sm"
                    onClick={() => setBarriosSel([])}
                  >
                    Limpiar selección
                  </button>
                )}
              </div>

              <div className="byr-selector-grid">
                {barriosFiltrados.length === 0 ? (
                  <p className="byr-vacio" style={{ gridColumn: '1 / -1' }}>
                    No hay barrios activos con ese filtro.
                  </p>
                ) : (
                  barriosFiltrados.map((b) => {
                    const marcado = setBarrios.has(b.id);
                    return (
                      <label
                        key={b.id}
                        className={`byr-check-barrio ${marcado ? 'is-checked' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={marcado}
                          onChange={() => toggleBarrio(b.id)}
                        />
                        <span>
                          <b>{b.nombre}</b>
                          <small>{b.comuna_nombre || 'Sin comuna'}</small>
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
            {errores.barrios && <small>{errores.barrios}</small>}
          </div>
        </div>

        <div className="byr-form-pie">
          <Link to={esEdicion ? `/rutas/${id}` : '/barrios'} className="byr-btn byr-btn--sec">
            Cancelar
          </Link>
          <button type="submit" className="byr-btn" disabled={guardando}>
            <Icon name="check" size={17} />
            {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear ruta'}
          </button>
        </div>
      </form>
    </section>
  );
}
