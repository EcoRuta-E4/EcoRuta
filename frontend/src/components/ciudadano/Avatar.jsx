import { inicialesDe } from './texto.js';

/** Avatar circular con las iniciales (nunca una foto ni el correo). */
export default function Avatar({ nombre, grande = false }) {
  return (
    <span className={`cz-avatar${grande ? ' cz-avatar--lg' : ''}`} aria-hidden="true">
      {inicialesDe(nombre)}
    </span>
  );
}
