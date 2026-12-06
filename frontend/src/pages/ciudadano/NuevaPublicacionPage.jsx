import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import Aviso from '../../components/ciudadano/Aviso.jsx';
import BuscadorBarrio from '../../components/ciudadano/BuscadorBarrio.jsx';
import { CATEGORIAS_FORO } from '../../components/ciudadano/etiquetas.js';
import { erroresPorCampo, mensajeDeError } from '../../components/ciudadano/utilidades.js';
import { crearPublicacion } from '../../api/comunidad.js';
import './comunidad.css';

function validar(f) {
  const e = {};
  if (!f.categoria) e.categoria = 'Elige una categoría.';
  const titulo = f.titulo.trim().replace(/\s+/g, ' ');
  if (titulo.length < 5 || titulo.length > 120) e.titulo = 'El título debe tener entre 5 y 120 caracteres.';
  const contenido = f.contenido.trim();
  if (contenido.length < 10 || contenido.length > 3000) e.contenido = 'El contenido debe tener entre 10 y 3000 caracteres.';
  return e;
}

export default function NuevaPublicacionPage() {
  useTitulo('Nueva publicación');
  const navigate = useNavigate();
  const [f, setF] = useState({ categoria: '', titulo: '', contenido: '' });
  const [barrio, setBarrio] = useState(null);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const cambiar = (campo) => (e) => {
    setF((prev) => ({ ...prev, [campo]: e.target.value }));
    if (errores[campo]) setErrores((prev) => ({ ...prev, [campo]: undefined }));
  };

  async function enviar(e) {
    e.preventDefault();
    if (enviando) return;
    const encontrados = validar(f);
    setErrores(encontrados);
    if (Object.keys(encontrados).length) {
      setError('Revisa los campos marcados.');
      document.getElementById(`pub-${Object.keys(encontrados)[0]}`)?.focus();
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const { datos } = await crearPublicacion({
        categoria: f.categoria,
        titulo: f.titulo.trim(),
        contenido: f.contenido.trim(),
        barrioId: barrio?.id ?? null,
      });
      navigate(`/comunidad/${datos.id}`, { replace: true, state: { creada: true } });
    } catch (err) {
      setErrores(erroresPorCampo(err));
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  const ayuda = (campo) => (errores[campo] ? `pub-${campo}-error` : undefined);
  const mensajeCampo = (campo) =>
    errores[campo] ? <span id={`pub-${campo}-error`} className="cz-field-error">{errores[campo]}</span> : null;

  return (
    <section className="cz-section cz-section--alt">
      <div className="cz-wrap cz-wrap--angosto">
        <Link to="/comunidad" className="cz-volver">← Volver a Comunidad</Link>
        <h1 className="cz-h1">Nueva publicación</h1>
        <p className="cz-lead">Comparte con tus vecinos. Se publica con tu nombre de pila y la inicial de tu apellido.</p>

        <form className="cz-form cz-tarjeta-form" onSubmit={enviar} noValidate>
          {error && <Aviso tipo="error">{error}</Aviso>}
          <div className="cz-field">
            <label className="cz-label" htmlFor="pub-categoria">Categoría *</label>
            <select id="pub-categoria" className="cz-select" value={f.categoria} onChange={cambiar('categoria')}
              aria-invalid={!!errores.categoria} aria-describedby={ayuda('categoria')} required>
              <option value="">Elige una categoría</option>
              {Object.entries(CATEGORIAS_FORO).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
            {mensajeCampo('categoria')}
          </div>
          <div className="cz-field">
            <label className="cz-label" htmlFor="pub-titulo">Título * <small>({f.titulo.trim().length}/120)</small></label>
            <input id="pub-titulo" className="cz-input" maxLength={120} value={f.titulo} onChange={cambiar('titulo')}
              aria-invalid={!!errores.titulo} aria-describedby={ayuda('titulo')} required />
            {mensajeCampo('titulo')}
          </div>
          <div className="cz-field">
            <label className="cz-label" htmlFor="pub-contenido">Contenido * <small>({f.contenido.trim().length}/3000)</small></label>
            <textarea id="pub-contenido" className="cz-textarea" rows={8} maxLength={3000} value={f.contenido} onChange={cambiar('contenido')}
              aria-invalid={!!errores.contenido} aria-describedby={ayuda('contenido')} required />
            {mensajeCampo('contenido')}
          </div>
          <div className="cz-field">
            <BuscadorBarrio label="Barrio (opcional)" valor={barrio} onElegir={setBarrio} />
          </div>
          <button type="submit" className="cz-btn cz-btn--block" disabled={enviando}>{enviando ? 'Publicando…' : 'Publicar'}</button>
        </form>
      </div>
    </section>
  );
}
