import { useCallback, useEffect, useMemo, useState } from 'react';
import { listarProgramaciones } from '../../../api/programaciones.js';
import { normalizarTrazado, obtenerRuta } from '../../../api/rutas.js';
import { detenerSimulacion, estadoSimulacion, iniciarSimulacion, ultimasPosiciones } from '../../../api/simulacion.js';
import Icon from '../../../components/Icon.jsx';
import { hoyTexto } from '../programaciones/utilidades.js';
import { useSesionVencida } from '../vehiculos/utilidades.js';
import MapaCamiones from './MapaCamiones.jsx';
import './simulacion.css';

// El backend mueve los camiones cada 5 segundos; el mapa consulta con la misma frecuencia (RNF-09).
const INTERVALO_MS = 5000;
const MAX_CAMIONES = 2;
// En el mapa solo se muestran las posiciones recibidas en los últimos 30 minutos.
const MINUTOS_RECIENTES = 30;
// Colores para distinguir los camiones y el trazado de su ruta.
const COLORES = ['#0b8450', '#1d5a9e', '#b35c00', '#7a3fb0'];

const metrosTexto = (m) => (Number(m) >= 1000 ? `${(Number(m) / 1000).toFixed(1)} km` : `${Math.round(Number(m) || 0)} m`);

/**
 * Simulación de camiones (ECO-27, parte del mapa): el administrador elige hasta 2 servicios
 * programados, inicia o detiene la simulación y ve los camiones moverse en el mapa (RF-26 a RF-29).
 * Pantalla del menú "Simulación" (/simulacion).
 */
