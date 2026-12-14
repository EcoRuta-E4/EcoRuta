/** Paginación accesible: Anterior · Página X de Y · Siguiente */
export default function Paginacion({ pagina, totalPaginas, onCambiar }) {
  if (!totalPaginas || totalPaginas <= 1) return null;
  return (
    <nav className="cz-paginacion" aria-label="Paginación">
      <button type="button" className="cz-btn cz-btn--out cz-btn--sm" disabled={pagina <= 1} onClick={() => onCambiar(pagina - 1)}>
        ← Anterior
      </button>
      <span aria-live="polite">Página {pagina} de {totalPaginas}</span>
      <button type="button" className="cz-btn cz-btn--out cz-btn--sm" disabled={pagina >= totalPaginas} onClick={() => onCambiar(pagina + 1)}>
        Siguiente →
      </button>
    </nav>
  );
}
