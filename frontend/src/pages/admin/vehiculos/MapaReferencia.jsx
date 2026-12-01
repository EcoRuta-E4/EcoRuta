/**
 * Mapa de referencia dibujado para la ficha del vehículo. No es un mapa real ni muestra posiciones:
 * el mapa con Leaflet y las rutas llegan en la entrega 3, y la simulación GPS en la entrega 4.
 * (Antes se usaba mapa-simulacion.png, pero esa imagen trae escrito "EKO-208 · ~14 min" y
 * parecía un dato real junto a otro vehículo.)
 */
export default function MapaReferencia({ color = '#0b8450' }) {
  return (
    <svg className="detalle-map-img" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Mapa de referencia de Buenaventura">
      <rect width="600" height="300" fill="#eef2f1" />
      <path d="M0 0H170C150 40 175 70 140 110S70 160 95 215 60 300 40 300H0Z" fill="#cfdde3" />
      <path d="M0 170C40 160 70 190 120 180S180 230 150 300H0Z" fill="#c4d6dd" />
      <g fill="none" stroke="#ffffff" strokeWidth="7" strokeLinecap="round">
        <path d="M150 260C230 240 300 245 380 210S520 140 600 130" />
        <path d="M260 0C270 80 300 140 330 300" />
        <path d="M430 0C440 70 470 130 520 300" />
      </g>
      <g fill="none" stroke="#e1e7e8" strokeWidth="3">
        <path d="M200 70H600M210 175H600M360 20L560 280" />
      </g>
      <text x="196" y="286" fill="#4f6a70" fontSize="16" fontFamily="Poppins, sans-serif">Buenaventura</text>
      <g transform="translate(380 160)">
        <circle r="22" fill={color} opacity=".18" />
        <circle r="10" fill={color} stroke="#fff" strokeWidth="3" />
      </g>
    </svg>
  );
}
