import { iniciales } from './utilidades.js';
import { rutaFotoConductor } from '../../../api/conductores.js';
import useFotoProtegida from '../../../components/fotos/useFotoProtegida.js';

const TONOS = ['#0b6a4a', '#0b3b3c', '#1177c4', '#8a5a00', '#6b4fa0', '#b3541a'];

// Muestra la foto del conductor si tiene (se pide con el token); si no, sus iniciales.
export function Avatar({ conductor, tamano = 'md' }) {
  const tono = TONOS[(Number(conductor?.id) || 0) % TONOS.length];
  const foto = useFotoProtegida(conductor?.id ? rutaFotoConductor(conductor.id) : null, conductor?.foto_actualizada_en || null);
  if (foto) {
    return <img className={`cond-avatar cond-avatar--${tamano} cond-avatar--foto`} src={foto} alt="" />;
  }
  return (
    <span className={`cond-avatar cond-avatar--${tamano}`} style={{ '--tono': tono }} aria-hidden="true">
      {iniciales(conductor)}
    </span>
  );
}

export function EstadoPill({ estado }) {
  return <span className={`cond-pill cond-pill--${estado.clave}`}>{estado.etiqueta}</span>;
}

export function MapaReferencia({ enRuta }) {
  return (
    <svg className="cond-mapa__svg" viewBox="0 0 600 260" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Mapa de referencia de Buenaventura">
      <rect width="600" height="260" fill="#eef2f1" />
      <path d="M0 0H170C150 40 175 70 140 105S70 150 95 200 60 260 40 260H0Z" fill="#cfdde3" />
      <path d="M0 150C40 140 70 170 120 160S180 200 150 260H0Z" fill="#c4d6dd" />
      <g fill="none" stroke="#ffffff" strokeWidth="7" strokeLinecap="round">
        <path d="M150 230C230 210 300 215 380 180S520 120 600 110" />
        <path d="M260 0C270 70 300 120 330 260" />
        <path d="M430 0C440 60 470 110 520 260" />
      </g>
      <g fill="none" stroke="#e1e7e8" strokeWidth="3">
        <path d="M200 60H600M210 150H600M360 20L560 240" />
      </g>
      <path d="M170 205C220 225 265 190 300 195S350 230 395 200 430 120 470 95 520 70 545 40" fill="none" stroke="#0b8450" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      {[[215, 214], [330, 205], [432, 128], [505, 76]].map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <path d="M0 0C-9-11-11-15-11-20a11 11 0 0122 0c0 5-2 9-11 20z" fill="#e3a31c" />
          <circle cy="-20" r="4.5" fill="#fff" />
        </g>
      ))}
      {enRuta && (
        <g transform="translate(470 95)">
          <circle r="16" fill="#0b8450" opacity=".2" />
          <circle r="8" fill="#0b8450" stroke="#fff" strokeWidth="3" />
        </g>
      )}
      <text x="190" y="40" fill="#4f6a70" fontSize="16" fontFamily="Poppins, sans-serif">Buenaventura</text>
    </svg>
  );
}

export function IconoBuscar() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}