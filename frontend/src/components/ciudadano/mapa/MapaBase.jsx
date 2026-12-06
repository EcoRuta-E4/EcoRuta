import { MapContainer, TileLayer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { CENTRO, LIMITES, MIN_ZOOM, ZOOM_INICIAL, TILE_URL, TILE_ATRIBUCION } from './constantes.js';
import PerimetroUrbano from './PerimetroUrbano.jsx';

/** Mapa de Leaflet + OpenStreetMap limitado a Buenaventura, con el perímetro urbano punteado. */
export default function MapaBase({ children, alto = 320, centro = CENTRO, zoom = ZOOM_INICIAL, etiqueta, className = '' }) {
  return (
    <div className={`cz-mapa ${className}`} style={{ height: alto }} role="region" aria-label={etiqueta || 'Mapa de Buenaventura'}>
      <MapContainer
        center={centro}
        zoom={zoom}
        minZoom={MIN_ZOOM}
        maxBounds={LIMITES}
        maxBoundsViscosity={1}
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer url={TILE_URL} attribution={TILE_ATRIBUCION} />
        <PerimetroUrbano />
        {children}
      </MapContainer>
    </div>
  );
}
