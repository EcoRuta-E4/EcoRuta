import { Link } from 'react-router-dom';
import Avatar from './Avatar.jsx';
import { CATEGORIAS_FORO } from './etiquetas.js';
import { haceCuanto } from './utilidades.js';

/** Tarjeta de una publicación del foro (lista y Mi cuenta). */
export default function TarjetaPublicacion({ publicacion: p }) {
  return (
    <article className="cz-foro-item">
      <div className="cz-foro-item__autor">
        <Avatar nombre={p.autorNombre} />
        <span>
          <b>{p.autorNombre}</b>
          <span className="cz-small"> · {haceCuanto(p.creadoEn)}</span>
        </span>
      </div>
      <div className="cz-post__fila">
        <span className={`cz-badge cz-badge--neutral cz-cat cz-cat--${p.categoria}`}>{CATEGORIAS_FORO[p.categoria] || p.categoria}</span>
        {p.barrio && <span className="cz-small"><span aria-hidden="true">📍</span> {p.barrio.nombre}</span>}
        {p.oculta && <span className="cz-badge cz-badge--neutral">Oculta por moderación</span>}
      </div>
      <h3>
        <Link to={`/comunidad/${p.id}`} className="cz-post__link">{p.titulo}</Link>
      </h3>
      <p className="cz-post__texto">{p.extracto}</p>
      <p className="cz-small cz-m0">
        <span aria-hidden="true">💬</span> {p.totalComentarios} {p.totalComentarios === 1 ? 'comentario' : 'comentarios'}
      </p>
    </article>
  );
}
