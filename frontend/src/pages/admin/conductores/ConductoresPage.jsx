import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { cambiarEstadoConductor, listarConductores } from '../../../api/conductores.js';
import { getServiciosHoy } from '../../../api/endpoints.js';
import Icon from '../../../components/Icon.jsx';
import ConductorDetalle from './ConductorDetalle.jsx';
import { Avatar, EstadoPill, IconoBuscar } from './piezas.jsx';
import { estadoLicencia, estadoOperativo, nombreCompleto, servicioDeHoy, useSesionVencida } from './utilidades.js';
import './conductores.css';

const FILTROS = [
  { clave: '', etiqueta: 'Todos' },
  { clave: 'en_servicio', etiqueta: 'En servicio' },
  { clave: 'disponible', etiqueta: 'Disponibles' },
  { clave: 'inactivo', etiqueta: 'Inactivos' },
];

export default function ConductoresPage() {
  const sesionVencida = useSesionVencida();
  const [parametros, setParametros] = useSearchParams();

  const [conductores, setConductores] = useState(null);
  const [servicios, setServicios] = useState([]);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState('');
  const [ocupadoId, setOcupadoId] = useState(null);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    let vivo = true;
    listarConductores()
      .then((lista) => vivo && setConductores(lista))
      .catch((err) => {
        if (!vivo || sesionVencida(err)) return;
        setConductores([]);
        setError(err.message || 'No pudimos cargar los conductores.');
      });
    getServiciosHoy()
      .then((r) => vivo && setServicios(r?.datos ?? []))
      .catch(() => vivo && setServicios([]));
    return () => {
      vivo = false;
    };
  }, [sesionVencida, recarga]);

  useEffect(() => {
    if (!exito) return undefined;
    const t = setTimeout(() => setExito(''), 4000);
    return () => clearTimeout(t);
  }, [exito]);

  const fichas = useMemo(
    () =>
      (conductores || []).map((c) => {
        const servicio = servicioDeHoy(c, servicios);
        return { conductor: c, servicio, estado: estadoOperativo(c, servicio), licencia: estadoLicencia(c.vencimiento_licencia) };
      }),
    [conductores, servicios],
  );

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return fichas.filter(({ conductor: c, estado }) => {
      if (filtro && estado.clave !== filtro) return false;
      if (!texto) return true;
      return [nombreCompleto(c), c.documento, c.numero_licencia].some((v) => String(v || '').toLowerCase().includes(texto));
    });
  }, [fichas, busqueda, filtro]);

  const selId = Number(parametros.get('sel'));
  const seleccionada = visibles.find((f) => f.conductor.id === selId) || visibles[0] || null;
  const elegir = (id) => setParametros({ sel: String(id) }, { replace: true });

  const cambiarEstado = async (conductor) => {
    const nuevo = conductor.estado === 'activo' ? 'inactivo' : 'activo';
    const pregunta =
      nuevo === 'inactivo'
        ? `¿Desactivar a ${nombreCompleto(conductor)}? No se borra: deja de estar disponible para la programación.`
        : `¿Activar de nuevo a ${nombreCompleto(conductor)}?`;
    if (!window.confirm(pregunta)) return;
    setOcupadoId(conductor.id);
    setError('');
    try {
      const r = await cambiarEstadoConductor(conductor.id, nuevo);
      setExito(r?.mensaje || (nuevo === 'inactivo' ? 'Conductor desactivado.' : 'Conductor activado.'));
      setRecarga((n) => n + 1);
    } catch (err) {
      if (!sesionVencida(err)) setError(err.message || 'No pudimos cambiar el estado.');
    } finally {
      setOcupadoId(null);
    }
  };

  const cargando = conductores === null;

  return (
    <div className="cond">
      {error && (
        <div className="notice notice--error cond-aviso-global" role="alert">
          <span className="notice__icon"><Icon name="alert" size={24} /></span>
          <div className="notice__text">
            <strong>{error}</strong>
            <p><button type="button" className="link" onClick={() => { setError(''); setRecarga((n) => n + 1); }}>Intentar de nuevo</button></p>
          </div>
        </div>
      )}
      {exito && <div className="cond-toast" role="status">{exito}</div>}

      <div className="cond-directorio">
        <section className="cond-card cond-lista" aria-labelledby="cond-lista-titulo">
          <header className="cond-card__head cond-lista__head">
            <h1 id="cond-lista-titulo">Directorio de Conductores</h1>
            <Link to="/conductores/nuevo" className="cond-btn"><Icon name="plus" size={20} /> Nuevo Conductor</Link>
          </header>

          <label className="cond-buscar">
            <IconoBuscar />
            <span className="cond-oculto">Buscar conductor</span>
            <input type="search" placeholder="Buscar por nombre, cédula o licencia..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          </label>

          <div className="cond-filtros" role="group" aria-label="Filtrar por estado">
            {FILTROS.map((f) => (
              <button
                key={f.clave || 'todos'}
                type="button"
                className={`cond-filtro ${filtro === f.clave ? 'is-activo' : ''}`}
                aria-pressed={filtro === f.clave}
                onClick={() => setFiltro(f.clave)}
              >
                {f.etiqueta}
              </button>
            ))}
          </div>

          <ul className="cond-lista__items">
            {cargando && <li className="cond-vacio">Cargando conductores…</li>}
            {!cargando && !visibles.length && <li className="cond-vacio">No hay conductores que coincidan con la búsqueda.</li>}
            {visibles.map(({ conductor: c, estado, licencia }) => (
              <li key={c.id}>
                <button
                  type="button"
                  className={`cond-item ${seleccionada?.conductor.id === c.id ? 'is-sel' : ''}`}
                  aria-current={seleccionada?.conductor.id === c.id}
                  onClick={() => elegir(c.id)}
                >
                  <Avatar conductor={c} />
                  <span className="cond-item__texto">
                    <b>{nombreCompleto(c)}</b>
                    <small>
                      Cédula: {c.documento} · Lic. {c.categoria_licencia}
                      {(licencia.clave === 'vencida' || licencia.clave === 'por_vencer') && (
                        <em className={`cond-lic cond-lic--${licencia.clave}`}> · {licencia.etiqueta.toLowerCase()}</em>
                      )}
                    </small>
                  </span>
                  <EstadoPill estado={estado} />
                </button>
              </li>
            ))}
          </ul>
        </section>

        <ConductorDetalle
          conductor={seleccionada?.conductor}
          servicio={seleccionada?.servicio}
          onCambiarEstado={cambiarEstado}
          ocupado={ocupadoId === seleccionada?.conductor.id}
        />
      </div>
    </div>
  );
}