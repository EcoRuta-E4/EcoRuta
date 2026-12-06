import { useEffect, useState } from 'react';
import { CircleMarker, GeoJSON, MapContainer, Polyline, Popup, TileLayer, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

/** Centro de Buenaventura y límites del mapa: los mismos del backend (LIMITES_BUENAVENTURA). */
const CENTRO = [3.8801, -77.0312];
const ZOOM_INICIAL = 14;
const LIMITES = [
  [3.0, -77.7],
  [4.3, -76.4],
];

const ESTILO_PERIMETRO = { color: '#0b6a4a', weight: 2, dashArray: '6 6', fillColor: '#0b8450', fillOpacity: 0.04 };

function CapturaClics({ deshabilitado, onPunto }) {
  useMapEvents({
    click(e) {
      if (!deshabilitado) onPunto([Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))]);
    },
  });
  return null;
}

/**
 * Mapa para dibujar el trazado de una ruta (ECO-18 / RF-15).
 * Componente controlado: la página guarda los puntos y decide cuándo enviarlos al backend.
 */
export default function MapaTrazadoRuta({ puntos, onCambiar, deshabilitado = false }) {
  const [perimetro, setPerimetro] = useState(null);

  // Perímetro urbano (public/geo) como referencia visual; si no carga, el mapa funciona igual.
  useEffect(() => {
    let activo = true;
    fetch('/geo/zona-urbana.geojson')
      .then((r) => (r.ok ? r.json() : null))
      .then((geo) => activo && setPerimetro(geo))
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, []);

  return (
    <div className="mapa-trazado">
      <MapContainer
        center={CENTRO}
        zoom={ZOOM_INICIAL}
        minZoom={11}
        maxBounds={LIMITES}
        maxBoundsViscosity={1}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {perimetro && <GeoJSON data={perimetro} style={ESTILO_PERIMETRO} interactive={false} />}
        <CapturaClics deshabilitado={deshabilitado} onPunto={(p) => onCambiar([...puntos, p])} />
        {puntos.length >= 2 && <Polyline positions={puntos} pathOptions={{ color: '#0b6a4a', weight: 5 }} />}
        {puntos.map((p, i) => (
          <CircleMarker
            key={`${i}-${p[0]}-${p[1]}`}
            center={p}
            radius={i === 0 || i === puntos.length - 1 ? 8 : 5}
            pathOptions={{
              color: '#ffffff',
              weight: 2,
              fillColor: i === 0 ? '#1e9f67' : i === puntos.length - 1 ? '#c0392b' : '#0b3b3c',
              fillOpacity: 1,
            }}
          >
            <Popup>
              {i === 0 ? 'Inicio' : i === puntos.length - 1 ? 'Fin' : `Punto ${i + 1}`}: {p[0]}, {p[1]}
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
