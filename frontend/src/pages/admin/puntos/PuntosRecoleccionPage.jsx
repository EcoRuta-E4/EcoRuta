import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError } from '../../../api/client.js';
import { actualizarPunto, crearPunto, listarBarriosActivos, listarPuntos } from '../../../api/puntos.js';
import Icon from '../../../components/Icon.jsx';
import { useSesionVencida } from '../vehiculos/utilidades.js';
import MapaPuntos from './MapaPuntos.jsx';
import './puntos.css';

const FORM_VACIO = { nombre: '', referencia: '' };

/** Mensaje del backend (o del primer campo inválido) para mostrar al administrador. */
const mensajeDe = (err, porDefecto) =>
  (err instanceof ApiError && err.data?.detalles?.[0]?.mensaje) || (err instanceof Error && err.message) || porDefecto;

/** Agrupa los barrios por comuna para el selector. */
const agruparPorComuna = (barrios) => {
  const grupos = new Map();
  for (const b of barrios) {
    const titulo = b.comuna_numero ? `Comuna ${b.comuna_numero}${b.comuna_nombre ? ` · ${b.comuna_nombre}` : ''}` : 'Sin comuna';
    if (!grupos.has(titulo)) grupos.set(titulo, []);
    grupos.get(titulo).push(b);
  }
  return [...grupos.entries()];
};

/**
 * Puntos de recolección por barrio (ECO-19 / RF-17). Menú "Puntos de recolección" (/puntos-recoleccion).
 * Elegir un barrio, ver sus puntos en el mapa y registrar uno nuevo haciendo clic sobre el mapa.
 */
