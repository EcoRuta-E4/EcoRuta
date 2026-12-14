import { ESTADOS_DENUNCIA } from './etiquetas.js';

/** Etiqueta de estado: color + texto (nunca solo color). */
export default function EstadoDenuncia({ estado }) {
  return <span className={`cz-badge cz-badge--${estado}`}>{ESTADOS_DENUNCIA[estado] || estado}</span>;
}
