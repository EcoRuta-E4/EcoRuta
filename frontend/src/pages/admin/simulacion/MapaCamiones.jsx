import { useEffect, useRef } from 'react';
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

/** Centro de Buenaventura y límites: los mismos de MapaTrazadoRuta y del backend. */
const CENTRO = [3.8801, -77.0312];
const LIMITES = [
  [3.0, -77.7],
  [4.3, -76.4],
];

/**
 * Encuadra el mapa para que se vean todos los camiones. Solo lo hace cuando cambia el grupo de
 * camiones (por ejemplo, al iniciar o detener una simulación), no en cada actualización de 5 s,
 * para no quitarle al administrador el zoom que eligió.
 */
function Encuadre({ puntos, clave }) {
  const mapa = useMap();
  const ultima = useRef('');
  useEffect(() => {
    if (!puntos.length || clave === ultima.current) return;
    ultima.current = clave;
    if (puntos.length === 1) mapa.setView(puntos[0], 15);
    else mapa.fitBounds(puntos, { padding: [60, 60], maxZoom: 16 });
  }, [mapa, puntos, clave]);
  return null;
}

const horaTexto = (valor) =>
  valor ? new Date(valor).toLocaleTimeString('es-CO', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';

/**
 * Mapa del administrador con la última posición de cada camión (RF-29).
 * camiones: [{ vehiculo_id, placa, ruta, latitud, longitud, registrado_en, simulando, color }]
 * trazados: [{ ruta_id, puntos: [[lat, lng], ...], color }]
 */
export default function MapaCamiones({ camiones, trazados }) {
  const puntos = camiones.map((c) => [c.latitud, c.longitud]);
  const clave = camiones.map((c) => `${c.vehiculo_id}${c.simulando ? '+' : ''}`).sort().join(',');

  return (
    <div className="sim-mapa">
      <MapContainer center={CENTRO} zoom={14} minZoom={11} maxBounds={LIMITES} maxBoundsViscosity={1} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Encuadre puntos={puntos} clave={clave} />
        {trazados.map((t) => (
          <Polyline key={t.ruta_id} positions={t.puntos} pathOptions={{ color: t.color, weight: 5, opacity: 0.55 }} />
        ))}
        {camiones.map((c) => (
          <CircleMarker
            key={c.vehiculo_id}
            center={[c.latitud, c.longitud]}
            radius={c.simulando ? 11 : 8}
            pathOptions={{ color: '#ffffff', weight: 3, fillColor: c.simulando ? c.color : '#8a979b', fillOpacity: 1 }}
          >
            <Tooltip permanent direction="top" offset={[0, -10]} className="sim-etiqueta">
              {c.placa}
            </Tooltip>
            <Popup>
              <b>{c.placa}</b>
              {c.ruta ? <> · {c.ruta}</> : null}
              <br />
              Última posición: {horaTexto(c.registrado_en)}
              <br />
              {c.simulando ? 'En simulación' : 'Sin simulación activa'}
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
