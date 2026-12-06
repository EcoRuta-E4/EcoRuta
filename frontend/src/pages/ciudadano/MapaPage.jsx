import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import BuscadorBarrio from '../../components/ciudadano/BuscadorBarrio.jsx';
import PerimetroUrbano from '../../components/ciudadano/mapa/PerimetroUrbano.jsx';
import {
  CENTRO,
  COLORES,
  LIMITES,
  MIN_ZOOM,
  ZOOM_INICIAL,
  TILE_URL,
  TILE_ATRIBUCION,
  iconoCamion,
  iconoPunto,
} from '../../components/ciudadano/mapa/constantes.js';
import { normalizarTrazado, partirTrazado } from '../../components/ciudadano/mapa/trazado.js';
import { obtenerBarrioPublico, obtenerPosiciones, obtenerRutaPublica } from '../../api/publico.js';
import { fechaRelativa, hora12, horaDeInstante, mensajeDeError } from '../../components/ciudadano/utilidades.js';
import './mapa.css';

const INTERVALO_MS = 5000;

/** Encuadra el mapa cuando cambian las coordenadas de interés (trazados o puntos). */
function Encuadrar({ coordenadas }) {
  const map = useMap();
  const clave = JSON.stringify(coordenadas);
  useEffect(() => {
    const lista = JSON.parse(clave);
    // En celular la hoja inferior tapa parte del mapa: se deja ese espacio libre al encuadrar
    const enCelular = window.matchMedia('(max-width: 860px)').matches;
    const abajo = enCelular ? Math.round(map.getSize().y * 0.45) + 20 : 40;
    if (lista.length === 1) map.setView(lista[0], 16);
    else if (lista.length > 1) map.fitBounds(lista, { paddingTopLeft: [40, 40], paddingBottomRight: [40, abajo], maxZoom: 17 });
  }, [clave, map]);
  return null;
}

function textoProximoServicio(prox) {
  if (!prox) return 'sin programación registrada';
  return `${fechaRelativa(prox.fecha)}, ${hora12(prox.horaInicio)}`;
}

/** Tarjeta de un camión en servicio: próximo punto, llegada estimada y avance. */
function TarjetaCamion({ camion, nombreRuta }) {
  const porcentaje = Math.round((camion.progreso || 0) * 100);
  return (
    <article className="cz-eta" aria-label={`${camion.camion}, ${nombreRuta}`}>
      <header className="cz-eta__head">
        <strong>{camion.camion}</strong>
        <span className="cz-eta__vivo">
          <span className="cz-eta__punto" aria-hidden="true" /> En vivo · cada 5 s
        </span>
      </header>
      <p className="cz-eta__ruta">{nombreRuta}</p>
      {camion.proximoPunto ? (
        <p className="cz-eta__texto">
          Próximo punto: <b>{camion.proximoPunto.nombre}</b>
          <br />
          llega en ~{camion.etaMin} min · hora estimada {horaDeInstante(camion.horaEstimada)}
        </p>
      ) : (
        <p className="cz-eta__texto">El camión está terminando el recorrido.</p>
      )}
      <div
        className="cz-eta__barra"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={porcentaje}
        aria-label="Avance del recorrido"
      >
        <span style={{ width: `${porcentaje}%` }} />
      </div>
      <small className="cz-muted">{porcentaje}% del recorrido</small>
    </article>
  );
}

