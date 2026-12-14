import { DIAS, diasEnTexto } from './utilidades.js';

/** Días L M X J V S D: los activos en verde. El texto accesible dice los días con palabras. */
export default function DiasSemana({ dias = [] }) {
  return (
    <>
      <ul className="cz-days" aria-hidden="true">
        {DIAS.map((d) => (
          <li key={d.n} className={`cz-day${dias.includes(d.n) ? ' is-on' : ''}`} title={d.nombre}>
            {d.corto}
          </li>
        ))}
      </ul>
      <span className="cz-sr-only">Días de servicio: {diasEnTexto(dias)}.</span>
    </>
  );
}