export default function SimulacionPage() {
  const sesionVencida = useSesionVencida();
  const [estado, setEstado] = useState({ activas: [], maximo_simultaneos: MAX_CAMIONES });
  const [posiciones, setPosiciones] = useState([]);
  const [actualizado, setActualizado] = useState(null);
  const [servicios, setServicios] = useState(null);
  const [soloHoy, setSoloHoy] = useState(true);
  const [elegidos, setElegidos] = useState([]);
  const [velocidad, setVelocidad] = useState('25');
  const [bucle, setBucle] = useState(true);
  const [trazados, setTrazados] = useState({});
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [recargaServicios, setRecargaServicios] = useState(0);

  const fallo = useCallback(
    (err, porDefecto) => {
      if (!sesionVencida(err)) setError(err?.message || porDefecto);
    },
    [sesionVencida],
  );

  // Consulta el estado de la simulación y la última posición de cada camión cada 5 segundos.
  // El intervalo se limpia al salir de la pantalla.
  useEffect(() => {
    let vivo = true;
    const consultar = () => {
      Promise.all([estadoSimulacion(), ultimasPosiciones(MINUTOS_RECIENTES)])
        .then(([nuevoEstado, lista]) => {
          if (!vivo) return;
          setEstado(nuevoEstado);
          setPosiciones(lista);
          setActualizado(new Date());
        })
        .catch((err) => vivo && fallo(err, 'No pudimos consultar la posición de los camiones.'));
    };
    consultar();
    const id = setInterval(consultar, INTERVALO_MS);
    return () => {
      vivo = false;
      clearInterval(id);
    };
  }, [fallo]);

  // Servicios programados que se pueden simular (por defecto, los de hoy).
  useEffect(() => {
    let vivo = true;
    listarProgramaciones({ estado: 'programada', fecha: soloHoy ? hoyTexto() : '' })
      .then((lista) => vivo && setServicios(lista))
      .catch((err) => {
        if (!vivo) return;
        setServicios([]);
        fallo(err, 'No pudimos cargar los servicios programados.');
      });
    return () => {
      vivo = false;
    };
  }, [soloHoy, recargaServicios, fallo]);

  const activas = useMemo(() => estado.activas || [], [estado.activas]);
  const maximo = estado.maximo_simultaneos || MAX_CAMIONES;
  const cupos = Math.max(0, maximo - activas.length);
  const vehiculosSimulando = useMemo(() => new Set(activas.map((a) => a.vehiculo_id)), [activas]);

  // Un color por ruta simulada, para unir el camión con su trazado.
  const colorDeRuta = useMemo(() => {
    const mapa = new Map();
    activas.forEach((a) => {
      if (!mapa.has(a.ruta_id)) mapa.set(a.ruta_id, COLORES[mapa.size % COLORES.length]);
    });
    return mapa;
  }, [activas]);

  // Trae una sola vez el trazado de cada ruta que se está simulando.
  const rutasActivas = [...colorDeRuta.keys()].join(',');
  useEffect(() => {
    const faltan = rutasActivas.split(',').filter((id) => id && !trazados[id]);
    if (!faltan.length) return undefined;
    let vivo = true;
    Promise.allSettled(faltan.map((id) => obtenerRuta(id))).then((resultados) => {
      if (!vivo) return;
      const nuevos = {};
      // Si una ruta no se pudo cargar se guarda vacía: el camión se ve igual, sin la línea, y no se pide otra vez.
      resultados.forEach((r, i) => {
        nuevos[faltan[i]] = r.status === 'fulfilled' ? normalizarTrazado(r.value?.trazado) : [];
      });
      setTrazados((t) => ({ ...t, ...nuevos }));
    });
    return () => {
      vivo = false;
    };
  }, [rutasActivas, trazados]);

  const camiones = posiciones
    .filter((p) => Number.isFinite(p.latitud) && Number.isFinite(p.longitud))
    .map((p) => {
      const sim = activas.find((a) => a.vehiculo_id === p.vehiculo_id);
      return { ...p, simulando: Boolean(sim), color: sim ? colorDeRuta.get(sim.ruta_id) : null };
    });

  const lineas = [...colorDeRuta.entries()]
    .filter(([id]) => trazados[id]?.length >= 2)
    .map(([id, color]) => ({ ruta_id: id, puntos: trazados[id], color }));

  const alternar = (id) => {
    setElegidos((lista) => (lista.includes(id) ? lista.filter((x) => x !== id) : lista.length >= cupos ? lista : [...lista, id]));
  };

  const avisar = (mensaje) => {
    setError('');
    setExito(mensaje);
    setTimeout(() => setExito(''), 4500);
  };

  const refrescar = async () => {
    try {
      const [nuevoEstado, lista] = await Promise.all([estadoSimulacion(), ultimasPosiciones(MINUTOS_RECIENTES)]);
      setEstado(nuevoEstado);
      setPosiciones(lista);
      setActualizado(new Date());
    } catch {
      // La consulta periódica lo intentará de nuevo en 5 segundos.
    }
  };

  const iniciar = async () => {
    const kmh = Number(velocidad);
    if (!Number.isFinite(kmh) || kmh < 1 || kmh > 120) {
      setError('La velocidad debe estar entre 1 y 120 km/h.');
      return;
    }
    setOcupado(true);
    setError('');
    try {
      const cuerpo = { velocidad_kmh: kmh, bucle };
      if (elegidos.length) cuerpo.programacion_ids = elegidos;
      const r = await iniciarSimulacion(cuerpo);
      setElegidos([]);
      avisar(r?.mensaje || 'Simulación iniciada.');
      await refrescar();
    } catch (err) {
      // 404 sin servicios simulables, 409 límite de 2 camiones o ruta sin trazado: mensaje del backend.
      fallo(err, 'No pudimos iniciar la simulación.');
    } finally {
      setOcupado(false);
    }
  };

  const detener = async (vehiculoId) => {
    setOcupado(true);
    setError('');
    try {
      const r = await detenerSimulacion(vehiculoId);
      avisar(r?.mensaje || 'Simulación detenida.');
      await refrescar();
    } catch (err) {
      fallo(err, 'No pudimos detener la simulación.');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="sim">
      <header className="sim-cabecera">
        <div>
          <h1>Simulación de camiones</h1>
          <p>
            Hasta {maximo} camiones recorren el trazado guardado de su ruta y envían su posición como un GPS. El mapa se actualiza cada 5 segundos.
          </p>
        </div>
        <span className="sim-actualizado" aria-live="polite">
          <span className="sim-punto" /> {actualizado ? `Actualizado ${actualizado.toLocaleTimeString('es-CO')}` : 'Conectando…'}
        </span>
      </header>

      {error && (
        <div className="notice notice--error sim-aviso" role="alert">
          <span className="notice__icon"><Icon name="alert" size={24} /></span>
          <div className="notice__text">
            <strong>{error}</strong>
            <p><button type="button" className="link" onClick={() => setError('')}>Cerrar</button></p>
          </div>
        </div>
      )}
      {exito && <div className="sim-toast" role="status">{exito}</div>}

      <div className="sim-grid">
        <aside className="sim-panel">
          <section className="sim-card" aria-labelledby="sim-activas">
            <header className="sim-card__head">
              <h2 id="sim-activas">En simulación ({activas.length}/{maximo})</h2>
              {activas.length > 0 && (
                <button type="button" className="sim-btn sim-btn--peligro" onClick={() => detener()} disabled={ocupado}>
                  <Icon name="pause" size={16} /> Detener todo
                </button>
              )}
            </header>
            {!activas.length && <p className="sim-vacio">No hay camiones en simulación.</p>}
            <ul className="sim-activas">
              {activas.map((a) => (
                <li key={a.vehiculo_id} style={{ '--sim-color': colorDeRuta.get(a.ruta_id) }}>
                  <div className="sim-activa__fila">
                    <b>{a.placa}</b>
                    <button type="button" className="sim-enlace" onClick={() => detener(a.vehiculo_id)} disabled={ocupado}>Detener</button>
                  </div>
                  <small>{a.ruta} · {a.velocidad_kmh} km/h{a.bucle ? ' · repite el recorrido' : ''}</small>
                  <div className="sim-progreso" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(a.progreso_porcentaje || 0)}>
                    <span style={{ width: `${Math.min(100, a.progreso_porcentaje || 0)}%` }} />
                  </div>
                  <small>
                    {Math.round(a.progreso_porcentaje || 0)} % · faltan {metrosTexto(a.distancia_restante_m)} de {metrosTexto(a.longitud_total_m)}
                  </small>
                </li>
              ))}
            </ul>
          </section>

          <section className="sim-card" aria-labelledby="sim-iniciar">
            <header className="sim-card__head">
              <h2 id="sim-iniciar">Iniciar simulación</h2>
            </header>
            <div className="sim-card__cuerpo">
              <label className="sim-check">
                <input type="checkbox" checked={soloHoy} onChange={(e) => { setSoloHoy(e.target.checked); setElegidos([]); }} />
                Solo los servicios programados para hoy
              </label>

              <ul className="sim-servicios">
                {servicios === null && <li className="sim-vacio">Cargando servicios…</li>}
                {servicios?.length === 0 && (
                  <li className="sim-vacio">
                    No hay servicios programados{soloHoy ? ' para hoy' : ''}. Créalos en Programación.
                  </li>
                )}
                {servicios?.map((s) => {
                  const enUso = vehiculosSimulando.has(s.vehiculo_id);
                  const sinTrazado = s.ruta_con_trazado === false;
                  const marcado = elegidos.includes(s.id);
                  const bloqueado = enUso || sinTrazado || (!marcado && elegidos.length >= cupos);
                  return (
                    <li key={s.id}>
                      <label className={`sim-servicio ${marcado ? 'is-sel' : ''} ${bloqueado && !marcado ? 'is-bloqueado' : ''}`}>
                        <input type="checkbox" checked={marcado} disabled={bloqueado || ocupado} onChange={() => alternar(s.id)} />
                        <span>
                          <b>{s.ruta}</b>
                          <small>
                            {s.placa} · {s.hora_inicio} a {s.hora_fin}
                            {enUso ? ' · ya en simulación' : sinTrazado ? ' · ruta sin trazado' : ''}
                          </small>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>

              <div className="sim-opciones">
                <label className="sim-campo">
                  <span>Velocidad (km/h)</span>
                  <input type="number" min={1} max={120} step={1} value={velocidad} onChange={(e) => setVelocidad(e.target.value)} disabled={ocupado} />
                </label>
                <label className="sim-check">
                  <input type="checkbox" checked={bucle} onChange={(e) => setBucle(e.target.checked)} disabled={ocupado} />
                  Repetir el recorrido al llegar al final
                </label>
              </div>

              <p className="sim-nota">
                {elegidos.length
                  ? `Se simularán ${elegidos.length} servicio(s) elegido(s).`
                  : `Sin elegir ninguno, el sistema toma hasta ${cupos} servicio(s) programado(s) disponibles.`}
              </p>
              <div className="sim-botones">
                <button type="button" className="sim-btn" onClick={iniciar} disabled={ocupado || cupos === 0}>
                  <Icon name="play" size={18} /> {cupos === 0 ? 'Límite de 2 camiones' : 'Iniciar'}
                </button>
                <button type="button" className="sim-btn sim-btn--borde" onClick={() => setRecargaServicios((n) => n + 1)} disabled={ocupado}>
                  Actualizar lista
                </button>
              </div>
            </div>
          </section>
        </aside>

        <section className="sim-card sim-card--mapa" aria-label="Mapa de los camiones">
          <MapaCamiones camiones={camiones} trazados={lineas} />
          <p className="sim-leyenda">
            <span className="sim-leyenda__punto" /> en simulación
            <span className="sim-leyenda__punto sim-leyenda__punto--gris" /> última posición de los últimos {MINUTOS_RECIENTES} minutos sin simulación
          </p>
        </section>
      </div>
    </div>
  );
}
