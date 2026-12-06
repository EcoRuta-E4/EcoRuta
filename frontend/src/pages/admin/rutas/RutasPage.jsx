import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { listarBarrios, listarComunas } from '../../../api/barrios.js';
import { cambiarEstadoRuta, listarRutas } from '../../../api/rutas.js';
import Icon from '../../../components/Icon.jsx';
import { useSesionVencida } from '../vehiculos/utilidades.js';
import { enriquecerRuta, normalizarTexto } from '../barrios/utilidades.js';
import '../barrios/barrios.css';

const TIPO_LABEL = { recoleccion: 'Recolección', barrido: 'Barrido' };

/** /rutas — Listado completo de rutas con activar/suspender y estado visible en tabla (ECO-17 / RF-14). */
export default function RutasPage() {
  const location = useLocation();
  const sesionVencida = useSesionVencida();

  const [rutas, setRutas] = useState(null);
  const [barrios, setBarrios] = useState([]);
  const [comunas, setComunas] = useState([]);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState(() => location.state?.mensaje || '');
  const [recarga, setRecarga] = useState(0);
  const [ocupadoId, setOcupadoId] = useState(null);

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [filtroComuna, setFiltroComuna] = useState('');

  useEffect(() => {
    let vivo = true;
    Promise.all([listarRutas(), listarBarrios({ activo: 'todos' }), listarComunas()])
      .then(([listaRutas, listaBarrios, listaComunas]) => {
        if (!vivo) return;
        setRutas(listaRutas);
        setBarrios(listaBarrios);
        setComunas(listaComunas);
        setError('');
      })
      .catch((err) => {
        if (!vivo || sesionVencida(err)) return;
        setRutas([]);
        setError(err.message || 'No pudimos cargar las rutas.');
      });
    return () => {
      vivo = false;
    };
  }, [sesionVencida, recarga]);

  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => setAviso(''), 5000);
    return () => clearTimeout(t);
  }, [aviso]);

  const mapaBarrios = useMemo(() => {
    const m = new Map();
    barrios.forEach((b) => m.set(b.id, b));
    return m;
  }, [barrios]);

  const rutasEnriquecidas = useMemo(
    () => (rutas || []).map((r) => enriquecerRuta(r, mapaBarrios)),
    [rutas, mapaBarrios],
  );

  const filtradas = useMemo(() => {
    const q = normalizarTexto(busqueda);
    return rutasEnriquecidas.filter((r) => {
      if (filtroEstado && r.estado !== filtroEstado) return false;
      if (filtroTipo && r.tipo_servicio !== filtroTipo) return false;
      if (filtroComuna && !r.comunaIds.has(Number(filtroComuna))) return false;
      if (!q) return true;
      const barriosTxt = r.barriosDetalle.map((b) => b.nombre || '').join(' ');
      return normalizarTexto(`${r.nombre} ${r.descripcion || ''} ${barriosTxt}`).includes(q);
    });
  }, [rutasEnriquecidas, busqueda, filtroEstado, filtroTipo, filtroComuna]);

  const activasCount = useMemo(
    () => (rutas || []).filter((r) => r.estado === 'activa').length,
    [rutas],
  );
  const suspendidasCount = useMemo(
    () => (rutas || []).filter((r) => r.estado === 'suspendida').length,
    [rutas],
  );

  async function handleCambiarEstado(ruta) {
    const nuevo = ruta.estado === 'activa' ? 'suspendida' : 'activa';
    const pregunta =
      nuevo === 'suspendida'
        ? `¿Deseas suspender la ruta "${ruta.nombre}"?\n\nDejará de estar disponible para nuevas programaciones.`
        : `¿Deseas activar nuevamente la ruta "${ruta.nombre}"?`;
    if (!window.confirm(pregunta)) return;

    setOcupadoId(ruta.id);
    setError('');
    try {
      const r = await cambiarEstadoRuta(ruta.id, nuevo);
      setAviso(r?.mensaje || 'Estado de la ruta actualizado.');
      setRecarga((n) => n + 1);
    } catch (err) {
      if (!sesionVencida(err)) setError(err.message || 'No pudimos actualizar el estado de la ruta.');
    } finally {
      setOcupadoId(null);
    }
  }

  return (
    <section className="byr-page">
      <nav className="byr-migas" aria-label="Ruta de navegación">
        <Link to="/barrios">Barrios y Rutas</Link>
        <span aria-hidden="true">/</span>
        <span>Rutas</span>
      </nav>

      <header className="byr-head">
        <div>
          <h1 className="byr-title">Gestión de Rutas</h1>
          <p className="byr-subtitle">
            {rutas === null
              ? 'Cargando rutas…'
              : `${rutas.length} rutas registradas · ${activasCount} activas · ${suspendidasCount} suspendidas`}
          </p>
        </div>

        <div className="byr-head-actions">
          <Link to="/barrios" className="byr-btn byr-btn--sec">
            <Icon name="nodes" size={18} /> Ver Barrios y Mapa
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

      <div className="byr-filtros-bar">
        <label className="byr-search" style={{ minWidth: 250, flex: 1, maxWidth: 360 }}>
          <Icon name="search" size={17} />
          <input
            type="search"
            placeholder="Buscar ruta, descripción o barrio..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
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

        <label className="byr-sel">
          <span>Servicio</span>
          <select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)}>
            <option value="">Todos</option>
            <option value="recoleccion">Recolección</option>
            <option value="barrido">Barrido</option>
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

      <section className="byr-card byr-gestion-card">
        <div className="tablewrap">
          <table className="tabla">
            <thead>
              <tr>
                <th>Ruta / Descripción</th>
                <th>Tipo de servicio</th>
                <th>Barrios asignados</th>
                <th>Trazado</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {rutas === null ? (
                <tr><td colSpan={6} className="vacio">Cargando rutas…</td></tr>
              ) : filtradas.length === 0 ? (
                <tr><td colSpan={6} className="vacio">No hay rutas con los filtros seleccionados.</td></tr>
              ) : (
                filtradas.map((r) => {
                  const activa = r.estado === 'activa';
                  const ocupada = ocupadoId === r.id;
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
                        <small>
                          {r.barrios?.length
                            ? `${r.barrios.length} (${r.barrios.slice(0, 2).map((b) => b.nombre).join(', ')}${r.barrios.length > 2 ? '…' : ''})`
                            : 'Sin barrios'}
                        </small>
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
                            onClick={() => handleCambiarEstado(r)}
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
      </section>
    </section>
  );
}
