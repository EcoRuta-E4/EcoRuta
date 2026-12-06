import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import Aviso from '../../components/ciudadano/Aviso.jsx';
import Avatar from '../../components/ciudadano/Avatar.jsx';
import { CATEGORIAS_FORO } from '../../components/ciudadano/etiquetas.js';
import { haceCuanto, mensajeDeError, erroresPorCampo } from '../../components/ciudadano/utilidades.js';
import { comentar, eliminarComentario, eliminarPublicacion, obtenerPublicacion } from '../../api/comunidad.js';
import './comunidad.css';

export default function PublicacionDetallePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { esCiudadano } = useAuth();
  const [p, setP] = useState(null);
  const [error, setError] = useState('');
  const [texto, setTexto] = useState('');
  const [errorComentario, setErrorComentario] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState(location.state?.creada ? 'Tu publicación quedó en el foro.' : '');
  useTitulo(p ? p.titulo : 'Publicación');

  useEffect(() => {
    let vigente = true;
    obtenerPublicacion(id)
      .then((r) => {
        if (!vigente) return;
        setP(r.datos);
        setError('');
      })
      .catch((err) => vigente && setError(mensajeDeError(err)));
    return () => {
      vigente = false;
    };
  }, [id]);

  async function enviarComentario(e) {
    e.preventDefault();
    const limpio = texto.trim();
    if (limpio.length < 2 || limpio.length > 1000) {
      setErrorComentario('El comentario debe tener entre 2 y 1000 caracteres.');
      return;
    }
    setEnviando(true);
    setErrorComentario('');
    try {
      const { datos } = await comentar(p.id, limpio);
      setP((prev) => ({ ...prev, comentarios: [...prev.comentarios, datos] }));
      setTexto('');
    } catch (err) {
      setErrorComentario(erroresPorCampo(err).contenido || mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  async function borrarPublicacion() {
    if (!window.confirm('¿Eliminar tu publicación? También se borran sus comentarios. No se puede deshacer.')) return;
    try {
      await eliminarPublicacion(p.id);
      navigate('/comunidad', { replace: true });
    } catch (err) {
      setAviso('');
      setError(mensajeDeError(err));
    }
  }

  async function borrarComentario(c) {
    if (!window.confirm('¿Eliminar tu comentario?')) return;
    try {
      await eliminarComentario(c.id);
      setP((prev) => ({ ...prev, comentarios: prev.comentarios.filter((x) => x.id !== c.id) }));
    } catch (err) {
      setErrorComentario(mensajeDeError(err));
    }
  }

  const volver = encodeURIComponent(location.pathname);

  return (
    <section className="cz-section cz-section--alt">
      <div className="cz-wrap cz-wrap--angosto">
        <Link to="/comunidad" className="cz-volver">← Volver a Comunidad</Link>
        {aviso && <Aviso tipo="ok">{aviso}</Aviso>}
        {error && <Aviso tipo="error" titulo="No pudimos mostrar esta publicación.">{error}</Aviso>}
        {!error && !p && <p className="cz-loading">Cargando la publicación…</p>}

        {p && (
          <>
            <article className="cz-publicacion">
              <div className="cz-foro-item__autor">
                <Avatar nombre={p.autorNombre} grande />
                <span>
                  <b>{p.autorNombre}</b>
                  <br />
                  <span className="cz-small">{haceCuanto(p.creadoEn)}{p.barrio && ` · 📍 ${p.barrio.nombre}`}</span>
                </span>
              </div>
              <span className={`cz-badge cz-badge--neutral cz-cat cz-cat--${p.categoria}`}>{CATEGORIAS_FORO[p.categoria]}</span>
              <h1 className="cz-h2">{p.titulo}</h1>
              {/* Texto plano: React lo escapa; los saltos de línea se respetan con CSS */}
              <p className="cz-publicacion__texto">{p.contenido}</p>
              {p.esMia && (
                <button type="button" className="cz-btn cz-btn--danger cz-btn--sm" onClick={borrarPublicacion}>Eliminar publicación</button>
              )}
            </article>

            <section className="cz-comentarios" aria-labelledby="titulo-comentarios">
              <h2 className="cz-h3" id="titulo-comentarios">
                {p.comentarios.length} {p.comentarios.length === 1 ? 'comentario' : 'comentarios'}
              </h2>
              <ol className="cz-comentarios__lista">
                {p.comentarios.map((c) => (
                  <li key={c.id} className="cz-comentario">
                    <Avatar nombre={c.autorNombre} />
                    <div>
                      <p className="cz-m0"><b>{c.autorNombre}</b> <span className="cz-small">· {haceCuanto(c.creadoEn)}</span></p>
                      <p className="cz-comentario__texto">{c.contenido}</p>
                      {c.esMio && (
                        <button type="button" className="cz-link-boton" onClick={() => borrarComentario(c)}>Eliminar</button>
                      )}
                    </div>
                  </li>
                ))}
              </ol>

              {esCiudadano ? (
                <form className="cz-form cz-comentar" onSubmit={enviarComentario} noValidate>
                  <label className="cz-label" htmlFor="nuevo-comentario">Escribe un comentario</label>
                  <textarea id="nuevo-comentario" className="cz-textarea" rows={3} maxLength={1000} value={texto}
                    onChange={(e) => setTexto(e.target.value)} aria-invalid={!!errorComentario}
                    aria-describedby={errorComentario ? 'comentario-error' : undefined} />
                  {errorComentario && <span id="comentario-error" className="cz-field-error" role="alert">{errorComentario}</span>}
                  <button type="submit" className="cz-btn cz-btn--sm" disabled={enviando}>{enviando ? 'Publicando…' : 'Comentar'}</button>
                </form>
              ) : (
                <p className="cz-comentar-invitacion">
                  <Link className="cz-link" to={`/ingresar?volver=${volver}`}>Ingresa</Link> o{' '}
                  <Link className="cz-link" to={`/registro?volver=${volver}`}>crea una cuenta</Link> para comentar.
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </section>
  );
}
