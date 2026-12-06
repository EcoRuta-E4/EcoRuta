import { REGLAS_CONTRASENA, fuerzaContrasena } from './contrasena.js';

/** Indicador de fuerza de la contraseña, con texto y lista de requisitos. */
export default function IndicadorContrasena({ valor, id }) {
  const f = fuerzaContrasena(valor);
  return (
    <div className="cz-fuerza" id={id}>
      <div className="cz-fuerza__barra" aria-hidden="true">
        <i style={{ width: valor ? `${(f.nivel + 1) * 20}%` : '0%', background: f.color }} />
      </div>
      {valor && <span className="cz-small" aria-live="polite">Fuerza: {f.texto}</span>}
      <ul>
        {REGLAS_CONTRASENA.map((r) => (
          <li key={r.id} className={r.ok(valor) ? 'is-ok' : undefined}>
            {r.texto}
            <span className="cz-sr-only">{r.ok(valor) ? ' (cumplido)' : ' (pendiente)'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
