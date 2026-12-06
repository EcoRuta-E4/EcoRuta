import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import { actualizarPerfil, cambiarContrasena, obtenerPerfil } from '../../api/cuenta.js';
import { misDenuncias } from '../../api/denuncias.js';
import { misPublicaciones } from '../../api/comunidad.js';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import Aviso from '../../components/ciudadano/Aviso.jsx';
import Avatar from '../../components/ciudadano/Avatar.jsx';
import BuscadorBarrio from '../../components/ciudadano/BuscadorBarrio.jsx';
import IndicadorContrasena from '../../components/ciudadano/IndicadorContrasena.jsx';
import TarjetaDenuncia from '../../components/ciudadano/TarjetaDenuncia.jsx';
import TarjetaPublicacion from '../../components/ciudadano/TarjetaPublicacion.jsx';
import { contrasenaValida } from '../../components/ciudadano/contrasena.js';
import { erroresPorCampo, fechaCorta, mensajeDeError } from '../../components/ciudadano/utilidades.js';
import './mi-cuenta.css';

const PESTANAS = [
  { clave: 'perfil', etiqueta: 'Mis datos' },
  { clave: 'denuncias', etiqueta: 'Mis denuncias' },
  { clave: 'publicaciones', etiqueta: 'Mis publicaciones' },
];

const campoError = (id, errores, campo) =>
  errores[campo] ? (
    <span id={`${id}-error`} className="cz-field-error">
      {errores[campo]}
    </span>
  ) : null;

/** Nombre y barrio (el correo no se cambia). Al guardar, el backend devuelve un token nuevo con el nombre. */
function FormPerfil({ perfil, onGuardado }) {
  const { actualizarSesion } = useAuth();
  const [nombre, setNombre] = useState(perfil.nombre);
  const [barrio, setBarrio] = useState(perfil.barrioId ? { id: perfil.barrioId, nombre: perfil.barrioNombre } : null);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    const limpio = nombre.trim().replace(/\s+/g, ' ');
    if (limpio.length < 3 || limpio.length > 100) {
      setErrores({ nombre: 'Escribe tu nombre completo (entre 3 y 100 caracteres).' });
      return;
    }
    setEnviando(true);
    setErrores({});
    setError('');
    setExito('');
    try {
      const r = await actualizarPerfil({ nombre: limpio, barrioId: barrio?.id ?? null });
      actualizarSesion(r.token, r.usuario);
      onGuardado(r.datos);
      setExito(r.mensaje || 'Tus datos quedaron actualizados.');
    } catch (err) {
      setErrores(erroresPorCampo(err));
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="cz-card cz-form cz-cuenta__form" onSubmit={enviar} noValidate>
      <h2 className="cz-h3">Mis datos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {exito && <Aviso tipo="ok">{exito}</Aviso>}
      <div className="cz-field">
        <label className="cz-label" htmlFor="cta-nombre">
          Nombre completo
        </label>
        <input
          id="cta-nombre"
          className="cz-input"
          autoComplete="name"
          value={nombre}
          maxLength={100}
          onChange={(e) => setNombre(e.target.value)}
          aria-invalid={!!errores.nombre}
          aria-describedby={errores.nombre ? 'cta-nombre-error' : 'cta-nombre-ayuda'}
        />
        <span id="cta-nombre-ayuda" className="cz-help">
          En público solo se muestra tu nombre y la inicial de tu apellido.
        </span>
        {campoError('cta-nombre', errores, 'nombre')}
      </div>
      <div className="cz-field">
        <label className="cz-label" htmlFor="cta-correo">
          Correo electrónico
        </label>
        <input id="cta-correo" className="cz-input" value={perfil.correo} readOnly aria-describedby="cta-correo-ayuda" />
        <span id="cta-correo-ayuda" className="cz-help">
          {perfil.correoVerificado
            ? '✓ Correo confirmado. No se puede cambiar y nunca se muestra en público.'
            : 'Correo sin confirmar: abre el enlace que te enviamos (o pide uno nuevo en el aviso de arriba). No se muestra en público.'}
        </span>
      </div>
      <div className="cz-field">
        <BuscadorBarrio label="Barrio (opcional)" valor={barrio} onElegir={setBarrio} invalido={!!errores.barrioId} />
        {campoError('cta-barrio', errores, 'barrioId')}
      </div>
      <button type="submit" className="cz-btn" disabled={enviando}>
        {enviando ? 'Guardando…' : 'Guardar cambios'}
      </button>
    </form>
  );
}