export default function PuntosRecoleccionPage() {
  const sesionVencida = useSesionVencida();
  const [barrios, setBarrios] = useState([]);
  const [barrioId, setBarrioId] = useState('');
  const [puntos, setPuntos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [borrador, setBorrador] = useState(null); // [lat, lng] del punto nuevo
  const [form, setForm] = useState(FORM_VACIO);
  const [enfocado, setEnfocado] = useState(null);
  const [aviso, setAviso] = useState(null); // { tipo: 'ok' | 'error', texto }

  const manejarError = useCallback(
    (err, porDefecto) => {
      if (!sesionVencida(err)) setAviso({ tipo: 'error', texto: mensajeDe(err, porDefecto) });
    },
    [sesionVencida],
  );

  // Barrios para el selector: empieza por el primero que ya tiene puntos
  useEffect(() => {
    let activo = true;
    listarBarriosActivos()
      .then((lista) => {
        if (!activo) return;
        setBarrios(lista);
        const inicial = lista.find((b) => b.total_puntos > 0) ?? lista[0];
        if (inicial) setBarrioId(String(inicial.id));
        else setCargando(false);
      })
      .catch((err) => {
        if (!activo) return;
        manejarError(err, 'No se pudieron cargar los barrios.');
        setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [manejarError]);

  // Puntos del barrio elegido
  useEffect(() => {
    if (!barrioId) return undefined;
    let activo = true;
    listarPuntos(barrioId)
      .then((lista) => activo && setPuntos(lista))
      .catch((err) => activo && manejarError(err, 'No se pudieron cargar los puntos del barrio.'))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [barrioId, manejarError]);

  const barrio = barrios.find((b) => String(b.id) === barrioId);
  const grupos = useMemo(() => agruparPorComuna(barrios), [barrios]);
  const activos = puntos.filter((p) => p.activo).length;

  const actualizarContador = (cuantos) =>
    setBarrios((prev) => prev.map((b) => (String(b.id) === barrioId ? { ...b, total_puntos: cuantos } : b)));

  const elegirBarrio = (id) => {
    setBarrioId(id);
    setPuntos([]);
    setCargando(true);
    setBorrador(null);
    setEnfocado(null);
    setForm(FORM_VACIO);
    setAviso(null);
  };

  const proponerUbicacion = (latlng) => {
    setAviso(null);
    setBorrador(latlng);
    // Pone el foco en el nombre para escribir de una vez
    requestAnimationFrame(() => document.getElementById('punto-nombre')?.focus());
  };

  const cancelar = () => {
    setBorrador(null);
    setForm(FORM_VACIO);
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!borrador || guardando) return;
    if (form.nombre.trim().length < 3) {
      setAviso({ tipo: 'error', texto: 'Escribe un nombre de al menos 3 caracteres, por ejemplo "Esquina del parque".' });
      return;
    }
    setGuardando(true);
    setAviso(null);
    try {
      const { mensaje, datos } = await crearPunto(barrioId, {
        nombre: form.nombre,
        referencia: form.referencia,
        latitud: borrador[0],
        longitud: borrador[1],
      });
      setPuntos((prev) => [datos, ...prev]);
      actualizarContador(activos + 1);
      setBorrador(null);
      setForm(FORM_VACIO);
      setAviso({ tipo: 'ok', texto: mensaje || 'Punto registrado.' });
    } catch (err) {
      manejarError(err, 'No se pudo registrar el punto.');
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstado = async (punto) => {
    setGuardando(true);
    setAviso(null);
    try {
      const { mensaje, datos } = await actualizarPunto(barrioId, punto.id, { activo: !punto.activo });
      setPuntos((prev) => prev.map((p) => (p.id === punto.id ? datos : p)));
      actualizarContador(activos + (datos.activo ? 1 : -1));
      setAviso({ tipo: 'ok', texto: mensaje });
    } catch (err) {
      manejarError(err, 'No se pudo cambiar el estado del punto.');
    } finally {
      setGuardando(false);
    }
  };

  const ocupado = cargando || guardando;

  return (
    <section className="puntos-page">
      <header className="puntos-head">
        <h1 className="puntos-title">Puntos de recolección</h1>
        <p className="puntos-subtitle">
          Elige un barrio y haz clic en el mapa para ubicar un punto nuevo. Los puntos activos se muestran a los ciudadanos.
        </p>
      </header>

      <div className="puntos-grid">
        <aside className="puntos-panel">
          <label className="puntos-label" htmlFor="barrio-select">
            Barrio
          </label>
          <select
            id="barrio-select"
            className="puntos-select"
            value={barrioId}
            onChange={(e) => elegirBarrio(e.target.value)}
            disabled={guardando || barrios.length === 0}
          >
            {barrios.length === 0 && <option value="">No hay barrios activos</option>}
            {grupos.map(([titulo, lista]) => (
              <optgroup key={titulo} label={titulo}>
                {lista.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nombre} · {b.total_puntos} {b.total_puntos === 1 ? 'punto' : 'puntos'}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          {barrio && (
            <p className="puntos-resumen">
              <strong>{activos}</strong> {activos === 1 ? 'punto activo' : 'puntos activos'}
              {puntos.length > activos && ` · ${puntos.length - activos} desactivado(s)`}
              {barrio.localidad_nombre && <span> · {barrio.localidad_nombre}</span>}
            </p>
          )}

          {borrador ? (
            <form className="puntos-form" onSubmit={guardar} noValidate>
              <p className="puntos-form-titulo">
                <Icon name="plus" size={16} /> Punto nuevo en {barrio?.nombre}
              </p>
              <p className="puntos-coord">
                {borrador[0]}, {borrador[1]} · <span>haz clic en otro lugar del mapa para moverlo</span>
              </p>
              <label className="puntos-label" htmlFor="punto-nombre">
                Nombre
              </label>
              <input
                id="punto-nombre"
                className="puntos-input"
                value={form.nombre}
                maxLength={100}
                placeholder="Ej.: Esquina del parque"
                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
              />
              <label className="puntos-label" htmlFor="punto-referencia">
                Referencia (opcional)
              </label>
              <input
                id="punto-referencia"
                className="puntos-input"
                value={form.referencia}
                maxLength={200}
                placeholder="Ej.: Calle 4 con carrera 42, frente a la iglesia"
                onChange={(e) => setForm((f) => ({ ...f, referencia: e.target.value }))}
              />
              <div className="puntos-form-acciones">
                <button type="button" className="puntos-btn puntos-btn--sec" onClick={cancelar} disabled={guardando}>
                  Cancelar
                </button>
                <button type="submit" className="puntos-btn" disabled={guardando}>
                  <Icon name="check" size={18} /> {guardando ? 'Guardando…' : 'Guardar punto'}
                </button>
              </div>
            </form>
          ) : (
            <p className="puntos-ayuda">
              <Icon name="map" size={16} /> Haz clic en el mapa para agregar un punto a {barrio?.nombre ?? 'este barrio'}.
            </p>
          )}

          {aviso && (
            <p className={`puntos-aviso puntos-aviso--${aviso.tipo}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>
              {aviso.texto}
            </p>
          )}

          <ul className="puntos-lista" aria-label={`Puntos de ${barrio?.nombre ?? 'el barrio'}`}>
            {!cargando && puntos.length === 0 && <li className="puntos-vacio">Este barrio todavía no tiene puntos.</li>}
            {puntos.map((p) => (
              <li key={p.id} className={p.activo ? '' : 'is-inactivo'}>
                <button type="button" className="puntos-item" onClick={() => setEnfocado(p)} title="Ver en el mapa">
                  <span className={`puntos-dot puntos-dot--${p.activo ? 'activo' : 'inactivo'}`} />
                  <span>
                    <strong>{p.nombre}</strong>
                    {p.referencia && <small>{p.referencia}</small>}
                  </span>
                </button>
                <button
                  type="button"
                  className="puntos-estado"
                  onClick={() => cambiarEstado(p)}
                  disabled={guardando}
                  aria-label={`${p.activo ? 'Desactivar' : 'Activar'} ${p.nombre}`}
                >
                  {p.activo ? 'Desactivar' : 'Activar'}
                </button>
              </li>
            ))}
          </ul>

          <ul className="puntos-leyenda">
            <li>
              <span className="puntos-dot puntos-dot--activo" /> Activo
            </li>
            <li>
              <span className="puntos-dot puntos-dot--inactivo" /> Desactivado
            </li>
            <li>
              <span className="puntos-dot puntos-dot--nuevo" /> Nuevo
            </li>
          </ul>
        </aside>

        <div className="puntos-mapa">
          {cargando && <div className="puntos-cargando">Cargando puntos…</div>}
          <MapaPuntos
            claveEncuadre={cargando ? null : barrioId}
            puntos={puntos}
            borrador={borrador}
            enfocado={enfocado}
            deshabilitado={ocupado || !barrioId}
            onClicMapa={proponerUbicacion}
            onCambiarEstado={cambiarEstado}
          />
        </div>
      </div>
    </section>
  );
}