export default function MapaPage() {
  useTitulo('Mapa en vivo');
  const [params, setParams] = useSearchParams();
  const barrioId = params.get('barrio') ? Number(params.get('barrio')) : null;
  const rutaParam = params.get('ruta') ? Number(params.get('ruta')) : null;

  const [barrio, setBarrio] = useState(null);
  const [rutas, setRutas] = useState({}); // id -> datos de la ruta (trazado, puntos, ...)
  const [visibles, setVisibles] = useState([]); // ids de rutas que se dibujan
  const [posiciones, setPosiciones] = useState([]);
  const [error, setError] = useState('');
  const [errorVivo, setErrorVivo] = useState(false);
  const [panelAbierto, setPanelAbierto] = useState(true);
  const rutasPedidas = useRef(new Set());

  // 1) Barrio elegido: sus rutas y puntos
  useEffect(() => {
    let vigente = true;
    if (!barrioId) {
      setBarrio(null);
      setVisibles(rutaParam ? [rutaParam] : []);
      return undefined;
    }
    setError('');
    obtenerBarrioPublico(barrioId)
      .then(({ datos }) => {
        if (!vigente) return;
        setBarrio(datos);
        const conTrazado = datos.rutas.filter((r) => r.tieneTrazado).map((r) => r.id);
        setVisibles(rutaParam && datos.rutas.some((r) => r.id === rutaParam) ? [rutaParam] : conTrazado);
      })
      .catch((err) => vigente && setError(mensajeDeError(err)));
    return () => {
      vigente = false;
    };
  }, [barrioId, rutaParam]);

  // 2) Trazado y puntos de cada ruta visible (se pide una sola vez por ruta)
  useEffect(() => {
    for (const id of visibles) {
      if (rutasPedidas.current.has(id)) continue;
      rutasPedidas.current.add(id);
      obtenerRutaPublica(id)
        .then(({ datos }) => setRutas((prev) => ({ ...prev, [id]: datos })))
        .catch(() => rutasPedidas.current.delete(id));
    }
  }, [visibles]);

  // 3) Posiciones de los camiones cada 5 s, solo con la pestaña visible
  const actualizar = useCallback(async () => {
    try {
      const { datos } = await obtenerPosiciones(barrioId ? { barrioId } : {});
      setPosiciones(datos);
      setErrorVivo(false);
    } catch {
      setErrorVivo(true);
    }
  }, [barrioId]);

  useEffect(() => {
    let temporizador = null;
    const iniciar = () => {
      if (temporizador || document.visibilityState !== 'visible') return;
      actualizar();
      temporizador = setInterval(actualizar, INTERVALO_MS);
    };
    const detener = () => {
      clearInterval(temporizador);
      temporizador = null;
    };
    const alCambiarVisibilidad = () => (document.visibilityState === 'visible' ? iniciar() : detener());
    iniciar();
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      detener();
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, [actualizar]);

  const elegirBarrio = (b) => {
    if (!b) return;
    rutasPedidas.current = new Set(Object.keys(rutas).map(Number));
    setParams({ barrio: String(b.id) });
  };

  const alternarRuta = (id) => {
    setVisibles((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  // Camiones que se muestran: con barrio, los de sus rutas visibles; sin barrio, todos
  const camiones = useMemo(
    () => (barrio || rutaParam ? posiciones.filter((p) => visibles.includes(p.rutaId)) : posiciones),
    [barrio, rutaParam, posiciones, visibles]
  );

  const nombreRuta = (id) => rutas[id]?.nombre || barrio?.rutas.find((r) => r.id === id)?.nombre || `Ruta ${id}`;

  const coordenadasEncuadre = useMemo(() => {
    const trazados = visibles.flatMap((id) => normalizarTrazado(rutas[id]?.trazado));
    if (trazados.length) return trazados;
    if (barrio?.puntos?.length) return barrio.puntos.map((p) => [p.lat, p.lng]);
    return [];
  }, [visibles, rutas, barrio]);

  const rutasDelBarrio = barrio?.rutas || [];
  const sinCamiones = (barrio || rutaParam) && camiones.length === 0;

  return (
    <div className="cz-mapa-vivo">
      <div className="cz-mapa-vivo__mapa" role="region" aria-label="Mapa en vivo de las rutas de recolección">
        <MapContainer
          center={CENTRO}
          zoom={ZOOM_INICIAL}
          minZoom={MIN_ZOOM}
          maxBounds={LIMITES}
          maxBoundsViscosity={1}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer url={TILE_URL} attribution={TILE_ATRIBUCION} />
          <PerimetroUrbano />
          <Encuadrar coordenadas={coordenadasEncuadre} />

          {visibles.map((id) => {
            const ruta = rutas[id];
            const puntosTrazado = normalizarTrazado(ruta?.trazado);
            if (!ruta || puntosTrazado.length < 2) return null;
            const camion = camiones.find((c) => c.rutaId === id);
            const { recorrido, pendiente } = partirTrazado(puntosTrazado, camion ? camion.progreso : null);
            return (
              <Fragment key={id}>
                {recorrido.length > 1 && (
                  <Polyline positions={recorrido} pathOptions={{ color: COLORES.recorrido, weight: 5, dashArray: '8 8' }} />
                )}
                {pendiente.length > 1 && <Polyline positions={pendiente} pathOptions={{ color: COLORES.ruta, weight: 6 }} />}
                <CircleMarker
                  center={puntosTrazado[0]}
                  radius={8}
                  pathOptions={{ color: '#fff', weight: 3, fillColor: COLORES.inicio, fillOpacity: 1 }}
                >
                  <Popup>Inicio de {ruta.nombre}</Popup>
                </CircleMarker>
                <CircleMarker
                  center={puntosTrazado[puntosTrazado.length - 1]}
                  radius={8}
                  pathOptions={{ color: '#fff', weight: 3, fillColor: COLORES.fin, fillOpacity: 1 }}
                >
                  <Popup>Fin de {ruta.nombre}</Popup>
                </CircleMarker>
                {ruta.puntos.map((p) => (
                  <Marker
                    key={`${id}-${p.id}`}
                    position={[p.lat, p.lng]}
                    icon={iconoPunto(camion?.proximoPunto?.id === p.id)}
                    title={p.nombre}
                    alt={p.nombre}
                  >
                    <Popup>
                      <b>{p.nombre}</b>
                      {p.referencia && <div>{p.referencia}</div>}
                      <div className="cz-muted">{ruta.nombre}</div>
                    </Popup>
                  </Marker>
                ))}
              </Fragment>
            );
          })}

          {camiones.map((c) => (
            <Marker key={`${c.camion}-${c.rutaId}`} position={[c.lat, c.lng]} icon={iconoCamion} title={c.camion} alt={c.camion}>
              <Popup>
                <b>{c.camion}</b> · {nombreRuta(c.rutaId)}
                {c.proximoPunto && (
                  <div>
                    Próximo punto: {c.proximoPunto.nombre} (~{c.etaMin} min)
                  </div>
                )}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <aside className={`cz-mapa-panel ${panelAbierto ? 'is-abierto' : ''}`} aria-label="Detalles del mapa">
        <button
          type="button"
          className="cz-mapa-panel__asa"
          aria-expanded={panelAbierto}
          onClick={() => setPanelAbierto((v) => !v)}
        >
          {panelAbierto ? 'Ocultar detalles' : 'Ver detalles'}
        </button>

        <div className="cz-mapa-panel__cuerpo">
          <h1 className="cz-mapa-panel__titulo">Mapa en vivo</h1>
          <BuscadorBarrio label="Tu barrio" valor={barrio} onElegir={elegirBarrio} placeholder="Busca tu barrio" />

          {error && (
            <p className="cz-alert cz-alert--error" role="alert">
              {error}
            </p>
          )}

          {barrio && (
            <>
              <p className="cz-mapa-panel__barrio">
                <Link to={`/rutas-horarios/${barrio.id}`}>Ver horarios de {barrio.nombre}</Link>
              </p>
              {rutasDelBarrio.length === 0 ? (
                <p className="cz-muted">Este barrio todavía no tiene rutas asignadas.</p>
              ) : (
                <fieldset className="cz-mapa-panel__rutas">
                  <legend>Rutas del barrio</legend>
                  {rutasDelBarrio.map((r) => (
                    <label key={r.id} className="cz-mapa-panel__ruta">
                      <input
                        type="checkbox"
                        checked={visibles.includes(r.id)}
                        disabled={!r.tieneTrazado}
                        onChange={() => alternarRuta(r.id)}
                      />
                      <span>
                        {r.nombre}
                        {!r.tieneTrazado && <small className="cz-muted"> · sin trazado en el mapa</small>}
                      </span>
                    </label>
                  ))}
                </fieldset>
              )}
            </>
          )}

          {!barrio && !rutaParam && (
            <p className="cz-muted">
              Elige tu barrio para ver su ruta, los puntos de recolección y cuándo llega el camión. Mientras tanto ves todos
              los camiones que están recorriendo la ciudad.
            </p>
          )}

          <div className="cz-mapa-panel__vivo" aria-live="polite">
            {errorVivo && <p className="cz-alert cz-alert--error">No pudimos actualizar los camiones. Lo intentamos de nuevo en unos segundos.</p>}
            {camiones.map((c) => (
              <TarjetaCamion key={`${c.camion}-${c.rutaId}`} camion={c} nombreRuta={nombreRuta(c.rutaId)} />
            ))}
            {sinCamiones && (
              <p className="cz-mapa-panel__vacio">
                No hay camiones recorriendo esta ruta en este momento.
                {barrio && (
                  <>
                    {' '}
                    Próximo servicio: <b>{textoProximoServicio(barrio.proximoServicio)}</b>.
                  </>
                )}
              </p>
            )}
            {!barrio && !rutaParam && camiones.length === 0 && !errorVivo && (
              <p className="cz-mapa-panel__vacio">No hay camiones recorriendo la ciudad en este momento.</p>
            )}
          </div>

          <ul className="cz-mapa-leyenda" aria-label="Convenciones del mapa">
            <li><span className="cz-ley cz-ley--ruta" aria-hidden="true" /> Ruta por recorrer</li>
            <li><span className="cz-ley cz-ley--recorrido" aria-hidden="true" /> Tramo ya recorrido</li>
            <li><span className="cz-ley cz-ley--inicio" aria-hidden="true" /> Inicio</li>
            <li><span className="cz-ley cz-ley--fin" aria-hidden="true" /> Fin</li>
            <li><span className="cz-ley cz-ley--punto" aria-hidden="true" /> Punto de recolección</li>
            <li><span className="cz-ley cz-ley--camion" aria-hidden="true" /> Camión</li>
          </ul>
          <p className="cz-mapa-panel__nota">
            Los camiones son simulados para la demostración; no es seguimiento GPS real.
          </p>
        </div>
      </aside>
    </div>
  );
}
