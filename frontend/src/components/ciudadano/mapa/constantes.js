import L from 'leaflet';

// Mismos límites que el mapa del panel administrativo: el mapa no sale del Distrito de Buenaventura.
export const CENTRO = [3.8801, -77.0312];
export const LIMITES = [
  [3.0, -77.7],
  [4.3, -76.4],
];
export const MIN_ZOOM = 11;
export const ZOOM_INICIAL = 14;

export const COLORES = {
  ruta: '#0b6a4a',
  recorrido: '#7f9599',
  inicio: '#1e9f67',
  fin: '#c0392b',
  punto: '#f59e0b',
  camion: '#0b6a4a',
};

export const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATRIBUCION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

/** ¿La coordenada está dentro de los límites del Distrito? (igual que el backend) */
export const dentroDeBuenaventura = (lat, lng) =>
  lat >= LIMITES[0][0] && lat <= LIMITES[1][0] && lng >= LIMITES[0][1] && lng <= LIMITES[1][1];

// Pin naranja de punto de recolección (SVG, sin imágenes externas)
export const iconoPunto = (destacado = false) =>
  L.divIcon({
    className: 'cz-pin',
    iconSize: destacado ? [34, 42] : [26, 32],
    iconAnchor: destacado ? [17, 41] : [13, 31],
    popupAnchor: [0, -28],
    html: `<svg viewBox="0 0 26 32" width="100%" height="100%" aria-hidden="true"><path d="M13 31s11-10.5 11-18A11 11 0 0 0 2 13c0 7.5 11 18 11 18z" fill="${COLORES.punto}" stroke="#fff" stroke-width="2.5"/><circle cx="13" cy="13" r="4" fill="#fff"/></svg>`,
  });

// Marcador de ubicación elegida (denuncias)
export const iconoUbicacion = L.divIcon({
  className: 'cz-pin',
  iconSize: [30, 38],
  iconAnchor: [15, 37],
  html: `<svg viewBox="0 0 26 32" width="100%" height="100%" aria-hidden="true"><path d="M13 31s11-10.5 11-18A11 11 0 0 0 2 13c0 7.5 11 18 11 18z" fill="${COLORES.fin}" stroke="#fff" stroke-width="2.5"/><circle cx="13" cy="13" r="4" fill="#fff"/></svg>`,
});

// Camión: recuadro verde con un camión dibujado
export const iconoCamion = L.divIcon({
  className: 'cz-camion-icono',
  iconSize: [40, 34],
  iconAnchor: [20, 17],
  popupAnchor: [0, -16],
  html: `<svg viewBox="0 0 40 34" width="40" height="34" aria-hidden="true"><circle cx="20" cy="17" r="17" fill="${COLORES.camion}" opacity=".18"/><rect x="5" y="6" width="30" height="22" rx="7" fill="${COLORES.camion}" stroke="#fff" stroke-width="2.5"/><path d="M10 13h12v8H10zM22 15h4l3 3v3h-7z" fill="#fff"/><circle cx="14" cy="22" r="2" fill="#fff"/><circle cx="25" cy="22" r="2" fill="#fff"/></svg>`,
});
