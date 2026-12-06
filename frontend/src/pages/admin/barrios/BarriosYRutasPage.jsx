import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { actualizarBarrio, listarBarrios, listarComunas } from '../../../api/barrios.js';
import { getServiciosHoy } from '../../../api/endpoints.js';
import { cambiarEstadoRuta, listarRutas, normalizarTrazado } from '../../../api/rutas.js';
import Icon from '../../../components/Icon.jsx';
import MapaTrazadoRuta from '../../../components/MapaTrazadoRuta.jsx';
import { useSesionVencida } from '../vehiculos/utilidades.js';
import {
  ZONA_LABEL,
  calcularDistanciaKm,
  enriquecerRuta,
  localidadesDeComunas,
  normalizarTexto,
} from './utilidades.js';
import './barrios.css';

const TIPO_LABEL = { recoleccion: 'Recolección', barrido: 'Barrido' };

export default function BarriosYRutasPage() {
  const location = useLocation();
  const sesionVencida = useSesionVencida();

  const [rutas, setRutas] = useState(null);
  const [barrios, setBarrios] = useState(null);
  const [comunas, setComunas] = useState([]);
  const [serviciosHoy, setServiciosHoy] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState(() => location.state?.mensaje || '');
  const [recarga, setRecarga] = useState(0);
  const [ocupadoId, setOcupadoId] = useState(null);

  // Filtros principales (barra superior acorde a la referencia)
  const [localidadId, setLocalidadId] = useState('');
  const [comunaId, setComunaId] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');

  // Búsquedas independientes de las dos tarjetas derechas
  const [busquedaRuta, setBusquedaRuta] = useState('');
  const [busquedaBarrio, setBusquedaBarrio] = useState('');
  const [rutaSelId, setRutaSelId] = useState(null);
  const [tabTabla, setTabTabla] = useState('rutas');

  useEffect(() => {
    let vivo = true;
    Promise.all([
      listarRutas({ con_trazado: 'true' }),
      listarBarrios({ activo: 'todos' }),
      listarComunas(),
      getServiciosHoy()
        .then((r) => r?.datos ?? r?.data ?? [])
        .catch(() => []),
    ])
      .then(([listaRutas, listaBarrios, listaComunas, listaServicios]) => {
        if (!vivo) return;
        setRutas(listaRutas);
        setBarrios(listaBarrios);
        setComunas(listaComunas);
        setServiciosHoy(Array.isArray(listaServicios) ? listaServicios : []);
        setError('');
      })
      .catch((err) => {
        if (!vivo || sesionVencida(err)) return;
        setRutas([]);
        setBarrios([]);
        setError(err.message || 'No pudimos cargar los barrios y las rutas.');
      })
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [sesionVencida, recarga]);

  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => setAviso(''), 5000);
    return () => clearTimeout(t);
  }, [aviso]);

  const localidades = useMemo(() => localidadesDeComunas(comunas), [comunas]);

  const comunasDisponibles = useMemo(() => {
    if (!localidadId) return comunas;
    return comunas.filter((c) => String(c.localidad_id) === localidadId);
  }, [comunas, localidadId]);

  const mapaBarrios = useMemo(() => {
    const m = new Map();
    (barrios || []).forEach((b) => m.set(b.id, b));
    return m;
  }, [barrios]);

  const servicioPorRuta = useMemo(() => {
    const m = new Map();
    serviciosHoy.forEach((s) => {
      if (s.ruta_id && !m.has(s.ruta_id)) m.set(s.ruta_id, s);
    });
    return m;
  }, [serviciosHoy]);

  const rutasEnriquecidas = useMemo(
    () => (rutas || []).map((r) => enriquecerRuta(r, mapaBarrios)),
    [rutas, mapaBarrios],
  );

  // Filtrado de rutas por Localidad, Comuna, Estado y buscador de ruta/barrio/comuna
  const rutasFiltradas = useMemo(() => {
    const q = normalizarTexto(busquedaRuta);
    return rutasEnriquecidas.filter((r) => {
      if (filtroEstado && r.estado !== filtroEstado) return false;
      if (localidadId && !r.localidadIds.has(Number(localidadId))) return false;
      if (comunaId && !r.comunaIds.has(Number(comunaId))) return false;
      if (!q) return true;
      const textoBarrios = r.barriosDetalle
        .map((b) => `${b.nombre || ''} ${b.comuna_nombre || ''}`)
        .join(' ');
      const texto = normalizarTexto(`${r.nombre} ${r.descripcion || ''} ${r.comunaPrincipal?.nombre || ''} ${textoBarrios}`);
      return texto.includes(q);
    });
  }, [rutasEnriquecidas, filtroEstado, localidadId, comunaId, busquedaRuta]);

  // Ruta seleccionada en el mapa: si la elegida ya no está en el filtro, usa la primera visible
  const rutaSeleccionada = useMemo(() => {
    if (!rutasFiltradas.length) return null;
    return rutasFiltradas.find((r) => r.id === rutaSelId) || rutasFiltradas[0];
  }, [rutasFiltradas, rutaSelId]);

  // Barrios filtrados por Localidad, Comuna y buscador propio
  const barriosFiltrados = useMemo(() => {
    const q = normalizarTexto(busquedaBarrio);
    return (barrios || []).filter((b) => {
      if (localidadId && String(b.localidad_id) !== localidadId) return false;
      if (comunaId && String(b.comuna_id) !== comunaId) return false;
      if (!q) return true;
      return normalizarTexto(`${b.nombre} ${b.comuna_nombre || ''} ${b.localidad_nombre || ''}`).includes(q);
    });
  }, [barrios, localidadId, comunaId, busquedaBarrio]);

  const totalBarriosActivos = useMemo(
    () => (barrios || []).filter((b) => b.activo !== false).length,
    [barrios],
  );

  const comunaSeleccionadaObj = useMemo(
    () => comunas.find((c) => String(c.id) === comunaId) || null,
    [comunas, comunaId],
  );

  const handleCambiarLocalidad = (e) => {
    const nuevaLoc = e.target.value;
    setLocalidadId(nuevaLoc);
    if (nuevaLoc && comunaId) {
      const c = comunas.find((item) => String(item.id) === comunaId);
      if (c && String(c.localidad_id) !== nuevaLoc) setComunaId('');
    }
  };

  async function handleCambiarEstadoRuta(ruta) {
    const nuevoEstado = ruta.estado === 'activa' ? 'suspendida' : 'activa';
    const accion = nuevoEstado === 'suspendida' ? 'suspender' : 'activar';
    const pregunta =
      nuevoEstado === 'suspendida'
        ? `¿Deseas suspender la ruta "${ruta.nombre}"?\n\nDejará de estar disponible para nuevas programaciones.`
        : `¿Deseas activar nuevamente la ruta "${ruta.nombre}"?`;
    if (!window.confirm(pregunta)) return;

    setOcupadoId(`ruta-${ruta.id}`);
    setError('');
    try {
      const r = await cambiarEstadoRuta(ruta.id, nuevoEstado);
      setAviso(r?.mensaje || `Ruta ${accion === 'suspender' ? 'suspendida' : 'activada'} correctamente.`);
      setRecarga((n) => n + 1);
    } catch (err) {
      if (!sesionVencida(err)) setError(err.message || `No pudimos ${accion} la ruta.`);
    } finally {
      setOcupadoId(null);
    }
  }

  async function handleCambiarEstadoBarrio(barrio) {
    const nuevoActivo = !barrio.activo;
    const pregunta = nuevoActivo
      ? `¿Deseas activar el barrio "${barrio.nombre}"?`
      : `¿Deseas desactivar el barrio "${barrio.nombre}"?\n\nNo se elimina del historial, pero quedará inactivo.`;
    if (!window.confirm(pregunta)) return;

    setOcupadoId(`barrio-${barrio.id}`);
    setError('');
    try {
      const r = await actualizarBarrio(barrio.id, { activo: nuevoActivo });
      setAviso(r?.mensaje || 'Estado del barrio actualizado.');
      setRecarga((n) => n + 1);
    } catch (err) {
      if (!sesionVencida(err)) setError(err.message || 'No pudimos actualizar el barrio.');
    } finally {
      setOcupadoId(null);
    }
  }

  const puntosMapa = useMemo(
    () => normalizarTrazado(rutaSeleccionada?.trazado),
    [rutaSeleccionada],
  );
  const kmMapa = useMemo(() => calcularDistanciaKm(puntosMapa), [puntosMapa]);
  const servicioSel = rutaSeleccionada ? servicioPorRuta.get(rutaSeleccionada.id) : null;

  const tituloCobertura = comunaSeleccionadaObj
    ? `Cobertura de Barrios · ${comunaSeleccionadaObj.nombre}`
    : localidadId
      ? `Cobertura de Barrios · ${localidades.find((l) => String(l.id) === localidadId)?.nombre || 'Localidad'}`
      : 'Cobertura de Barrios · Buenaventura';

  return (
    <section className="byr-page">
      <header className="byr-head">
        <div>
          <h1 className="byr-title">Barrios y Rutas · Buenaventura</h1>
          <p className="byr-subtitle">
            {cargando && !barrios
              ? 'Cargando información territorial…'
              : `${localidades.length || 2} Localidades · ${comunas.length || 12} Comunas · ${totalBarriosActivos} Barrios`}
          </p>
        </div>

        <div className="byr-head-actions">
          <Link to="/barrios/nuevo" className="byr-btn byr-btn--sec">
            <Icon name="plus" size={18} /> Nuevo Barrio
          </Link>
          <Link to="/rutas/nueva" className="byr-btn">
            <Icon name="plus" size={18} /> Nueva Ruta
          </Link>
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
      {aviso && <div className="byr-toast" role="status">{aviso}</div>}

      {/* Filtros: Localidad, Comuna, Estado */}
      <div className="byr-filtros-bar" aria-label="Filtros territoriales y de estado">
        <label className="byr-sel">
          <span>Localidad</span>
          <select value={localidadId} onChange={handleCambiarLocalidad}>
            <option value="">Todas</option>
            {localidades.map((l) => (
              <option key={l.id} value={l.id}>{l.nombre}</option>
            ))}
          </select>
        </label>

        <label className="byr-sel">
          <span>Comuna</span>
          <select value={comunaId} onChange={(e) => setComunaId(e.target.value)}>
            <option value="">Todas</option>
            {comunasDisponibles.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </label>

        <label className="byr-sel">
          <span>Estado</span>
          <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
            <option value="">Todos</option>
            <option value="activa">Activa</option>
            <option value="suspendida">Suspendida</option>
          </select>
        </label>
      </div>

      {/* Bloque principal tipo referencia: Mapa a la izquierda + Rutas y Barrios a la derecha */}
      <div className="byr-grid">
        <article className="byr-card byr-mapa-card">
          <div className="byr-mapa-marco">
            <MapaTrazadoRuta
              key={rutaSeleccionada?.id ?? 'sin-ruta'}
              puntos={puntosMapa}
              onCambiar={() => {}}
              deshabilitado
            />

            {rutaSeleccionada ? (
              <div className="byr-mapa-overlay">
                <h2>{rutaSeleccionada.nombre}</h2>
                <p>
                  {rutaSeleccionada.comunaPrincipal
                    ? `${rutaSeleccionada.comunaPrincipal.nombre} · ${ZONA_LABEL[rutaSeleccionada.comunaPrincipal.zona] || ''}`
                    : 'Sin comuna asignada'}
                  {' | '}
                  {rutaSeleccionada.barrios?.length || 0} barrio{rutaSeleccionada.barrios?.length === 1 ? '' : 's'}
                  {puntosMapa.length >= 2 ? ` · ${kmMapa.toFixed(1)} km` : ''}
                </p>
              </div>
            ) : (
              <div className="byr-mapa-overlay">
                <h2>Sin rutas para mostrar</h2>
                <p>Ajusta los filtros o crea una nueva ruta.</p>
              </div>
            )}

            {rutaSeleccionada && puntosMapa.length < 2 && (
              <div className="byr-mapa-sin-trazado">
                Esta ruta aún no tiene trazado dibujado en el mapa
              </div>
            )}
          </div>

          <div className="byr-mapa-pie">
            <div className="byr-mapa-datos">
              {servicioSel ? (
                <>
                  <span className="byr-mapa-dato">
                    Turno: <strong>{servicioSel.hora_inicio} – {servicioSel.hora_fin}</strong>
                  </span>
                  <span className="byr-mapa-sep" aria-hidden="true" />
                  <span className="byr-mapa-dato">
                    Camión: <strong>{servicioSel.vehiculo}</strong>
                  </span>
                </>
              ) : (
                <>
                  <span className="byr-mapa-dato">
                    Servicio: <strong>{rutaSeleccionada ? (TIPO_LABEL[rutaSeleccionada.tipo_servicio] || rutaSeleccionada.tipo_servicio) : '—'}</strong>
                  </span>
                  <span className="byr-mapa-sep" aria-hidden="true" />
                  <span className="byr-mapa-dato">
                    Puntos: <strong>{puntosMapa.length}</strong>
                  </span>
                </>
              )}
              <span className="byr-mapa-sep" aria-hidden="true" />
              <span className="byr-mapa-dato">
                Estado:{' '}
                {rutaSeleccionada ? (
                  <span className="byr-estado">
                    <u className={`byr-dot byr-dot--${rutaSeleccionada.estado === 'activa' ? 'ok' : 'idle'}`} />
                    <strong>{rutaSeleccionada.estado === 'activa' ? 'Activa' : 'Suspendida'}</strong>
                  </span>
                ) : (
                  <strong>—</strong>
                )}
              </span>
            </div>

            {rutaSeleccionada && (
              <div className="byr-mapa-enlaces">
                <Link to={`/rutas/${rutaSeleccionada.id}`} className="byr-btn byr-btn--sm">
                  Ver detalle <Icon name="arrow" size={14} />
                </Link>
                <Link to={`/rutas/${rutaSeleccionada.id}/editar`} className="byr-btn byr-btn--sec byr-btn--sm">
                  <Icon name="pencil" size={14} /> Editar
                </Link>
              </div>
            )}
          </div>
        </article>

        <div className="byr-lado">
          {/* Tarjeta superior derecha: Rutas */}
          <section className="byr-card byr-panel-card" aria-label="Listado rápido de rutas">
            <label className="byr-search">
              <Icon name="search" size={17} />
              <input
                type="search"
                placeholder="Buscar barrio, comuna o ruta..."
                value={busquedaRuta}
                onChange={(e) => setBusquedaRuta(e.target.value)}
              />
            </label>

            <ul className="byr-rutas-lista">
              {cargando && !rutas && <li className="byr-vacio">Cargando rutas…</li>}
              {!cargando && rutasFiltradas.length === 0 && (
                <li className="byr-vacio">No hay rutas con esos filtros.</li>
              )}
              {rutasFiltradas.map((r) => {
                const srv = servicioPorRuta.get(r.id);
                const esConflicto = srv?.estado === 'conflicto';
                const dotClase = esConflicto ? 'warn' : r.estado === 'activa' ? 'ok' : 'idle';
                const textoEstado = esConflicto ? 'Conflicto' : r.estado === 'activa' ? 'Activa' : 'Suspendida';
                const seleccionada = rutaSeleccionada?.id === r.id;

                return (
                  <li
                    key={r.id}
                    className={`byr-ruta-item ${seleccionada ? 'is-sel' : ''}`}
                    onClick={() => setRutaSelId(r.id)}
                  >
                    <div className="byr-ruta-item__info">
                      <b>{r.nombre}</b>
                      <span className="byr-ruta-item__meta">
                        <span>{r.barrios?.length || 0} barrio{r.barrios?.length === 1 ? '' : 's'}</span>
                        <span>·</span>
                        <span className="byr-estado">
                          <u className={`byr-dot byr-dot--${dotClase}`} />
                          {textoEstado}
                        </span>
                      </span>
                    </div>
                    <Link
                      to={`/rutas/${r.id}`}
                      className="byr-ver-link"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Ver <Icon name="arrow" size={14} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Tarjeta inferior derecha: Cobertura de Barrios */}
          <section className="byr-card byr-panel-card" aria-label="Cobertura de barrios">
            <div className="byr-panel-head">
              <h2>{tituloCobertura}</h2>
              <Link to="/barrios/nuevo" className="byr-ver-link">
                + Barrio
              </Link>
            </div>

            <label className="byr-search">
              <Icon name="search" size={17} />
              <input
                type="search"
                placeholder="Buscar barrio..."
                value={busquedaBarrio}
                onChange={(e) => setBusquedaBarrio(e.target.value)}
              />
            </label>

            <ul className="byr-barrios-lista">
              {cargando && !barrios && <li className="byr-vacio">Cargando barrios…</li>}
              {!cargando && barriosFiltrados.length === 0 && (
                <li className="byr-vacio">No se encontraron barrios.</li>
              )}
              {barriosFiltrados.map((b) => {
                const activo = b.activo !== false;
                const cubierto = activo && Number(b.total_rutas) > 0;
                const dotClase = !activo ? 'idle' : cubierto ? 'ok' : 'warn';
                const estadoTxt = !activo ? 'Inactivo' : cubierto ? 'Cubierto' : 'Pendiente';

                return (
                  <li key={b.id} className="byr-barrio-item">
                    <div className="byr-barrio-nombre">
                      <strong>{b.nombre}</strong>
                      {!comunaId && (
                        <small>{b.comuna_nombre || 'Sin comuna'}</small>
                      )}
                    </div>
                    <div className="byr-barrio-right">
                      <span className="byr-estado">
                        <u className={`byr-dot byr-dot--${dotClase}`} />
                        {estadoTxt}
                      </span>
                      <Link
                        to={`/barrios/${b.id}/editar`}
                        className="byr-icon-btn"
                        title={`Editar ${b.nombre}`}
                        aria-label={`Editar ${b.nombre}`}
                      >
                        <Icon name="pencil" size={14} />
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="byr-panel-footer">
              <Link
                to="/mapa-rutas"
                state={rutaSeleccionada ? { rutaId: rutaSeleccionada.id } : undefined}
                className="byr-footer-link"
              >
                Ver en Mapa de Rutas <Icon name="arrow" size={15} />
              </Link>
            </div>
          </section>
        </div>
      </div>

      {/* Tabla completa de gestión: activar/suspender rutas con confirmación y estado visible + gestión de barrios */}
      <section className="byr-card byr-gestion-card" aria-label="Tabla de gestión de rutas y barrios">
        <div className="byr-gestion-head">
          <div className="byr-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tabTabla === 'rutas'}
              className={`byr-tab ${tabTabla === 'rutas' ? 'is-active' : ''}`}
              onClick={() => setTabTabla('rutas')}
            >
              Rutas ({rutasFiltradas.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tabTabla === 'barrios'}
              className={`byr-tab ${tabTabla === 'barrios' ? 'is-active' : ''}`}
              onClick={() => setTabTabla('barrios')}
            >
              Barrios y Sectores ({barriosFiltrados.length})
            </button>
          </div>

          <div className="byr-head-actions">
            {tabTabla === 'rutas' ? (
              <Link to="/rutas" className="byr-ver-link">
                Ir a vista completa de Rutas <Icon name="arrow" size={14} />
              </Link>
            ) : (
              <Link to="/barrios/nuevo" className="byr-btn byr-btn--sm">
                <Icon name="plus" size={14} /> Registrar barrio
              </Link>
            )}
          </div>
        </div>

        {tabTabla === 'rutas' ? (
          <div className="tablewrap">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Ruta</th>
                  <th>Servicio</th>
                  <th>Comuna / Barrios</th>
                  <th>Trazado</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rutasFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="vacio">No hay rutas registradas con los filtros actuales.</td>
                  </tr>
                ) : (
                  rutasFiltradas.map((r) => {
                    const activa = r.estado === 'activa';
                    const ocupada = ocupadoId === `ruta-${r.id}`;
                    return (
                      <tr key={r.id} className={`row row--${activa ? 'ok' : 'idle'}`}>
                        <td>
                          <b>{r.nombre}</b>
                          <small>{r.descripcion || 'Sin descripción'}</small>
                        </td>
                        <td>
                          <span className={`byr-pill byr-pill--${r.tipo_servicio}`}>
                            {TIPO_LABEL[r.tipo_servicio] || r.tipo_servicio}
                          </span>
                        </td>
                        <td>
                          <b>{r.comunaPrincipal?.nombre || 'Sin comuna'}</b>
                          <small>{r.barrios?.length || 0} barrio{r.barrios?.length === 1 ? '' : 's'}</small>
                        </td>
                        <td>{r.tiene_trazado ? `${r.total_puntos} puntos` : 'Sin trazado'}</td>
                        <td>
                          <span className={`byr-pill byr-pill--${r.estado}`}>
                            <u className={`byr-dot byr-dot--${activa ? 'ok' : 'danger'}`} />
                            {activa ? 'Activa' : 'Suspendida'}
                          </span>
                        </td>
                        <td>
                          <div className="byr-tabla-acciones">
                            <Link to={`/rutas/${r.id}`} className="byr-btn byr-btn--sec byr-btn--sm">
                              Detalle
                            </Link>
                            <Link to={`/rutas/${r.id}/editar`} className="byr-btn byr-btn--sec byr-btn--sm">
                              Editar
                            </Link>
                            <button
                              type="button"
                              disabled={ocupada}
                              onClick={() => handleCambiarEstadoRuta(r)}
                              className={`byr-btn byr-btn--sm ${activa ? 'byr-btn--peligro' : ''}`}
                            >
                              {ocupada ? 'Procesando…' : activa ? 'Suspender' : 'Activar'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="tablewrap">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Barrio / Sector</th>
                  <th>Comuna</th>
                  <th>Localidad</th>
                  <th>Rutas / Puntos</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {barriosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="vacio">No hay barrios registrados con los filtros actuales.</td>
                  </tr>
                ) : (
                  barriosFiltrados.map((b) => {
                    const activo = b.activo !== false;
                    const ocupada = ocupadoId === `barrio-${b.id}`;
                    return (
                      <tr key={b.id} className={`row row--${activo ? 'ok' : 'idle'}`}>
                        <td><b>{b.nombre}</b></td>
                        <td>{b.comuna_nombre || 'Sin comuna'}</td>
                        <td>{b.localidad_nombre || '—'}</td>
                        <td>{b.total_rutas} ruta{b.total_rutas === 1 ? '' : 's'} · {b.total_puntos} pts</td>
                        <td>
                          <span className={`byr-pill byr-pill--${activo ? 'activa' : 'suspendida'}`}>
                            <u className={`byr-dot byr-dot--${activo ? 'ok' : 'danger'}`} />
                            {activo ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                        <td>
                          <div className="byr-tabla-acciones">
                            <Link to={`/barrios/${b.id}/editar`} className="byr-btn byr-btn--sec byr-btn--sm">
                              Editar
                            </Link>
                            <button
                              type="button"
                              disabled={ocupada}
                              onClick={() => handleCambiarEstadoBarrio(b)}
                              className={`byr-btn byr-btn--sm ${activo ? 'byr-btn--peligro' : ''}`}
                            >
                              {ocupada ? 'Procesando…' : activo ? 'Desactivar' : 'Activar'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}
