import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ApiError } from '../../../api/client.js';
import { guardarTrazado, listarRutas, normalizarTrazado, obtenerRuta } from '../../../api/rutas.js';
import Icon from '../../../components/Icon.jsx';
import MapaTrazadoRuta from '../../../components/MapaTrazadoRuta.jsx';
import { useSesionVencida } from '../vehiculos/utilidades.js';
import './mapa-rutas.css';

const TIPO_SERVICIO = { recoleccion: 'Recolección', barrido: 'Barrido' };

/** Texto para mostrar de un error del backend o de red. */
const mensajeDe = (err, porDefecto) => (err instanceof Error && err.message) || porDefecto;

/**
 * Mapa de Rutas (ECO-18 / RF-15): elegir una ruta, ver su trazado guardado y dibujarlo de nuevo.
 * Pantalla del menú "Mapa de Rutas" (/mapa-rutas).
 */
export default function MapaRutasPage() {
  const location = useLocation();
  const sesionVencida = useSesionVencida();
  const rutaInicial = location.state?.rutaId ? String(location.state.rutaId) : '';
  const [rutas, setRutas] = useState([]);
  const [rutaId, setRutaId] = useState('');
  const [ruta, setRuta] = useState(null);
  const [puntos, setPuntos] = useState([]);
  const [guardados, setGuardados] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(null); // { tipo: 'ok' | 'error', texto }

  const manejarError = useCallback(
    (err, porDefecto) => {
      if (!sesionVencida(err)) setAviso({ tipo: 'error', texto: mensajeDe(err, porDefecto) });
    },
    [sesionVencida],
  );

  // Lista de rutas para el selector
  useEffect(() => {
    let activo = true;
    listarRutas()
      .then((lista) => {
        if (!activo) return;
        setRutas(lista);
        const inicial = lista.find((r) => String(r.id) === rutaInicial) || lista[0];
        if (inicial) setRutaId(String(inicial.id));
        else setCargando(false);
      })
      .catch((err) => {
        if (!activo) return;
        manejarError(err, 'No se pudieron cargar las rutas.');
        setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [manejarError, rutaInicial]);

  // Ruta elegida: reconstruye su trazado guardado
  useEffect(() => {
    if (!rutaId) return undefined;
    let activo = true;
    obtenerRuta(rutaId)
      .then((datos) => {
        if (!activo) return;
        const trazado = normalizarTrazado(datos?.trazado);
        setRuta(datos);
        setPuntos(trazado);
        setGuardados(trazado);
      })
      .catch((err) => activo && manejarError(err, 'No se pudo cargar la ruta.'))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [rutaId, manejarError]);

  const elegirRuta = (id) => {
    setRutaId(id);
    setCargando(true);
    setAviso(null);
  };

  const cambiarPuntos = (nuevos) => {
    setAviso(null);
    setPuntos(nuevos);
  };

  const hayCambios = JSON.stringify(puntos) !== JSON.stringify(guardados);

  const guardar = async () => {
    if (puntos.length < 2) {
      setAviso({ tipo: 'error', texto: 'Marca al menos 2 puntos en el mapa para formar el trazado.' });
      return;
    }
    setGuardando(true);
    setAviso(null);
    try {
      const { mensaje, datos } = await guardarTrazado(rutaId, puntos);
      const trazado = normalizarTrazado(datos?.trazado);
      const final = trazado.length > 0 ? trazado : puntos;
      setPuntos(final);
      setGuardados(final);
      setRutas((prev) =>
        prev.map((r) => (String(r.id) === rutaId ? { ...r, tiene_trazado: true, total_puntos: final.length } : r)),
      );
      setAviso({ tipo: 'ok', texto: mensaje || 'Trazado guardado.' });
    } catch (err) {
      // Los errores de validación del backend traen el detalle en `detalles`
      const detalle = err instanceof ApiError ? err.data?.detalles?.[0]?.mensaje : null;
      if (!sesionVencida(err)) {
        setAviso({ tipo: 'error', texto: detalle || mensajeDe(err, 'No se pudo guardar el trazado.') });
      }
    } finally {
      setGuardando(false);
    }
  };

  const ocupado = cargando || guardando;

  return (
    <section className="mapa-rutas-page">
      <header className="mapa-rutas-head">
        <div>
          <h1 className="mapa-rutas-title">Mapa de Rutas</h1>
          <p className="mapa-rutas-subtitle">Dibuja el recorrido de cada ruta haciendo clic sobre el mapa de Buenaventura.</p>
        </div>
      </header>

      <div className="mapa-rutas-grid">
        <aside className="mapa-rutas-panel">
          <label className="mapa-rutas-label" htmlFor="ruta-select">
            Ruta
          </label>
          <select
            id="ruta-select"
            className="mapa-rutas-select"
            value={rutaId}
            onChange={(e) => elegirRuta(e.target.value)}
            disabled={guardando || rutas.length === 0}
          >
            {rutas.length === 0 && <option value="">No hay rutas registradas</option>}
            {rutas.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nombre} {r.tiene_trazado ? `· ${r.total_puntos} puntos` : '· sin trazado'}
              </option>
            ))}
          </select>

          {ruta && (
            <dl className="mapa-rutas-ficha">
              <div>
                <dt>Estado</dt>
                <dd>
                  <span className={`mapa-rutas-pill mapa-rutas-pill--${ruta.estado}`}>
                    {ruta.estado === 'activa' ? 'Activa' : 'Suspendida'}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Servicio</dt>
                <dd>{TIPO_SERVICIO[ruta.tipo_servicio] ?? ruta.tipo_servicio}</dd>
              </div>
              <div>
                <dt>Barrios</dt>
                <dd>{ruta.barrios?.length ? ruta.barrios.map((b) => b.nombre).join(', ') : 'Sin barrios asignados'}</dd>
              </div>
              <div>
                <dt>Puntos del trazado</dt>
                <dd>
                  {puntos.length}
                  {hayCambios && <span className="mapa-rutas-cambios"> · cambios sin guardar</span>}
                </dd>
              </div>
            </dl>
          )}

          <div className="mapa-rutas-acciones">
            <button
              type="button"
              className="mapa-rutas-btn mapa-rutas-btn--sec"
              onClick={() => cambiarPuntos(puntos.slice(0, -1))}
              disabled={ocupado || puntos.length === 0}
            >
              <Icon name="back" size={18} /> Deshacer último punto
            </button>
            <button
              type="button"
              className="mapa-rutas-btn mapa-rutas-btn--sec"
              onClick={() => cambiarPuntos([])}
              disabled={ocupado || puntos.length === 0}
            >
              <Icon name="trash" size={18} /> Limpiar todo
            </button>
            <button
              type="button"
              className="mapa-rutas-btn"
              onClick={guardar}
              disabled={ocupado || !rutaId || puntos.length < 2 || !hayCambios}
            >
              <Icon name="check" size={18} /> {guardando ? 'Guardando…' : 'Guardar trazado'}
            </button>
          </div>

          {aviso && (
            <p className={`mapa-rutas-aviso mapa-rutas-aviso--${aviso.tipo}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>
              {aviso.texto}
            </p>
          )}

          <ul className="mapa-rutas-leyenda">
            <li>
              <span className="punto punto--inicio" /> Inicio
            </li>
            <li>
              <span className="punto punto--fin" /> Fin
            </li>
            <li>
              <span className="linea" /> Perímetro urbano
            </li>
          </ul>
        </aside>

        <div className="mapa-rutas-mapa">
          {cargando && <div className="mapa-rutas-cargando">Cargando trazado…</div>}
          <MapaTrazadoRuta puntos={puntos} onCambiar={cambiarPuntos} deshabilitado={ocupado || !rutaId} />
        </div>
      </div>
    </section>
  );
}
