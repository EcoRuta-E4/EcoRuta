import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import Icon from '../../../components/Icon.jsx';
import { activarVehiculo, desactivarVehiculo, obtenerVehiculo } from '../../../api/vehiculos.js';
import MapaReferencia from './MapaReferencia.jsx';
import { capacidadTexto, fechaCorta, habilitadoParaProgramar, imagenDe, infoEstado, useSesionVencida } from './utilidades.js';
import './vehiculos.css';

/** /vehiculos/:id — ficha del vehículo con datos reales (GET /api/admin/vehiculos/:id). */
export default function DetalleVehiculoPage() {
  const { id } = useParams();
  return <FichaVehiculo key={id} id={id} />;
}

function FichaVehiculo({ id }) {
  const navigate = useNavigate();
  const location = useLocation();
  const sesionVencida = useSesionVencida();

  const [vehiculo, setVehiculo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [mensaje, setMensaje] = useState(() => location.state?.mensaje || null); // viene del formulario al guardar
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let vivo = true;
    obtenerVehiculo(id)
      .then((v) => vivo && setVehiculo(v))
      .catch((err) => {
        if (vivo && !sesionVencida(err)) setErrorCarga(err.message || 'No pudimos cargar el vehículo.');
      })
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [id, sesionVencida]);

  useEffect(() => {
    if (!mensaje) return undefined;
    const t = setTimeout(() => setMensaje(null), 5000);
    return () => clearTimeout(t);
  }, [mensaje]);

  if (cargando) {
    return <div className="vehiculos-detalle-page"><div className="vehiculos-empty"><p>Cargando vehículo…</p></div></div>;
  }

  if (!vehiculo) {
    return (
      <div className="vehiculos-detalle-page">
        <div className="detalle-not-found">
          <Icon name="vehiculos" size={52} stroke={1.4} />
          <h2>Vehículo no encontrado</h2>
          <p>{errorCarga || 'No existe un vehículo con ese identificador.'}</p>
          <Link to="/vehiculos" className="btn-volver-listado">
            <Icon name="back" size={16} />
            <span>Volver al listado de vehículos</span>
          </Link>
        </div>
      </div>
    );
  }

  const estadoInfo = infoEstado(vehiculo.estado);
  const estaActivo = vehiculo.activo !== false;
  const habilitado = habilitadoParaProgramar(vehiculo);

  // Desactivar no borra (RF-07): PATCH /:id/desactivar deja activo = false. Reactivar lo devuelve.
  async function handleToggleActivo() {
    if (estaActivo) {
      const confirmar = window.confirm(
        `¿Deseas desactivar el vehículo con placa ${vehiculo.placa}?\n\nSu registro se conserva en el historial (RF-07), pero dejará de estar activo.`,
      );
      if (!confirmar) return;
    }
    setOcupado(true);
    setError('');
    try {
      const r = estaActivo ? await desactivarVehiculo(vehiculo.id) : await activarVehiculo(vehiculo.id);
      setVehiculo(r?.datos ?? { ...vehiculo, activo: !estaActivo });
      setMensaje(r?.mensaje || 'Cambios guardados.');
    } catch (err) {
      if (!sesionVencida(err)) setError(err.message || 'No pudimos cambiar el vehículo.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="vehiculos-detalle-page">
      <header className="detalle-topbar">
        <div className="detalle-topbar__left">
          <div className="detalle-topbar__icon">
            <Icon name="vehiculos" size={24} stroke={1.8} />
          </div>
          <div>
            <h1 className="detalle-topbar__module">Vehículos</h1>
            <p className="detalle-topbar__sub">Gestión de Flota · Buenaventura</p>
          </div>
        </div>

        {/* Clase propia: .btn-bell es la campana del dashboard y no se debe redefinir */}
        <button type="button" className="vehiculos-bell" aria-label="Notificaciones">
          <Icon name="bell" size={20} stroke={1.8} />
        </button>
      </header>

      <nav className="form-breadcrumb detalle-breadcrumb" aria-label="Migas de pan">
        <Link to="/dashboard" className="breadcrumb-link" aria-label="Dashboard">
          <Icon name="home" size={15} />
        </Link>
        <span className="breadcrumb-sep">&gt;</span>
        <Link to="/vehiculos" className="breadcrumb-link">Vehículos</Link>
        <span className="breadcrumb-sep">&gt;</span>
        <span className="breadcrumb-current">
          Detalle del vehículo <strong>{vehiculo.placa}</strong>
        </span>
      </nav>

      {mensaje && (
        <div className="vehiculos-toast" role="status">
          <Icon name="check" size={18} stroke={2.4} />
          <span>{mensaje}</span>
        </div>
      )}
      {error && (
        <div className="form-page__alert" role="alert">
          <Icon name="alert" size={18} />
          <span>{error}</span>
        </div>
      )}

      {!estaActivo && (
        <div className="detalle-inactive-banner" role="alert">
          <Icon name="alert" size={18} />
          <span>
            Este vehículo se encuentra <strong>Desactivado (inactivo)</strong>. Su ficha permanece en el historial (RF-07)
            y solo aparece en el listado con el filtro de inactivos.
          </span>
        </div>
      )}

      <section className="detalle-sheet">
        <div className="detalle-sheet__head">
          <div className="detalle-sheet__title-wrap">
            <button type="button" className="btn-square-back" onClick={() => navigate('/vehiculos')} aria-label="Volver al listado">
              <Icon name="back" size={18} stroke={2.2} />
            </button>
            <div>
              <h2 className="detalle-sheet__title">
                {vehiculo.placa}{vehiculo.marca ? ` · ${vehiculo.marca}` : ''} {vehiculo.modelo || ''}
              </h2>
              <p className="detalle-sheet__subtitle">
                N° Interno: {vehiculo.numero_interno || 'Sin asignar'} · Buenaventura
              </p>
            </div>
          </div>

          <div className="detalle-sheet__actions">
            <Link to="/vehiculos" className="btn-volver-catalogo">
              <Icon name="back" size={15} stroke={2} />
              <span>Volver al listado</span>
            </Link>

            <button type="button" className="btn-editar-detalle" onClick={() => navigate(`/vehiculos/${vehiculo.id}/editar`)}>
              <Icon name="pencil" size={15} stroke={2} />
              <span>Editar vehículo</span>
            </button>

            <button
              type="button"
              className={estaActivo ? 'btn-desactivar-detalle' : 'btn-reactivar-detalle'}
              onClick={handleToggleActivo}
              disabled={ocupado}
            >
              <Icon name={estaActivo ? 'trash' : 'check'} size={15} stroke={2} />
              <span>{estaActivo ? 'Desactivar' : 'Reactivar'}</span>
            </button>
          </div>
        </div>

        <div className="detalle-sheet__grid">
          {/* Columna izquierda: imagen de referencia + ficha técnica */}
          <div className="detalle-card detalle-card--info">
            <div className="detalle-info-left">
              <div className="detalle-photo-stage">
                <img src={imagenDe(vehiculo)} alt="" className="detalle-photo-img" />
              </div>
              <p className="detalle-photo-nota">Imagen de referencia</p>

              <div className="detalle-mini-box">
                <div className="detalle-mini-box__icon">
                  <Icon name="clipboard" size={18} stroke={1.8} />
                </div>
                <div>
                  <span className="detalle-mini-box__label">Número interno</span>
                  <strong className="detalle-mini-box__val">{vehiculo.numero_interno || 'No asignado'}</strong>
                </div>
              </div>
            </div>

            <div className="detalle-info-right">
              <div className="detalle-field-card">
                <span className="detalle-field-card__lbl">Placa única:</span>
                <div className="detalle-field-card__val-row">
                  <strong>{vehiculo.placa}</strong>
                  <span className="badge-verified" title="La base de datos no permite placas repetidas">
                    <Icon name="check" size={12} stroke={3} />
                  </span>
                </div>
              </div>

              <div className="detalle-field-card">
                <div className="detalle-field-card__inline">
                  <span className="detalle-field-card__lbl">Estado operativo:</span>
                  <span className="truck-pill" style={{ backgroundColor: estadoInfo.bg, color: estadoInfo.color }}>
                    <span className="truck-pill__dot" style={{ backgroundColor: estadoInfo.dot }} />
                    {estadoInfo.label}
                  </span>
                </div>
                <span className="detalle-field-card__sub">{estadoInfo.desc}</span>
              </div>

              <div className="detalle-field-card">
                <div className="detalle-field-card__inline">
                  <span className="detalle-field-card__lbl">Registro en sistema:</span>
                  <span className={`pill-activo ${estaActivo ? 'is-active' : 'is-inactive'}`}>
                    <span className="truck-pill__dot" />
                    {estaActivo ? 'Activo' : 'Inactivo (Desactivado)'}
                  </span>
                </div>
              </div>

              <div className="detalle-field-card">
                <span className="detalle-field-card__lbl">Capacidad:</span>
                <strong className="detalle-field-card__val">{capacidadTexto(vehiculo)}</strong>
              </div>

              <div className="detalle-field-card">
                <span className="detalle-field-card__lbl">Marca / Modelo:</span>
                <strong className="detalle-field-card__val">
                  {[vehiculo.marca, vehiculo.modelo].filter(Boolean).join(' ') || 'No registrado'}
                </strong>
              </div>

              <div className="detalle-field-card">
                <span className="detalle-field-card__lbl">Fecha de registro:</span>
                <strong className="detalle-field-card__val">{fechaCorta(vehiculo.creado_en)}</strong>
              </div>
            </div>
          </div>

          {/* Columna derecha: contexto de operación */}
          <div className="detalle-card detalle-card--map">
            <div className="detalle-map-box">
              <MapaReferencia color={estaActivo ? estadoInfo.dot : '#A2A2A0'} />
              <div className="detalle-map-badge">
                <span className="truck-pill__dot" style={{ backgroundColor: estadoInfo.dot }} />
                <span>{vehiculo.placa} · {estaActivo ? estadoInfo.label : 'Inactivo'}</span>
              </div>
            </div>

            <div className="detalle-map-meta">
              <div className="detalle-meta-row">
                <span className="detalle-meta-row__lbl">Jurisdicción:</span>
                <strong className="detalle-meta-row__val">Distrito Especial de Buenaventura</strong>
              </div>
              <div className="detalle-meta-row">
                <span className="detalle-meta-row__lbl">Capacidad:</span>
                <strong className="detalle-meta-row__val">{capacidadTexto(vehiculo)}</strong>
              </div>
              <div className="detalle-meta-row">
                <span className="detalle-meta-row__lbl">Disponibilidad:</span>
                <span className="detalle-meta-status">
                  <span className="truck-pill__dot" style={{ backgroundColor: habilitado ? '#1E9F67' : '#d92d20' }} />
                  <span>{habilitado ? 'Habilitado para programación' : 'No disponible para programación'}</span>
                </span>
              </div>
            </div>

            <div className="detalle-map-footer">
              <span className="detalle-map-nota">Mapa de referencia: la ubicación en vivo llega con la simulación GPS.</span>
              <Link to="/mapa-rutas" className="detalle-map-link">Ver en mapa de rutas →</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
