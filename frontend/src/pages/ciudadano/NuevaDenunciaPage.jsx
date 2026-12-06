import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import Aviso from '../../components/ciudadano/Aviso.jsx';
import BuscadorBarrio from '../../components/ciudadano/BuscadorBarrio.jsx';
import { CATEGORIAS_DENUNCIA } from '../../components/ciudadano/etiquetas.js';
import { prepararFoto, kb } from '../../components/ciudadano/foto.js';
import { dentroDeBuenaventura } from '../../components/ciudadano/mapa/constantes.js';
import { erroresPorCampo, mensajeDeError } from '../../components/ciudadano/utilidades.js';
import { crearDenuncia } from '../../api/denuncias.js';
import './denuncias.css';

const SelectorUbicacion = lazy(() => import('../../components/ciudadano/mapa/SelectorUbicacion.jsx'));

const FUERA = 'Esa ubicación está fuera de Buenaventura. Marca un punto dentro del Distrito.';

function validar(f, barrio) {
  const e = {};
  if (!barrio) e.barrioId = 'Elige el barrio donde ocurre el problema.';
  if (!f.categoria) e.categoria = 'Elige una categoría.';
  const titulo = f.titulo.trim().replace(/\s+/g, ' ');
  if (titulo.length < 5 || titulo.length > 120) e.titulo = 'El título debe tener entre 5 y 120 caracteres.';
  const descripcion = f.descripcion.trim();
  if (descripcion.length < 20 || descripcion.length > 1000) e.descripcion = 'La descripción debe tener entre 20 y 1000 caracteres.';
  if (!f.entiende) e.entiende = 'Debes marcar esta casilla para publicar.';
  return e;
}

