import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ApiError } from '../../../api/client.js';
import { listarBarrios } from '../../../api/barrios.js';
import {
  cambiarEstadoRuta,
  guardarTrazado,
  normalizarTrazado,
  obtenerRuta,
} from '../../../api/rutas.js';
import Icon from '../../../components/Icon.jsx';
import MapaTrazadoRuta from '../../../components/MapaTrazadoRuta.jsx';
import { fechaCorta, useSesionVencida } from '../vehiculos/utilidades.js';
import { calcularDistanciaKm, enriquecerRuta } from '../barrios/utilidades.js';
import '../barrios/barrios.css';

const TIPO_LABEL = { recoleccion: 'Recolección', barrido: 'Barrido' };

/** /rutas/:id — Detalle de ruta con componente de mapa ECO-18 (ver, dibujar, guardar y reconstruir trazado). */
export default function DetalleRutaPage() {
  const { id } = useParams();
  return <VistaDetalleRuta key={id} id={id} />;
}

function VistaDetalleRuta({ id }) {
  const location = useLocation();
  const sesionVencida = useSesionVencida();

  const [rutaRaw, setRutaRaw] = useState(null);
  const [barrios, setBarrios] = useState([]);
  const [puntos, setPuntos] = useState([]);
  const [guardados, setGuardados] = useState([]);
  const [editandoMapa, setEditandoMapa] = useState(false);

  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState(() => location.state?.mensaje || '');
  const [ocupado, setOcupado] = useState(false);
  const [guardandoTrazado, setGuardandoTrazado] = useState(false);

  useEffect(() => {
    let vivo = true;
    Promise.all([obtenerRuta(id), listarBarrios({ activo: 'todos' }).catch(() => [])])
      .then(([datosRuta, listaBarrios]) => {
        if (!vivo) return;
        setRutaRaw(datosRuta);
        setBarrios(listaBarrios);
        const trazado = normalizarTrazado(datosRuta?.trazado);
        setPuntos(trazado);
        setGuardados(trazado);
      })
      .catch((err) => {
        if (vivo && !sesionVencida(err)) {
          setErrorCarga(err.message || 'No pudimos cargar la ruta.');
        }
      })
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [id, sesionVencida]);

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

  const ruta = useMemo(
    () => (rutaRaw ? enriquecerRuta(rutaRaw, mapaBarrios) : null),
    [rutaRaw, mapaBarrios],
  );

  const km = useMemo(() => calcularDistanciaKm(puntos), [puntos]);
  const hayCambios = JSON.stringify(puntos) !== JSON.stringify(guardados);

  async function handleCambiarEstado() {
    if (!ruta) return;
    const nuevo = ruta.estado === 'activa' ? 'suspendida' : 'activa';
    const pregunta =
      nuevo === 'suspendida'
        ? `¿Deseas suspender la ruta "${ruta.nombre}"?\n\nDejará de estar disponible para nuevas programaciones.`
        : `¿Deseas activar nuevamente la ruta "${ruta.nombre}"?`;
    if (!window.confirm(pregunta)) return;

    setOcupado(true);
    setError('');
    try {
      const r = await cambiarEstadoRuta(ruta.id, nuevo);
      setRutaRaw(r?.datos || { ...rutaRaw, estado: nuevo });
      setAviso(r?.mensaje || 'Estado actualizado.');
    } catch (err) {
      if (!sesionVencida(err)) setError(err.message || 'No pudimos actualizar el estado.');
    } finally {
      setOcupado(false);
    }
  }

  async function handleGuardarTrazado() {
    if (puntos.length < 2) {
      setError('Marca al menos 2 puntos en el mapa para guardar el trazado.');
      return;
    }
    setGuardandoTrazado(true);
    setError('');
    try {
      const { mensaje, datos } = await guardarTrazado(id, puntos);
      const final = normalizarTrazado(datos?.trazado);
      const confirmado = final.length ? final : puntos;
      setRutaRaw(datos || rutaRaw);
      setPuntos(confirmado);
      setGuardados(confirmado);
      setEditandoMapa(false);
      setAviso(mensaje || 'Trazado guardado correctamente.');
    } catch (err) {
      const detalle = err instanceof ApiError ? err.data?.detalles?.[0]?.mensaje : null;
      if (!sesionVencida(err)) setError(detalle || err.message || 'No pudimos guardar el trazado.');
    } finally {
      setGuardandoTrazado(false);
    }
  }

  if (cargando) {
    return (
      <section className="byr-page">
        <div className="byr-card byr-form-card">
          <p className="byr-vacio">Cargando detalle de ruta…</p>
        </div>
      </section>
    );
  }

  if (!ruta) {
    return (
      <section className="byr-page">
        <div className="byr-card byr-form-card">
          <h1 className="byr-title">Ruta no encontrada</h1>
          <p className="byr-subtitle">{errorCarga || 'No existe una ruta registrada con ese identificador.'}</p>
          <div className="byr-form-pie">
            <Link to="/barrios" className="byr-btn byr-btn--sec">
              <Icon name="back" size={16} /> Volver a Barrios y Rutas
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const activa = ruta.estado === 'activa';

  return (
    <section className="byr-page">
      <nav className="byr-migas" aria-label="Ruta de navegación">
        <Link to="/barrios">Barrios y Rutas</Link>
        <span aria-hidden="true">/</span>
        <Link to="/rutas">Rutas</Link>
        <span aria-hidden="true">/</span>
        <span>{ruta.nombre}</span>
      </nav>

      <header className="byr-head">
        <div>
          <h1 className="byr-title">{ruta.nombre}</h1>
          <p className="byr-subtitle">
            {ruta.comunaPrincipal
              ? `${ruta.comunaPrincipal.nombre} · ${ruta.comunaPrincipal.localidad_nombre}`
              : 'Sin comuna asignada'}
            {' · '}
            {ruta.barrios?.length || 0} barrio{ruta.barrios?.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="byr-head-actions">
          <Link to="/barrios" className="byr-btn byr-btn--sec">
            <Icon name="back" size={16} /> Volver
          </Link>
          <Link to={`/rutas/${ruta.id}/editar`} className="byr-btn byr-btn--sec">
            <Icon name="pencil" size={16} /> Editar ruta
          </Link>
          <button
            type="button"
            disabled={ocupado}
            onClick={handleCambiarEstado}
            className={`byr-btn ${activa ? 'byr-btn--peligro' : ''}`}
          >
            {ocupado ? 'Procesando…' : activa ? 'Suspender ruta' : 'Activar ruta'}
          </button>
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

      <div className="byr-detalle-grid">
        <aside className="byr-card byr-detalle-info">
          <div className="byr-panel-head">
            <h2>Información de la ruta</h2>
            <span className={`byr-pill byr-pill--${ruta.estado}`}>
              <u className={`byr-dot byr-dot--${activa ? 'ok' : 'danger'}`} />
              {activa ? 'Activa' : 'Suspendida'}
            </span>
          </div>

          <dl className="byr-detalle-dl">
            <div>
              <dt>Tipo de servicio</dt>
              <dd>
                <span className={`byr-pill byr-pill--${ruta.tipo_servicio}`}>
                  {TIPO_LABEL[ruta.tipo_servicio] || ruta.tipo_servicio}
                </span>
              </dd>
            </div>
            <div>
              <dt>Descripción</dt>
              <dd>{ruta.descripcion || 'Sin descripción registrada.'}</dd>
            </div>
            <div>
              <dt>Trazado en mapa</dt>
              <dd>
                {puntos.length >= 2
                  ? `${puntos.length} puntos · ~${km.toFixed(2)} km`
                  : puntos.length === 1
                    ? '1 punto marcado (faltan al menos 2)'
                    : 'Sin trazado guardado'}
              </dd>
            </div>
            <div>
              <dt>Fecha de creación</dt>
              <dd>{fechaCorta(ruta.creado_en)}</dd>
            </div>
            <div>
              <dt>Barrios por los que pasa ({ruta.barriosDetalle.length})</dt>
              <dd>
                {ruta.barriosDetalle.length === 0 ? (
                  'No tiene barrios asignados todavía.'
                ) : (
                  <div className="byr-chips">
                    {ruta.barriosDetalle.map((b) => (
                      <span key={b.id} className="byr-chip">
                        {b.nombre}
                        {b.comuna_numero ? ` (C${b.comuna_numero})` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </dd>
            </div>
          </dl>

          <div className="byr-panel-footer">
            <Link to="/mapa-rutas" state={{ rutaId: ruta.id }} className="byr-footer-link">
              Abrir en Mapa de Rutas <Icon name="arrow" size={15} />
            </Link>
          </div>
        </aside>

        <section className="byr-card byr-detalle-mapa">
          <div className="byr-detalle-mapa-head">
            <div>
              <h2>Trazado de la ruta en Buenaventura</h2>
              <small style={{ color: '#5a6e73' }}>
                {editandoMapa
                  ? 'Haz clic sobre el mapa para agregar puntos al recorrido y luego guarda el trazado.'
                  : 'Reconstrucción del recorrido guardado. Activa "Editar trazado" para modificar los puntos.'}
              </small>
            </div>

            <div className="byr-head-actions">
              {!editandoMapa ? (
                <button
                  type="button"
                  className="byr-btn byr-btn--sec byr-btn--sm"
                  onClick={() => setEditandoMapa(true)}
                >
                  <Icon name="pencil" size={14} /> Editar trazado
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="byr-btn byr-btn--sec byr-btn--sm"
                    disabled={guardandoTrazado || puntos.length === 0}
                    onClick={() => setPuntos((prev) => prev.slice(0, -1))}
                  >
                    <Icon name="back" size={14} /> Deshacer
                  </button>
                  <button
                    type="button"
                    className="byr-btn byr-btn--sec byr-btn--sm"
                    disabled={guardandoTrazado || puntos.length === 0}
                    onClick={() => setPuntos([])}
                  >
                    <Icon name="trash" size={14} /> Limpiar
                  </button>
                  <button
                    type="button"
                    className="byr-btn byr-btn--sec byr-btn--sm"
                    disabled={guardandoTrazado}
                    onClick={() => {
                      setPuntos(guardados);
                      setEditandoMapa(false);
                      setError('');
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="byr-btn byr-btn--sm"
                    disabled={guardandoTrazado || puntos.length < 2 || !hayCambios}
                    onClick={handleGuardarTrazado}
                  >
                    <Icon name="check" size={14} /> {guardandoTrazado ? 'Guardando…' : 'Guardar trazado'}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="byr-detalle-mapa-box">
            <MapaTrazadoRuta
              puntos={puntos}
              onCambiar={(nuevos) => {
                setError('');
                setPuntos(nuevos);
              }}
              deshabilitado={!editandoMapa || guardandoTrazado}
            />
          </div>
        </section>
      </div>
    </section>
  );
}
