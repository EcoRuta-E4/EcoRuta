import { useEffect } from 'react';
import { Marker, useMap, useMapEvents } from 'react-leaflet';
import MapaBase from './MapaBase.jsx';
import { dentroDeBuenaventura, iconoUbicacion } from './constantes.js';

function AlHacerClic({ onElegir }) {
  useMapEvents({
    click(e) {
      onElegir({ lat: Number(e.latlng.lat.toFixed(6)), lng: Number(e.latlng.lng.toFixed(6)) });
    },
  });
  return null;
}

// Si la ubicación llega del GPS ("Usar mi ubicación"), el mapa se mueve hasta ella
function Seguir({ ubicacion }) {
  const map = useMap();
  const lat = ubicacion?.lat;
  const lng = ubicacion?.lng;
  useEffect(() => {
    if (lat !== undefined && lng !== undefined) map.setView([lat, lng], Math.max(map.getZoom(), 16));
  }, [lat, lng, map]);
  return null;
}

/** Mapa para marcar dónde ocurre el problema: un clic deja el marcador (solo dentro de Buenaventura). */
export default function SelectorUbicacion({ ubicacion, onElegir, onFuera }) {
  const elegir = (p) => (dentroDeBuenaventura(p.lat, p.lng) ? onElegir(p) : onFuera?.());
  return (
    <MapaBase alto={300} etiqueta="Mapa para marcar la ubicación del problema. Haz clic donde ocurre.">
      <AlHacerClic onElegir={elegir} />
      <Seguir ubicacion={ubicacion} />
      {ubicacion && <Marker position={[ubicacion.lat, ubicacion.lng]} icon={iconoUbicacion} title="Ubicación elegida" alt="Ubicación elegida" />}
    </MapaBase>
  );
}
