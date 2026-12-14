import { useEffect, useState } from 'react';
import { useAuth } from '../../../auth/AuthContext.jsx';
import {
  RUTA_FOTO_PERFIL,
  actualizarPerfil,
  cambiarContrasena,
  obtenerPerfil,
  quitarFotoPerfil,
  subirFotoPerfil,
} from '../../../api/cuenta.js';
import { REGLAS_CONTRASENA, contrasenaValida } from '../../../components/ciudadano/contrasena.js';
import { erroresPorCampo, mensajeDeError } from '../../../components/ciudadano/utilidades.js';
import { useSesionVencida } from '../vehiculos/utilidades.js';
import ControlesFoto from '../../../components/fotos/ControlesFoto.jsx';
import useFotoProtegida from '../../../components/fotos/useFotoProtegida.js';
import avatar from '../../../assets/avatar.png';
import './mi-cuenta-admin.css';

/**
 * Mi cuenta del administrador (/admin/cuenta): se abre desde la tarjeta del usuario en el menú lateral.
 * Usa los mismos endpoints de la cuenta del ciudadano, que solo piden sesión:
 *   GET /api/auth/perfil, PUT /api/auth/perfil { nombre } y PUT /api/auth/contrasena { actual, nueva }.
 * El correo y el rol no se cambian desde aquí (el backend tampoco lo permite).
 */
export default function MiCuentaAdminPage() {
  const sesionVencida = useSesionVencida();
  const [perfil, setPerfil] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    obtenerPerfil()
      .then((r) => vivo && setPerfil(r.datos))
      .catch((err) => vivo && !sesionVencida(err) && setError(mensajeDeError(err, 'No se pudieron cargar los datos de tu cuenta.')));
    return () => {
      vivo = false;
    };
  }, [sesionVencida]);

  return (
    <div className="mc">
      <header className="mc-cabecera">
        <h1>Mi cuenta</h1>
        <p>Datos de tu cuenta de administrador y cambio de contraseña.</p>
      </header>

      {error && (
        <div className="mc-aviso mc-aviso--error" role="alert">
          {error}
        </div>
      )}
      {!perfil && !error && <p className="mc-cargando">Cargando tu cuenta…</p>}

      {perfil && (
        <div className="mc-grid">
          <FormDatos perfil={perfil} onGuardado={setPerfil} sesionVencida={sesionVencida} />
          <FormContrasena sesionVencida={sesionVencida} />
        </div>
      )}
    </div>
  );
}

const fecha = (valor) =>
  valor ? new Date(valor).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' }) : '—';

/**
 * Foto y nombre (editables), correo y rol (solo lectura).
 * Al guardar el nombre, el backend devuelve un token nuevo con el nombre.
 * La foto se guarda aparte (PUT/DELETE /api/auth/perfil/foto) y el menú lateral la vuelve a pedir.
 */
