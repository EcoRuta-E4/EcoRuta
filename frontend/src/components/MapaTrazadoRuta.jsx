import { useEffect, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Polyline,
  CircleMarker,
  Popup,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { guardarTrazadoRuta, obtenerRutaPorId } from '../api/rutas';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const BUENAVENTURA_CENTER = [3.8801, -77.0312];
const DEFAULT_ZOOM = 14;

function normalizarTrazado(payload) {
  const raw =
    payload?.trazado ??
    payload?.data?.trazado ??
    payload?.ruta?.trazado ??
    payload?.coordenadas ??
    payload?.puntos ??
    [];

  if (!Array.isArray(raw)) return [];

  return raw
    .map((pt) => {
      if (Array.isArray(pt) && pt.length >= 2) {
        const lat = Number(pt[0]);
        const lng = Number(pt[1]);
        return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
      }
      if (pt && typeof pt === 'object') {
        const lat = Number(pt.lat ?? pt.latitude);
        const lng = Number(pt.lng ?? pt.lon ?? pt.longitude);
        return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
      }
      return null;
    })
    .filter(Boolean);
}

function SelectorPuntosMapa({ disabled, onAgregarPunto }) {
  useMapEvents({
    click(e) {
      if (disabled) return;
      onAgregarPunto([
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6)),
      ]);
    },
  });
  return null;
}

export default function MapaTrazadoRuta({
  rutaId,
  trazadoInicial = [],
  onTrazadoGuardado,
}) {
  const [puntos, setPuntos] = useState(() => normalizarTrazado(trazadoInicial));
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;

    async function cargarTrazado() {
      if (!rutaId) {
        setPuntos(normalizarTrazado(trazadoInicial));
        return;
      }
      setCargando(true);
      setError('');
      try {
        const data = await obtenerRutaPorId(rutaId);
        if (!activo) return;
        const reconstruido = normalizarTrazado(data);
        setPuntos(reconstruido);
      } catch (err) {
        if (!activo) return;
        const fallback = normalizarTrazado(trazadoInicial);
        setPuntos(fallback);
        setError(err.message || 'Error al reconstruir el trazado');
      } finally {
        if (activo) setCargando(false);
      }
    }

    cargarTrazado();
    return () => {
      activo = false;
    };
  }, [rutaId]);

  const handleAgregarPunto = (coords) => {
    setMensaje('');
    setError('');
    setPuntos((prev) => [...prev, coords]);
  };

  const handleDeshacerUltimo = () => {
    setMensaje('');
    setError('');
    setPuntos((prev) => prev.slice(0, -1));
  };

  const handleLimpiar = () => {
    setMensaje('');
    setError('');
    setPuntos([]);
  };

  const handleGuardar = async () => {
    if (!rutaId) {
      setError('Falta el ID de la ruta para guardar en el backend.');
      return;
    }
    if (puntos.length < 2) {
      setError('Selecciona al menos 2 puntos para formar el trazado.');
      return;
    }

    setGuardando(true);
    setError('');
    setMensaje('');
    try {
      const respuesta = await guardarTrazadoRuta(rutaId, puntos);
      const actualizado = normalizarTrazado(respuesta);
      const finalCoords = actualizado.length > 0 ? actualizado : puntos;
      setPuntos(finalCoords);
      setMensaje('Trazado guardado correctamente.');
      if (onTrazadoGuardado) {
        onTrazadoGuardado(finalCoords);
      }
    } catch (err) {
      setError(err.message || 'No se pudo guardar el trazado.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="trazado-ruta-wrapper">
      <div className="trazado-ruta-controles">
        <button
          type="button"
          onClick={handleDeshacerUltimo}
          disabled={puntos.length === 0 || guardando || cargando}
        >
          Deshacer último punto
        </button>
        <button
          type="button"
          onClick={handleLimpiar}
          disabled={puntos.length === 0 || guardando || cargando}
        >
          Limpiar todo
        </button>
        <button
          type="button"
          onClick={handleGuardar}
          disabled={puntos.length < 2 || guardando || cargando}
        >
          {guardando ? 'Guardando...' : 'Guardar trazado'}
        </button>
        <span>Puntos: {puntos.length}</span>
      </div>

      {cargando && <p>Reconstruyendo trazado de la ruta...</p>}
      {error && <p role="alert">{error}</p>}
      {mensaje && <p>{mensaje}</p>}

      <div style={{ height: '420px', width: '100%' }}>
        <MapContainer
          center={BUENAVENTURA_CENTER}
          zoom={DEFAULT_ZOOM}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <SelectorPuntosMapa
            disabled={guardando || cargando}
            onAgregarPunto={handleAgregarPunto}
          />
          {puntos.length >= 2 && <Polyline positions={puntos} />}
          {puntos.map((coord, idx) => (
            <CircleMarker
              key={`${coord[0]}-${coord[1]}-${idx}`}
              center={coord}
              radius={6}
            >
              <Popup>
                Punto {idx + 1}: [{coord[0]}, {coord[1]}]
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}