import { useEffect } from 'react';
import { Marker, Popup, useMap } from 'react-leaflet';
import MapaBase from './MapaBase.jsx';
import { iconoPunto, iconoUbicacion } from './constantes.js';

function Encuadrar({ coordenadas }) {
  const map = useMap();
  const clave = JSON.stringify(coordenadas);
  useEffect(() => {
    if (coordenadas.length === 1) map.setView(coordenadas[0], 16);
    else if (coordenadas.length > 1) map.fitBounds(coordenadas, { padding: [30, 30], maxZoom: 17 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, map]);
  return null;
}

/**
 * Minimapa de solo lectura: puntos de recolección (pines naranja) o una ubicación (denuncia).
 * puntos: [{ id, nombre, referencia, lat, lng }]  ·  ubicacion: { lat, lng }
 */
export default function MiniMapa({ puntos = [], ubicacion = null, alto = 300, etiqueta }) {
  const coordenadas = ubicacion ? [[ubicacion.lat, ubicacion.lng]] : puntos.map((p) => [p.lat, p.lng]);
  return (
    <MapaBase alto={alto} etiqueta={etiqueta}>
      <Encuadrar coordenadas={coordenadas} />
      {puntos.map((p) => (
        <Marker key={p.id} position={[p.lat, p.lng]} icon={iconoPunto()} title={p.nombre} alt={p.nombre}>
          <Popup>
            <b>{p.nombre}</b>
            {p.referencia && <div>{p.referencia}</div>}
          </Popup>
        </Marker>
      ))}
      {ubicacion && <Marker position={[ubicacion.lat, ubicacion.lng]} icon={iconoUbicacion} title="Ubicación reportada" alt="Ubicación reportada" />}
    </MapaBase>
  );
}
