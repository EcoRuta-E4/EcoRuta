import { ESTADOS } from './comun.js';

// Piezas visuales compartidas por las pestañas de Participación ciudadana (estilo del panel admin).

export function Pill({ estado }) {
  return <span className={`par-pill par-pill--${estado}`}>{ESTADOS[estado] || estado}</span>;
}

export function Paginas({ datos, onCambiar }) {
  if (!datos || datos.totalPaginas <= 1) return null;
  return (
    <nav className="par-paginas" aria-label="Paginación">
      <button
        type="button"
        className="cond-btn cond-btn--borde cond-btn--sm"
        disabled={datos.pagina <= 1}
        onClick={() => onCambiar(datos.pagina - 1)}
      >
        Anterior
      </button>
      <span>
        Página {datos.pagina} de {datos.totalPaginas}
      </span>
      <button
        type="button"
        className="cond-btn cond-btn--borde cond-btn--sm"
        disabled={datos.pagina >= datos.totalPaginas}
        onClick={() => onCambiar(datos.pagina + 1)}
      >
        Siguiente
      </button>
    </nav>
  );
}

export function Avisos({ error, exito }) {
  return (
    <>
      {error && (
        <div className="par-error" role="alert">
          {error}
        </div>
      )}
      {exito && (
        <div className="cond-toast" role="status">
          {exito}
        </div>
      )}
    </>
  );
}