/** Cambio de contraseña: pide la actual. */
function FormContrasena() {
  const [f, setF] = useState({ actual: '', nueva: '', confirmacion: '' });
  const [ver, setVer] = useState(false);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [enviando, setEnviando] = useState(false);

  const cambiar = (campo) => (e) => setF((p) => ({ ...p, [campo]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    const encontrados = {};
    if (!f.actual) encontrados.actual = 'Escribe tu contraseña actual.';
    if (!contrasenaValida(f.nueva)) {
      encontrados.nueva = 'La contraseña debe tener mínimo 8 caracteres, con al menos una letra y un número.';
    } else if (f.nueva === f.actual) {
      encontrados.nueva = 'La nueva contraseña debe ser diferente de la actual.';
    }
    if (f.confirmacion !== f.nueva) encontrados.confirmacion = 'Las contraseñas no coinciden.';
    setErrores(encontrados);
    setExito('');
    if (Object.keys(encontrados).length) {
      setError('Revisa los campos marcados.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const r = await cambiarContrasena(f.actual, f.nueva);
      setF({ actual: '', nueva: '', confirmacion: '' });
      setExito(r.mensaje || 'Tu contraseña quedó actualizada.');
    } catch (err) {
      setErrores(erroresPorCampo(err));
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  const describe = (campo, extra) => [extra, errores[campo] ? `cta-${campo}-error` : null].filter(Boolean).join(' ') || undefined;

  return (
    <form className="cz-card cz-form cz-cuenta__form" onSubmit={enviar} noValidate>
      <h2 className="cz-h3">Cambiar contraseña</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {exito && <Aviso tipo="ok">{exito}</Aviso>}
      <div className="cz-field">
        <label className="cz-label" htmlFor="cta-actual">
          Contraseña actual
        </label>
        <div className="cz-pass">
          <input
            id="cta-actual"
            className="cz-input"
            type={ver ? 'text' : 'password'}
            autoComplete="current-password"
            value={f.actual}
            onChange={cambiar('actual')}
            maxLength={72}
            aria-invalid={!!errores.actual}
            aria-describedby={describe('actual')}
          />
          <button type="button" onClick={() => setVer((v) => !v)} aria-pressed={ver}>
            {ver ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
        {campoError('cta-actual', errores, 'actual')}
      </div>
      <div className="cz-field">
        <label className="cz-label" htmlFor="cta-nueva">
          Nueva contraseña
        </label>
        <input
          id="cta-nueva"
          className="cz-input"
          type={ver ? 'text' : 'password'}
          autoComplete="new-password"
          value={f.nueva}
          onChange={cambiar('nueva')}
          maxLength={72}
          aria-invalid={!!errores.nueva}
          aria-describedby={describe('nueva', 'cta-fuerza')}
        />
        <IndicadorContrasena valor={f.nueva} id="cta-fuerza" />
        {campoError('cta-nueva', errores, 'nueva')}
      </div>
      <div className="cz-field">
        <label className="cz-label" htmlFor="cta-confirmacion">
          Confirma la nueva contraseña
        </label>
        <input
          id="cta-confirmacion"
          className="cz-input"
          type={ver ? 'text' : 'password'}
          autoComplete="new-password"
          value={f.confirmacion}
          onChange={cambiar('confirmacion')}
          maxLength={72}
          aria-invalid={!!errores.confirmacion}
          aria-describedby={describe('confirmacion')}
        />
        {campoError('cta-confirmacion', errores, 'confirmacion')}
      </div>
      <button type="submit" className="cz-btn cz-btn--out" disabled={enviando}>
        {enviando ? 'Cambiando…' : 'Cambiar contraseña'}
      </button>
    </form>
  );
}

/** Lista de lo publicado por el ciudadano (denuncias o publicaciones), incluidas las ocultas por moderación. */
function MisElementos({ cargar, Tarjeta, prop, vacio, crear }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    cargar()
      .then((r) => vivo && setLista(r.datos))
      .catch((err) => vivo && setError(mensajeDeError(err)));
    return () => {
      vivo = false;
    };
  }, [cargar]);

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!lista) return <p className="cz-empty">Cargando…</p>;
  if (!lista.length) {
    return (
      <div className="cz-empty">
        <strong>{vacio}</strong>
        <Link to={crear.to} className="cz-btn cz-btn--sm">
          {crear.texto}
        </Link>
      </div>
    );
  }
  return (
    <div className="cz-grid cz-grid--3">
      {lista.map((item) => (
        <Tarjeta key={item.id} {...{ [prop]: item }} />
      ))}
    </div>
  );
}

export default function MiCuentaPage() {
  useTitulo('Mi cuenta');
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = PESTANAS.some((p) => p.clave === params.get('tab')) ? params.get('tab') : 'perfil';
  const [perfil, setPerfil] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    obtenerPerfil()
      .then((r) => vivo && setPerfil(r.datos))
      .catch((err) => vivo && setError(mensajeDeError(err)));
    return () => {
      vivo = false;
    };
  }, []);

  function elegir(clave) {
    setParams(clave === 'perfil' ? {} : { tab: clave }, { replace: true });
  }

  function alTeclear(e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = PESTANAS.findIndex((p) => p.clave === tab);
    const sig = PESTANAS[(i + (e.key === 'ArrowRight' ? 1 : PESTANAS.length - 1)) % PESTANAS.length];
    elegir(sig.clave);
    document.getElementById(`cta-tab-${sig.clave}`)?.focus();
  }

  function salir() {
    logout();
    navigate('/', { replace: true });
  }

  return (
    <section className="cz-section cz-section--alt">
      <div className="cz-wrap">
        <div className="cz-head cz-cuenta__head">
          <div className="cz-cuenta__quien">
            {perfil && <Avatar nombre={perfil.nombre} grande />}
            <div>
              <p className="cz-eyebrow">Mi cuenta</p>
              <h1 className="cz-h1">{perfil ? perfil.nombre : 'Mi cuenta'}</h1>
              {perfil && (
                <p className="cz-lead">
                  {perfil.barrioNombre ? `${perfil.barrioNombre} · ` : ''}Con nosotros desde {fechaCorta(perfil.creadoEn)}
                </p>
              )}
            </div>
          </div>
          <button type="button" className="cz-btn cz-btn--out" onClick={salir}>
            Cerrar sesión
          </button>
        </div>

        <div className="cz-tabs" role="tablist" aria-label="Secciones de mi cuenta" onKeyDown={alTeclear}>
          {PESTANAS.map((p) => (
            <button
              key={p.clave}
              type="button"
              role="tab"
              id={`cta-tab-${p.clave}`}
              aria-controls="cta-panel"
              aria-selected={tab === p.clave}
              tabIndex={tab === p.clave ? 0 : -1}
              onClick={() => elegir(p.clave)}
            >
              {p.etiqueta}
            </button>
          ))}
        </div>

        <div id="cta-panel" role="tabpanel" aria-labelledby={`cta-tab-${tab}`}>
          {tab === 'perfil' &&
            (error ? (
              <Aviso tipo="error">{error}</Aviso>
            ) : !perfil ? (
              <p className="cz-empty">Cargando tus datos…</p>
            ) : (
              <div className="cz-cuenta__formularios">
                <FormPerfil perfil={perfil} onGuardado={setPerfil} />
                <FormContrasena />
              </div>
            ))}
          {tab === 'denuncias' && (
            <MisElementos
              cargar={misDenuncias}
              Tarjeta={TarjetaDenuncia}
              prop="denuncia"
              vacio="Todavía no has publicado denuncias."
              crear={{ to: '/denuncias/nueva', texto: '+ Nueva denuncia' }}
            />
          )}
          {tab === 'publicaciones' && (
            <MisElementos
              cargar={misPublicaciones}
              Tarjeta={TarjetaPublicacion}
              prop="publicacion"
              vacio="Todavía no has publicado en el foro."
              crear={{ to: '/comunidad/nueva', texto: '+ Nueva publicación' }}
            />
          )}
        </div>
      </div>
    </section>
  );
}