export default function NuevaDenunciaPage() {
  useTitulo('Nueva denuncia');
  const navigate = useNavigate();
  const [f, setF] = useState({ categoria: '', titulo: '', descripcion: '', entiende: false });
  const [barrio, setBarrio] = useState(null);
  const [ubicacion, setUbicacion] = useState(null);
  const [foto, setFoto] = useState(null);
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const cambiar = (campo) => (e) => {
    const valor = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setF((prev) => ({ ...prev, [campo]: valor }));
    if (errores[campo]) setErrores((prev) => ({ ...prev, [campo]: undefined }));
  };

  async function elegirFoto(e) {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    setProcesandoFoto(true);
    setErrores((prev) => ({ ...prev, foto: undefined }));
    try {
      setFoto(await prepararFoto(archivo));
    } catch (err) {
      setFoto(null);
      setErrores((prev) => ({ ...prev, foto: err.message }));
    } finally {
      setProcesandoFoto(false);
    }
  }

  function usarMiUbicacion() {
    if (!navigator.geolocation) {
      setErrores((prev) => ({ ...prev, lat: 'Tu navegador no permite obtener la ubicación. Marca el punto en el mapa.' }));
      return;
    }
    setBuscandoGps(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBuscandoGps(false);
        const p = { lat: Number(coords.latitude.toFixed(6)), lng: Number(coords.longitude.toFixed(6)) };
        if (!dentroDeBuenaventura(p.lat, p.lng)) {
          setErrores((prev) => ({ ...prev, lat: FUERA }));
          return;
        }
        setUbicacion(p);
        setErrores((prev) => ({ ...prev, lat: undefined }));
      },
      () => {
        setBuscandoGps(false);
        setErrores((prev) => ({ ...prev, lat: 'No pudimos obtener tu ubicación. Revisa el permiso del navegador o marca el punto en el mapa.' }));
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function enviar(e) {
    e.preventDefault();
    if (enviando || procesandoFoto) return;
    const encontrados = validar(f, barrio);
    setErrores(encontrados);
    if (Object.keys(encontrados).length) {
      setError('Revisa los campos marcados.');
      document.getElementById(`den-${Object.keys(encontrados)[0]}`)?.focus();
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const { datos } = await crearDenuncia({
        barrioId: barrio.id,
        categoria: f.categoria,
        titulo: f.titulo.trim(),
        descripcion: f.descripcion.trim(),
        lat: ubicacion?.lat ?? null,
        lng: ubicacion?.lng ?? null,
        foto: foto ? { tipo: foto.tipo, datos: foto.datos } : null,
      });
      navigate(`/denuncias/${datos.id}`, { replace: true, state: { creada: true } });
    } catch (err) {
      setErrores(erroresPorCampo(err));
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  const ayuda = (campo) => (errores[campo] ? `den-${campo}-error` : undefined);
  const mensajeCampo = (campo) =>
    errores[campo] ? <span id={`den-${campo}-error`} className="cz-field-error">{errores[campo]}</span> : null;

  return (
    <section className="cz-section cz-section--alt">
      <div className="cz-wrap cz-wrap--angosto">
        <Link to="/denuncias" className="cz-volver">← Volver a Denuncias</Link>
        <h1 className="cz-h1">Nueva denuncia</h1>
        <p className="cz-lead">Cuéntanos qué pasa y dónde. Tu reporte será público con tu nombre de pila y la inicial de tu apellido.</p>

        <form className="cz-form cz-tarjeta-form" onSubmit={enviar} noValidate>
          {error && <Aviso tipo="error">{error}</Aviso>}

          <div className="cz-field">
            <BuscadorBarrio
              label="Barrio *"
              valor={barrio}
              onElegir={(b) => {
                setBarrio(b);
                if (b) setErrores((prev) => ({ ...prev, barrioId: undefined }));
              }}
              invalido={!!errores.barrioId}
              describedBy={ayuda('barrioId')}
              requerido
            />
            {mensajeCampo('barrioId')}
          </div>

          <div className="cz-field">
            <label className="cz-label" htmlFor="den-categoria">Categoría *</label>
            <select id="den-categoria" className="cz-select" value={f.categoria} onChange={cambiar('categoria')}
              aria-invalid={!!errores.categoria} aria-describedby={ayuda('categoria')} required>
              <option value="">Elige una categoría</option>
              {Object.entries(CATEGORIAS_DENUNCIA).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
            {mensajeCampo('categoria')}
          </div>

          <div className="cz-field">
            <label className="cz-label" htmlFor="den-titulo">Título * <small>({f.titulo.trim().length}/120)</small></label>
            <input id="den-titulo" className="cz-input" value={f.titulo} onChange={cambiar('titulo')} maxLength={120}
              placeholder="Por ejemplo: Basura acumulada en la esquina de la Calle 4"
              aria-invalid={!!errores.titulo} aria-describedby={ayuda('titulo')} required />
            {mensajeCampo('titulo')}
          </div>

          <div className="cz-field">
            <label className="cz-label" htmlFor="den-descripcion">Descripción * <small>({f.descripcion.trim().length}/1000)</small></label>
            <textarea id="den-descripcion" className="cz-textarea" rows={5} value={f.descripcion} onChange={cambiar('descripcion')}
              maxLength={1000} placeholder="Qué ves, desde cuándo y cualquier detalle que ayude a encontrar el lugar."
              aria-invalid={!!errores.descripcion} aria-describedby={ayuda('descripcion')} required />
            {mensajeCampo('descripcion')}
          </div>

          <fieldset className="cz-fieldset">
            <legend className="cz-label">Ubicación <small>(opcional)</small></legend>
            <p className="cz-help">Haz clic en el mapa donde está el problema o usa tu ubicación actual.</p>
            <div className="cz-acciones-fila">
              <button type="button" className="cz-btn cz-btn--out cz-btn--sm" onClick={usarMiUbicacion} disabled={buscandoGps}>
                {buscandoGps ? 'Buscando…' : '📍 Usar mi ubicación'}
              </button>
              {ubicacion && (
                <button type="button" className="cz-btn cz-btn--ghost cz-btn--sm" onClick={() => setUbicacion(null)}>
                  Quitar ubicación
                </button>
              )}
              {ubicacion && <span className="cz-small">Marcada: {ubicacion.lat}, {ubicacion.lng}</span>}
            </div>
            <Suspense fallback={<p className="cz-loading">Cargando el mapa…</p>}>
              <SelectorUbicacion
                ubicacion={ubicacion}
                onElegir={(p) => {
                  setUbicacion(p);
                  setErrores((prev) => ({ ...prev, lat: undefined }));
                }}
                onFuera={() => setErrores((prev) => ({ ...prev, lat: FUERA }))}
              />
            </Suspense>
            {errores.lat && <span id="den-lat-error" className="cz-field-error" role="alert">{errores.lat}</span>}
          </fieldset>

          <div className="cz-field">
            <span className="cz-label" id="den-foto-titulo">Foto <small>(opcional, JPG, PNG o WebP)</small></span>
            {foto ? (
              <div className="cz-foto-previa">
                <img src={foto.vistaPrevia} alt="Vista previa de la foto que vas a publicar" />
                <div>
                  <p className="cz-small">Lista para enviar ({kb(foto.bytes)}).</p>
                  <button type="button" className="cz-btn cz-btn--ghost cz-btn--sm" onClick={() => setFoto(null)}>Quitar foto</button>
                </div>
              </div>
            ) : (
              <label className="cz-subir" htmlFor="den-foto">
                <input id="den-foto" type="file" accept="image/jpeg,image/png,image/webp" onChange={elegirFoto}
                  aria-describedby={`den-foto-ayuda ${ayuda('foto') || ''}`.trim()} aria-labelledby="den-foto-titulo" />
                <span>{procesandoFoto ? 'Preparando la foto…' : '📷 Elegir una foto'}</span>
              </label>
            )}
            <span id="den-foto-ayuda" className="cz-help">La reducimos automáticamente a 1280 px y menos de 500 KB. Una sola foto por denuncia.</span>
            {mensajeCampo('foto')}
          </div>

          <div className="cz-field">
            <label className="cz-check" htmlFor="den-entiende">
              <input id="den-entiende" type="checkbox" checked={f.entiende} onChange={cambiar('entiende')}
                aria-invalid={!!errores.entiende} aria-describedby={ayuda('entiende')} />
              <span>Entiendo que este reporte es público y no reemplaza una denuncia formal ante las autoridades.</span>
            </label>
            {mensajeCampo('entiende')}
          </div>

          <button type="submit" className="cz-btn cz-btn--block" disabled={enviando || procesandoFoto}>
            {enviando ? 'Publicando…' : 'Publicar denuncia'}
          </button>
        </form>
      </div>
    </section>
  );
}
