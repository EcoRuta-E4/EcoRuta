import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { GeoJSON, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

/** Centro y límites de Buenaventura: los mismos del Mapa de Rutas y del backend (LIMITES_BUENAVENTURA). */
const CENTRO = [3.8801, -77.0312];
const LIMITES = [
  [3.0, -77.7],
  [4.3, -76.4],
];
const ESTILO_PERIMETRO = { color: '#0b6a4a', weight: 2, dashArray: '6 6', fillColor: '#0b8450', fillOpacity: 0.04 };

/*
 * Iconos dibujados con CSS (puntos.css): así no dependen de las imágenes de Leaflet,
 * que con Vite no se encuentran si no se configuran aparte.
 */
const icono = (tipo) =>
  L.divIcon({
    className: '',
    html: `<span class="puntos-pin puntos-pin--${tipo}"></span>`,
    iconSize: [26, 34],
    iconAnchor: [13, 32],
    popupAnchor: [0, -28],
  });
const ICONOS = { activo: icono('activo'), inactivo: icono('inactivo'), nuevo: icono('nuevo') };

function CapturaClics({ deshabilitado, onClic }) {
  useMapEvents({
    click(e) {
      if (!deshabilitado) onClic([Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))]);
    },
  });
  return null;
}

/**
 * Cuando terminan de cargar los puntos de un barrio, los encuadra (o vuelve al centro si no tiene).
 * `clave` es null mientras carga, así el encuadre espera a que lleguen los puntos.
 */
function Encuadre({ clave, puntos }) {
  const mapa = useMap();
  // Los puntos se leen desde una ref: el encuadre depende solo del barrio (clave),
  // así el mapa no salta cada vez que se agrega o desactiva un punto.
  const puntosRef = useRef(puntos);
  useEffect(() => {
    puntosRef.current = puntos;
  }, [puntos]);
  useEffect(() => {
    if (clave === null) return;
    const lista = puntosRef.current;
    if (lista.length === 0) mapa.setView(CENTRO, 14);
    else if (lista.length === 1) mapa.setView([lista[0].latitud, lista[0].longitud], 17);
    else mapa.fitBounds(lista.map((p) => [p.latitud, p.longitud]), { padding: [40, 40], maxZoom: 17 });
  }, [clave, mapa]);
  return null;
}

/** Centra el mapa en el punto elegido desde la lista. */
function Enfoque({ punto }) {
  const mapa = useMap();
  useEffect(() => {
    if (punto) mapa.setView([punto.latitud, punto.longitud], Math.max(mapa.getZoom(), 17));
  }, [punto, mapa]);
  return null;
}

/**
 * Mapa de los puntos de recolección de un barrio (ECO-19 / RF-17).
 * - Un marcador por punto, con un Popup que muestra el nombre y la referencia.
 * - Clic en el mapa: propone la ubicación de un punto nuevo (la página muestra el formulario).
 */
export default function MapaPuntos({ claveEncuadre, puntos, borrador, enfocado, deshabilitado, onClicMapa, onCambiarEstado }) {
  const [perimetro, setPerimetro] = useState(null);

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
    <div className="puntos-mapa-lienzo">
      <MapContainer
        center={CENTRO}
        zoom={14}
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
        <Encuadre clave={claveEncuadre} puntos={puntos.filter((p) => p.activo)} />
        <Enfoque punto={enfocado} />
        <CapturaClics deshabilitado={deshabilitado} onClic={onClicMapa} />

        {puntos.map((p) => (
          <Marker key={p.id} position={[p.latitud, p.longitud]} icon={p.activo ? ICONOS.activo : ICONOS.inactivo}>
            <Popup>
              <strong>{p.nombre}</strong>
              {p.referencia && <div className="puntos-popup-ref">{p.referencia}</div>}
              <div className="puntos-popup-estado">{p.activo ? 'Activo' : 'Desactivado'}</div>
              <button
                type="button"
                className="puntos-popup-btn"
                onClick={() => onCambiarEstado(p)}
                disabled={deshabilitado}
              >
                {p.activo ? 'Desactivar' : 'Activar'}
              </button>
            </Popup>
          </Marker>
        ))}

        {borrador && <Marker position={borrador} icon={ICONOS.nuevo} />}
      </MapContainer>
    </div>
  );
}