function FormDatos({ perfil, onGuardado, sesionVencida }) {
  const { actualizarSesion, refrescarFotoPerfil } = useAuth();
  const fotoUrl = useFotoProtegida(RUTA_FOTO_PERFIL, perfil.fotoActualizadaEn);

  async function subirFoto(foto) {
    const r = await subirFotoPerfil(foto);
    onGuardado((p) => ({ ...p, fotoActualizadaEn: r.datos?.fotoActualizadaEn ?? new Date().toISOString() }));
    refrescarFotoPerfil();
    return r;
  }

  async function quitarFoto() {
    const r = await quitarFotoPerfil();
    onGuardado((p) => ({ ...p, fotoActualizadaEn: null }));
    refrescarFotoPerfil();
    return r;
  }

  const [nombre, setNombre] = useState(perfil.nombre);
  const [errorCampo, setErrorCampo] = useState('');
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [enviando, setEnviando] = useState(false);

  const limpio = nombre.trim().replace(/\s+/g, ' ');
  const sinCambios = limpio === perfil.nombre;

  async function enviar(e) {
    e.preventDefault();
    setExito('');
    if (limpio.length < 3 || limpio.length > 100) {
      setErrorCampo('El nombre debe tener entre 3 y 100 caracteres.');
      return;
    }
    setEnviando(true);
    setErrorCampo('');
    setError('');
    try {
      const r = await actualizarPerfil({ nombre: limpio });
      actualizarSesion(r.token, r.usuario);
      onGuardado(r.datos);
      setNombre(r.datos.nombre);
      setExito(r.mensaje || 'Datos actualizados.');
    } catch (err) {
      if (sesionVencida(err)) return;
      setErrorCampo(erroresPorCampo(err).nombre || '');
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="mc-card" onSubmit={enviar} noValidate>
      <h2>Datos de la cuenta</h2>
      <div className="mc-perfil">
        <img src={fotoUrl || avatar} alt={fotoUrl ? `Foto de ${perfil.nombre}` : ''} />
        <div>
          <b>{perfil.nombre}</b>
          <span>{perfil.rol === 'admin' ? 'Administrador' : perfil.rol}</span>
          <ControlesFoto
            tieneFoto={!!perfil.fotoActualizadaEn}
            onSubir={subirFoto}
            onQuitar={quitarFoto}
            onError={sesionVencida}
          />
        </div>
      </div>

      {error && (
        <div className="mc-aviso mc-aviso--error" role="alert">
          {error}
        </div>
      )}
      {exito && (
        <div className="mc-aviso mc-aviso--ok" role="status">
          {exito}
        </div>
      )}

      <label className="mc-campo" htmlFor="mc-nombre">
        <span>Nombre</span>
        <input
          id="mc-nombre"
          autoComplete="name"
          value={nombre}
          maxLength={100}
          onChange={(e) => setNombre(e.target.value)}
          aria-invalid={!!errorCampo}
          aria-describedby={errorCampo ? 'mc-nombre-error' : undefined}
        />
        {errorCampo && (
          <small id="mc-nombre-error" className="mc-error">
            {errorCampo}
          </small>
        )}
      </label>

      <dl className="mc-datos">
        <div>
          <dt>Correo</dt>
          <dd>{perfil.correo}</dd>
        </div>
        <div>
          <dt>Cuenta creada</dt>
          <dd>{fecha(perfil.creadoEn)}</dd>
        </div>
      </dl>
      <p className="mc-nota">El correo es el usuario para ingresar y no se puede cambiar desde aquí.</p>

      <div className="mc-botones">
        <button type="submit" className="mc-btn" disabled={enviando || sinCambios}>
          {enviando ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </div>
    </form>
  );
}

const VACIO = { actual: '', nueva: '', confirmacion: '' };

/** Cambio de contraseña: pide la actual; la nueva sigue las reglas del backend (8+ caracteres, letra y número). */
function FormContrasena({ sesionVencida }) {
  const [f, setF] = useState(VACIO);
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
      setF(VACIO);
      setVer(false);
      setExito(r.mensaje || 'Contraseña actualizada correctamente.');
    } catch (err) {
      if (sesionVencida(err)) return;
      setErrores(erroresPorCampo(err));
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  const campo = (clave, etiqueta, autoComplete, extra) => (
    <label className="mc-campo" htmlFor={`mc-${clave}`}>
      <span>{etiqueta}</span>
      <input
        id={`mc-${clave}`}
        type={ver ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={f[clave]}
        maxLength={72}
        onChange={cambiar(clave)}
        aria-invalid={!!errores[clave]}
        aria-describedby={[extra, errores[clave] ? `mc-${clave}-error` : null].filter(Boolean).join(' ') || undefined}
      />
      {errores[clave] && (
        <small id={`mc-${clave}-error`} className="mc-error">
          {errores[clave]}
        </small>
      )}
    </label>
  );

  return (
    <form className="mc-card" onSubmit={enviar} noValidate>
      <h2>Cambiar contraseña</h2>
      {error && (
        <div className="mc-aviso mc-aviso--error" role="alert">
          {error}
        </div>
      )}
      {exito && (
        <div className="mc-aviso mc-aviso--ok" role="status">
          {exito}
        </div>
      )}

      {campo('actual', 'Contraseña actual', 'current-password')}
      {campo('nueva', 'Nueva contraseña', 'new-password', 'mc-reglas')}
      <ul id="mc-reglas" className="mc-reglas">
        {REGLAS_CONTRASENA.map((r) => {
          const ok = r.ok(f.nueva);
          return (
            <li key={r.id} className={ok ? 'is-ok' : ''}>
              {ok ? '✓' : '•'} {r.texto}
            </li>
          );
        })}
      </ul>
      {campo('confirmacion', 'Confirmar nueva contraseña', 'new-password')}

      <label className="mc-check">
        <input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Mostrar contraseñas
      </label>

      <div className="mc-botones">
        <button type="submit" className="mc-btn" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Cambiar contraseña'}
        </button>
      </div>
    </form>
  );
}
