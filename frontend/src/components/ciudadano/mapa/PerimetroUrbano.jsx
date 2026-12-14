import { useEffect, useState } from 'react';
import { GeoJSON } from 'react-leaflet';

let cache = null;

/** Perímetro urbano de Buenaventura (public/geo/zona-urbana.geojson), punteado. */
export default function PerimetroUrbano() {
  const [datos, setDatos] = useState(cache);

  useEffect(() => {
    if (cache) return undefined;
    let vigente = true;
    fetch('/geo/zona-urbana.geojson')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        cache = json;
        if (vigente) setDatos(json);
      })
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, []);

  if (!datos) return null;
  return (
    <GeoJSON
      data={datos}
      interactive={false}
      style={{ color: '#0b3b3c', weight: 2, dashArray: '6 8', fill: false, opacity: 0.55 }}
    />
  );
}
