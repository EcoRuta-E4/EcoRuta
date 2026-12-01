import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../../../components/Icon.jsx';
import { activarVehiculo, desactivarVehiculo, listarVehiculos } from '../../../api/vehiculos.js';
import { capacidadTexto, fechaCorta, imagenDe, infoEstado, useSesionVencida } from './utilidades.js';
import './vehiculos.css';

const ITEMS_POR_PAGINA = 6;

export default function VehiculosPage() {
  const navigate = useNavigate();
  const sesionVencida = useSesionVencida();

  const [vehiculos, setVehiculos] = useState(null); // null = cargando
  const [error, setError] = useState('');
  const [recarga, setRecarga] = useState(0);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroRegistro, setFiltroRegistro] = useState('activos');
  const [filtroCapacidad, setFiltroCapacidad] = useState('todos');
  const [paginaActual, setPaginaActual] = useState(1);
  const [notificacion, setNotificacion] = useState(null);
  const [ocupadoId, setOcupadoId] = useState(null);

  // Lista real desde GET /api/admin/vehiculos?activo=todos (ECO-8).
  useEffect(() => {
    let vivo = true;
    listarVehiculos()
      .then((lista) => vivo && setVehiculos(lista))
      .catch((err) => {
        if (!vivo || sesionVencida(err)) return;
        setVehiculos([]);
        setError(err.message || 'No pudimos cargar los vehículos.');
      });
    return () => {
      vivo = false;
    };
  }, [sesionVencida, recarga]);

  useEffect(() => {
    if (!notificacion) return undefined;
    const t = setTimeout(() => setNotificacion(null), 5000);
    return () => clearTimeout(t);
  }, [notificacion]);

  const lista = useMemo(() => vehiculos || [], [vehiculos]);

  // Indicadores de la flota activa (los inactivos no cuentan).
  const indicadores = useMemo(() => {
    const activos = lista.filter((v) => v.activo);
    const contar = (estado) => activos.filter((v) => v.estado === estado).length;
    return {
      disponibles: contar('disponible'),
      en_servicio: contar('en_servicio'),
      mantenimiento: contar('mantenimiento'),
      fuera_de_servicio: contar('fuera_de_servicio'),
    };
  }, [lista]);

  // Opciones de capacidad según los datos reales.
  const capacidades = useMemo(
    () => [...new Set(lista.map((v) => v.capacidad_toneladas).filter((c) => c !== null && c !== undefined))].sort((a, b) => a - b),
    [lista],
  );

  const vehiculosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    // La placa se guarda sin guiones (ABC123): buscar "LFL-420" también encuentra LFL420.
    const qPlaca = q.replace(/[\s-]/g, '');
    return lista.filter((v) => {
      if (filtroRegistro === 'activos' && !v.activo) return false;
      if (filtroRegistro === 'inactivos' && v.activo) return false;
      if (filtroEstado !== 'todos' && v.estado !== filtroEstado) return false;
      if (filtroCapacidad !== 'todos' && String(v.capacidad_toneladas) !== filtroCapacidad) return false;
      if (!q) return true;
      const texto = `${v.placa} ${v.numero_interno || ''} ${v.marca || ''} ${v.modelo || ''}`.toLowerCase();
      return texto.includes(q) || (qPlaca && v.placa.toLowerCase().includes(qPlaca));
    });
  }, [lista, busqueda, filtroEstado, filtroRegistro, filtroCapacidad]);

  const totalPaginas = Math.ceil(vehiculosFiltrados.length / ITEMS_POR_PAGINA) || 1;
  const pagina = Math.min(paginaActual, totalPaginas);
  const vehiculosPaginados = vehiculosFiltrados.slice((pagina - 1) * ITEMS_POR_PAGINA, pagina * ITEMS_POR_PAGINA);

  // Cambiar un filtro vuelve a la página 1.
  const conFiltro = (setter) => (e) => {
    setter(e.target.value);
    setPaginaActual(1);
  };

  const limpiarFiltros = () => {
    setBusqueda('');
    setFiltroEstado('todos');
    setFiltroRegistro('activos');
    setFiltroCapacidad('todos');
    setPaginaActual(1);
  };

  // Desactivar no borra (RF-07): PATCH /:id/desactivar deja activo = false. Reactivar lo devuelve.
  async function handleCambiarActivo(vehiculo) {
    if (vehiculo.activo) {
      const seguro = window.confirm(
        `¿Deseas desactivar el vehículo con placa ${vehiculo.placa}?\n\nPasará a inactivo, pero su registro se conserva en el historial (RF-07).`,
      );
      if (!seguro) return;
    }
    setOcupadoId(vehiculo.id);
    setError('');
    try {
      const r = vehiculo.activo ? await desactivarVehiculo(vehiculo.id) : await activarVehiculo(vehiculo.id);
      setNotificacion(r?.mensaje || 'Cambios guardados.');
      setRecarga((n) => n + 1);
    } catch (err) {
      if (!sesionVencida(err)) setError(err.message || 'No pudimos cambiar el vehículo.');
    } finally {
      setOcupadoId(null);
    }
  }

  const cargando = vehiculos === null;

  return (
    <div className="vehiculos-page">
      {/* Encabezado del módulo */}
      <header className="vehiculos-head">
        <div className="vehiculos-head__text">
          <h1 className="vehiculos-title">Gestión de Vehículos · Buenaventura</h1>
          <p className="vehiculos-subtitle">2 Localidades · 12 Comunas · 104 Barrios</p>
        </div>
        <button type="button" className="btn-registrar" onClick={() => navigate('/vehiculos/nuevo')}>
          <Icon name="plus" size={18} stroke={2.2} />
          <span>Registrar Vehículo</span>
        </button>
      </header>

      {/* Panel de resumen, búsqueda y filtros */}
      <section className="vehiculos-panel" aria-label="Filtros y resumen de flota">
        <div className="vehiculos-kpis">
          {[
            ['disponibles', 'Disponibles', '#1E9F67'],
            ['en_servicio', 'En servicio', '#12654B'],
            ['mantenimiento', 'Mantenimiento', '#F0A727'],
            ['fuera_de_servicio', 'Fuera de servicio', '#A2A2A0'],
          ].map(([clave, texto, color]) => (
            <div className="kpi-item" key={clave}>
              <span className="kpi-dot" style={{ backgroundColor: color }} />
              <span className="kpi-text">{cargando ? '—' : indicadores[clave]} {texto}</span>
            </div>
          ))}
        </div>

        <div className="vehiculos-controls">
          <div className="search-box">
            <Icon name="search" size={17} />
            <input
              type="text"
              placeholder="Buscar por placa, marca o modelo..."
              value={busqueda}
              onChange={conFiltro(setBusqueda)}
              aria-label="Buscar vehículos"
            />
          </div>

          <div className="filter-select-wrap select-estado">
            <select value={filtroEstado} onChange={conFiltro(setFiltroEstado)} aria-label="Filtrar por estado">
              <option value="todos">Estado: Todos</option>
              <option value="en_servicio">En servicio</option>
              <option value="disponible">Disponible</option>
              <option value="mantenimiento">Mantenimiento</option>
              <option value="fuera_de_servicio">Fuera de servicio</option>
            </select>
            <Icon name="down" size={14} stroke={2} />
          </div>

          {/* Antes era "Tipo", pero esa columna no existe en la tabla vehiculos. */}
          <div className="filter-select-wrap select-tipo">
            <select value={filtroRegistro} onChange={conFiltro(setFiltroRegistro)} aria-label="Filtrar por registro activo o inactivo">
              <option value="activos">Registro: Activos</option>
              <option value="inactivos">Inactivos</option>
              <option value="todos">Activos e inactivos</option>
            </select>
            <Icon name="down" size={14} stroke={2} />
          </div>

          <div className="filter-select-wrap select-capacidad">
            <select value={filtroCapacidad} onChange={conFiltro(setFiltroCapacidad)} aria-label="Filtrar por capacidad">
              <option value="todos">Capacidad: Todos</option>
              {capacidades.map((c) => (
                <option key={c} value={String(c)}>{c} ton</option>
              ))}
            </select>
            <Icon name="down" size={14} stroke={2} />
          </div>
        </div>
      </section>

      {error && (
        <div className="form-page__alert" role="alert">
          <Icon name="alert" size={18} />
          <span>{error}</span>
          <button type="button" className="btn-limpiar" onClick={() => { setError(''); setRecarga((n) => n + 1); }}>
            Intentar de nuevo
          </button>
        </div>
      )}

      {notificacion && (
        <div className="vehiculos-toast" role="status">
          <Icon name="check" size={18} stroke={2.5} />
          <span>{notificacion}</span>
        </div>
      )}

      {/* Cuadrícula de tarjetas (3 columnas x 2 filas) */}
      <section className="vehiculos-grid" aria-label="Listado de vehículos" aria-busy={cargando}>
        {cargando ? (
          <div className="vehiculos-empty"><p>Cargando vehículos…</p></div>
        ) : vehiculosPaginados.length === 0 ? (
          <div className="vehiculos-empty">
            <Icon name="vehiculos" size={48} stroke={1.4} />
            <p>{lista.length ? 'No se encontraron vehículos con los filtros seleccionados.' : 'Todavía no hay vehículos registrados.'}</p>
            {lista.length > 0 && (
              <button type="button" className="btn-limpiar" onClick={limpiarFiltros}>
                Restablecer filtros
              </button>
            )}
          </div>
        ) : (
          vehiculosPaginados.map((v) => {
            const badge = infoEstado(v.estado);
            return (
              <article key={v.id} className={`truck-card ${v.activo ? '' : 'truck-card--inactiva'}`}>
                <div className="truck-card__top">
                  {/* Imagen de referencia: la tabla vehiculos no guarda fotos */}
                  <div className="truck-card__photo-wrap">
                    <img src={imagenDe(v)} alt="" className="truck-card__photo" loading="lazy" />
                  </div>

                  <div className="truck-card__info">
                    <div className="truck-card__heading">
                      <strong className="truck-card__title">{v.placa}{v.marca ? ` · ${v.marca}` : ''}</strong>
                      <span className="truck-card__subtitle">
                        {[v.modelo, v.numero_interno && `N° ${v.numero_interno}`].filter(Boolean).join(' · ') || 'Sin modelo registrado'}
                      </span>
                    </div>

                    <div className="truck-card__badge-row">
                      {v.activo ? (
                        <span className={`truck-pill ${badge.clase}`}>
                          <span className="truck-pill__dot" style={{ backgroundColor: badge.dot }} />
                          {badge.label}
                        </span>
                      ) : (
                        <span className="truck-pill pill-inactivo">
                          <span className="truck-pill__dot" />
                          Inactivo
                        </span>
                      )}
                    </div>

                    <div className="truck-card__meta">
                      <div className="meta-line">
                        <Icon name="weight" size={14} />
                        <span>{capacidadTexto(v)}</span>
                      </div>
                      <div className="meta-line">
                        <Icon name="calendar" size={14} />
                        <span>Registro: {fechaCorta(v.creado_en)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="truck-card__actions">
                  <button
                    type="button"
                    className="btn-detalles"
                    onClick={() => navigate(`/vehiculos/${v.id}`)}
                    aria-label={`Ver detalles del vehículo ${v.placa}`}
                  >
                    <Icon name="eye" size={16} stroke={1.8} />
                    <span>Ver detalles</span>
                  </button>

                  <button
                    type="button"
                    className="btn-accion btn-accion--edit"
                    onClick={() => navigate(`/vehiculos/${v.id}/editar`)}
                    title="Editar vehículo"
                    aria-label={`Editar vehículo ${v.placa}`}
                  >
                    <Icon name="pencil" size={15} stroke={2} />
                  </button>

                  <button
                    type="button"
                    className={`btn-accion ${v.activo ? 'btn-accion--delete' : 'btn-accion--restore'}`}
                    onClick={() => handleCambiarActivo(v)}
                    disabled={ocupadoId === v.id}
                    title={v.activo ? 'Desactivar vehículo' : 'Reactivar vehículo'}
                    aria-label={`${v.activo ? 'Desactivar' : 'Reactivar'} vehículo ${v.placa}`}
                  >
                    <Icon name={v.activo ? 'trash' : 'check'} size={15} stroke={2} />
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Paginación */}
      <footer className="vehiculos-pagination">
        <button
          type="button"
          className={`pag-btn pag-btn--nav ${pagina === 1 ? 'pag-btn--disabled' : ''}`}
          disabled={pagina === 1}
          onClick={() => setPaginaActual(Math.max(1, pagina - 1))}
          aria-label="Página anterior"
        >
          <Icon name="chevronLeft" size={16} stroke={2.2} />
        </button>

        {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((num) => (
          <button
            key={num}
            type="button"
            className={`pag-btn pag-btn--num ${pagina === num ? 'is-active' : ''}`}
            onClick={() => setPaginaActual(num)}
            aria-label={`Página ${num}`}
            aria-current={pagina === num ? 'page' : undefined}
          >
            {num}
          </button>
        ))}

        <button
          type="button"
          className={`pag-btn pag-btn--nav ${pagina === totalPaginas ? 'pag-btn--disabled' : ''}`}
          disabled={pagina === totalPaginas}
          onClick={() => setPaginaActual(Math.min(totalPaginas, pagina + 1))}
          aria-label="Página siguiente"
        >
          <Icon name="chevronRight" size={16} stroke={2.2} />
        </button>
      </footer>
    </div>
  );
}
