import { Link } from 'react-router-dom';
import EstadoDenuncia from './EstadoDenuncia.jsx';
import { CATEGORIAS_DENUNCIA, FOTO_CATEGORIA } from './etiquetas.js';
import { fechaCorta } from './utilidades.js';
import { urlFotoDenuncia } from '../../api/denuncias.js';

/** Tarjeta tipo publicación de una denuncia (lista, inicio y mi cuenta). */
export default function TarjetaDenuncia({ denuncia, accion = null }) {
  const d = denuncia;
  const foto = d.tieneFoto ? urlFotoDenuncia(d.id) : FOTO_CATEGORIA[d.categoria] || '/img/trabajadores.jpg';
  return (
    <article className="cz-post">
      <img
        src={foto}
        alt={d.tieneFoto ? `Foto de la denuncia: ${d.titulo}` : ''}
        loading="lazy"
        className={d.tieneFoto ? '' : 'cz-post__ilustrativa'}
      />
      <div className="cz-post__fila">
        <EstadoDenuncia estado={d.estado} />
        {d.oculta && <span className="cz-badge cz-badge--neutral">Oculta por moderación</span>}
        <span className="cz-small">{CATEGORIAS_DENUNCIA[d.categoria] || d.categoria}</span>
      </div>
      <p className="cz-post__meta">
        <span aria-hidden="true">📍</span> {d.barrio?.nombre} · {fechaCorta(d.creadoEn)}
      </p>
      <h3>
        <Link to={`/denuncias/${d.id}`} className="cz-post__link">{d.titulo}</Link>
      </h3>
      <p className="cz-post__texto">{d.extracto ?? d.descripcion}</p>
      <div className="cz-post__pie">
        {accion || (
          <span className="cz-small">
            <span aria-hidden="true">👍</span> {d.apoyos} {d.apoyos === 1 ? 'apoyo' : 'apoyos'}
          </span>
        )}
      </div>
    </article>
  );
}
