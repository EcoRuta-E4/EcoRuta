import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../../api/client.js';
import { getServiciosDelDia, getServiciosHoy } from '../../../api/endpoints.js';
import { listarRutas } from '../../../api/rutas.js';
import { listarConductores } from '../../../api/conductores.js';
import { listarVehiculos } from '../../../api/vehiculos.js';
import Icon from '../../../components/Icon.jsx';
import { COLOR_ESTADO, ETIQUETA_ESTADO, estadoDeServicio, hoyEnBuenaventura, nombreConductor } from './utilidades.js';

const FILTROS_INICIALES = { ruta_id: '', conductor_id: '', vehiculo_id: '', estado: 'programada' };

/**
 * Tabla "Servicios del día" del dashboard (RF-23, RF-24, RF-25).
 * - Trae de /api/admin/programaciones las programaciones que se ejecutan en la fecha elegida (por defecto hoy),
 *   filtradas en el backend por ruta, conductor, vehículo y estado.
 * - Si la fecha es hoy, toma de /api/admin/servicios-hoy el estado en vivo (en curso o conflicto) y el sector.
 * - "Ver recorrido" abre el Mapa de Rutas con la ruta de esa fila.
 */
export default function ServiciosDelDia() {
  const hoy = hoyEnBuenaventura();
  const [fecha, setFecha] = useState(hoy);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  // Respuesta de la última consulta, junto con la consulta que la produjo
  const [resultado, setResultado] = useState({ consulta: null, datos: [], error: '' });
  const [serviciosHoy, setServiciosHoy] = useState([]);
  const [opciones, setOpciones] = useState({ rutas: [], conductores: [], vehiculos: [] });
  const [errorOpciones, setErrorOpciones] = useState('');

  const esHoy = fecha === hoy;

  // Listas de las listas desplegables: se cargan una vez.
  useEffect(() => {
    let vivo = true;
    Promise.all([listarRutas(), listarConductores(), listarVehiculos()])
      .then(([rutas, conductores, vehiculos]) => {
        if (vivo) setOpciones({ rutas, conductores, vehiculos });
      })
      .catch((err) => {
        // Un 401 lo maneja el resumen del dashboard (cierra la sesión y lleva al login).
        if (!vivo || (err instanceof ApiError && err.status === 401)) return;
        setErrorOpciones(err.message || 'No pudimos cargar las listas de los filtros.');
      });
    return () => {
      vivo = false;
    };
  }, []);

  // Estado en vivo de los servicios de hoy (en curso, conflicto) y su sector.
  useEffect(() => {
    let vivo = true;
    getServiciosHoy()
      .then((d) => vivo && setServiciosHoy(d?.datos ?? []))
      .catch(() => vivo && setServiciosHoy([])); // sin este dato la tabla igual funciona
    return () => {
      vivo = false;
    };
  }, []);

  // Programaciones del día con los filtros: cada cambio vuelve a consultar al backend.
  const consulta = JSON.stringify({ fecha, ...filtros });
  useEffect(() => {
    if (!fecha) return undefined; // fecha borrada: se espera a que elijan otra
    let vivo = true;
    getServiciosDelDia({ fecha, ...filtros })
      .then((d) => vivo && setResultado({ consulta, datos: d?.datos ?? [], error: '' }))
      .catch((err) => {
        if (!vivo || (err instanceof ApiError && err.status === 401)) return;
        // El backend explica qué filtro está mal (por ejemplo, una fecha que no existe).
        setResultado({ consulta, datos: [], error: err.message || 'No pudimos cargar los servicios del día.' });
      });
    return () => {
      vivo = false;
    };
  }, [consulta, fecha, filtros]);

  const hoyPorId = useMemo(() => new Map(serviciosHoy.map((s) => [s.id, s])), [serviciosHoy]);
  // Mientras llega la respuesta de la consulta actual, la tabla dice "Cargando".
  const servicios = resultado.consulta === consulta ? resultado.datos : null;
  const error = resultado.consulta === consulta ? resultado.error : '';
  const filas = servicios || [];

  const cambiar = (campo) => (e) => setFiltros((f) => ({ ...f, [campo]: e.target.value }));
  const hayFiltros = fecha !== hoy || Object.keys(FILTROS_INICIALES).some((k) => filtros[k] !== FILTROS_INICIALES[k]);
  const limpiar = () => {
    setFecha(hoy);
    setFiltros(FILTROS_INICIALES);
  };

  return (
    <section className="panel">
      <h2><Icon name="calendar" size={30} /> {esHoy ? 'Servicios Programados Hoy' : 'Servicios del día'}</h2>

      <div className="filtros">
        <label className="sel"><span>Fecha:</span>
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        </label>
        <label className="sel"><span>Ruta:</span>
          <select value={filtros.ruta_id} onChange={cambiar('ruta_id')}>
            <option value="">Todas</option>
            {opciones.rutas.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
          </select>
        </label>
        <label className="sel"><span>Conductor:</span>
          <select value={filtros.conductor_id} onChange={cambiar('conductor_id')}>
            <option value="">Todos</option>
            {opciones.conductores.map((c) => <option key={c.id} value={c.id}>{nombreConductor(c)}</option>)}
          </select>
        </label>
        <label className="sel"><span>Vehículo:</span>
          <select value={filtros.vehiculo_id} onChange={cambiar('vehiculo_id')}>
            <option value="">Todos</option>
            {opciones.vehiculos.map((v) => <option key={v.id} value={v.id}>{v.placa}</option>)}
          </select>
        </label>
        <label className="sel"><span>Estado:</span>
          <select value={filtros.estado} onChange={cambiar('estado')}>
            <option value="programada">Programadas</option>
            <option value="cancelada">Canceladas</option>
            <option value="inactiva">Inactivas</option>
            <option value="todas">Todas</option>
          </select>
        </label>
        {hayFiltros && <button type="button" className="filtros__limpiar" onClick={limpiar}>Quitar filtros</button>}
      </div>

      {errorOpciones && <p className="serv__resumen" role="alert">{errorOpciones}</p>}
      {servicios !== null && !error && (
        <p className="serv__resumen">
          {filas.length} servicio{filas.length === 1 ? '' : 's'} el {fecha}
          {!esHoy && ' · el estado "en curso" y los conflictos se calculan solo para hoy'}
        </p>
      )}

      <div className="tablewrap">
        <table className="tabla">
          <thead>
            <tr><th>Ruta / Sector</th><th>Conductor</th><th>Vehículo</th><th>Horario</th><th>Estado</th><th>Mapa</th></tr>
          </thead>
          <tbody>
            {!fecha && <tr><td colSpan={6} className="vacio">Elige una fecha para ver sus servicios.</td></tr>}
            {fecha && servicios === null && <tr><td colSpan={6} className="vacio">Cargando servicios…</td></tr>}
            {servicios !== null && error && <tr><td colSpan={6} className="vacio" role="alert">{error}</td></tr>}
            {servicios !== null && !error && filas.length === 0 && (
              <tr><td colSpan={6} className="vacio">No hay servicios para esta fecha con esos filtros.</td></tr>
            )}
            {servicios !== null && !error && filas.map((p) => {
              const estado = estadoDeServicio(p, esHoy ? hoyPorId : null);
              const color = COLOR_ESTADO[estado] || 'idle';
              const sector = esHoy ? hoyPorId.get(p.id)?.sector : null;
              return (
                <tr key={p.id} className={`row row--${color}`}>
                  <td><b>{p.ruta}</b>{sector && <small>{sector}</small>}</td>
                  <td>{p.conductor}</td>
                  <td>{p.placa}</td>
                  <td>{p.hora_inicio} – {p.hora_fin}<small>{p.turno ? ` · ${p.turno}` : ''}</small></td>
                  <td><span className="est"><u className={`dot dot--${color}`} />{ETIQUETA_ESTADO[estado] || estado}</span></td>
                  <td>
                    <Link to="/mapa-rutas" state={{ rutaId: p.ruta_id }} className="vermapa" aria-label={`Ver el recorrido de ${p.ruta} en el mapa`}>
                      Ver recorrido <Icon name="arrow" size={16} />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
