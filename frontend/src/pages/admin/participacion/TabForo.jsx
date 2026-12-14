import { useState } from 'react';
import {
  listarComentariosAdmin,
  listarPublicacionesAdmin,
  ocultarComentarioAdmin,
  ocultarPublicacionAdmin,
} from '../../../api/participacion.js';
import { useSesionVencida } from '../conductores/utilidades.js';
import { Avisos, Paginas } from './piezas.jsx';
import { fechaHora, useAvisoTemporal, useLista } from './comun.js';

const CATEGORIAS = { consejo: 'Consejo', pregunta: 'Pregunta', iniciativa: 'Iniciativa', otro: 'Otro' };

/** Lista paginada con botón Ocultar / Mostrar (sirve para publicaciones y para comentarios). */
function ListaModerable({ titulo, cargar, cambiar, campoOculto, render, vacio }) {
  const sesionVencida = useSesionVencida();
  const [oculta, setOculta] = useState('');
  const [pagina, setPagina] = useState(1);
  const [exito, setExito] = useAvisoTemporal();
  const [recarga, setRecarga] = useState(0);
  const { datos, error, setError } = useLista(() => cargar({ oculta, pagina }), [oculta, pagina, recarga], sesionVencida);

  async function alternar(item) {
    try {
      const r = await cambiar(item.id, !item[campoOculto]);
      setExito(r.mensaje);
      setRecarga((n) => n + 1);
    } catch (err) {
      if (!sesionVencida(err)) setError(err.message);
    }
  }

  return (
    <section className="cond-card par-bloque" aria-label={titulo}>
      <header className="cond-card__head">
        <h2>{titulo}</h2>
        <select
          aria-label={`Filtrar ${titulo.toLowerCase()}`}
          value={oculta}
          onChange={(e) => {
            setOculta(e.target.value);
            setPagina(1);
          }}
        >
          <option value="">Todos</option>
          <option value="false">Visibles</option>
          <option value="true">Ocultos</option>
        </select>
      </header>
      <div className="par-bloque__cuerpo">
        <Avisos error={error} exito={exito} />
        {!datos && !error && <p className="cond-vacio">Cargando…</p>}
        {datos && !datos.elementos.length && <p className="cond-vacio">{vacio}</p>}
        <ul className="par-lista">
          {datos?.elementos.map((item) => (
            <li key={item.id} className={item[campoOculto] ? 'is-oculta' : ''}>
              <div className="par-lista__texto">{render(item)}</div>
              <button
                type="button"
                className={`cond-btn cond-btn--sm ${item[campoOculto] ? 'cond-btn--borde' : 'cond-btn--peligro'}`}
                onClick={() => alternar(item)}
              >
                {item[campoOculto] ? 'Mostrar' : 'Ocultar'}
              </button>
            </li>
          ))}
        </ul>
        <Paginas datos={datos} onCambiar={setPagina} />
      </div>
    </section>
  );
}

export default function TabForo() {
  return (
    <div className="par-dos-columnas">
      <ListaModerable
        titulo="Publicaciones"
        cargar={listarPublicacionesAdmin}
        cambiar={ocultarPublicacionAdmin}
        campoOculto="oculta"
        vacio="No hay publicaciones."
        render={(p) => (
          <>
            <b>{p.titulo}</b>
            <small>
              {CATEGORIAS[p.categoria] || p.categoria} · {p.autor.nombre} · {fechaHora(p.creadoEn)} ·{' '}
              {p.totalComentarios} {p.totalComentarios === 1 ? 'comentario' : 'comentarios'}
              {p.oculta ? ' · oculta' : ''}
            </small>
            <p className="par-pre">{p.extracto}</p>
          </>
        )}
      />
      <ListaModerable
        titulo="Comentarios"
        cargar={listarComentariosAdmin}
        cambiar={ocultarComentarioAdmin}
        campoOculto="oculto"
        vacio="No hay comentarios."
        render={(c) => (
          <>
            <p className="par-pre">{c.contenido}</p>
            <small>
              {c.autor.nombre} · en «{c.publicacion.titulo}» · {fechaHora(c.creadoEn)}
              {c.oculto ? ' · oculto' : ''}
            </small>
          </>
        )}
      />
    </div>
  );
}
