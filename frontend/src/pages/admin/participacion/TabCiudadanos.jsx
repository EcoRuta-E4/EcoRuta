import { useState } from 'react';
import { cambiarActivoCiudadanoAdmin, listarCiudadanosAdmin } from '../../../api/participacion.js';
import { useSesionVencida } from '../conductores/utilidades.js';
import { Avisos, Paginas } from './piezas.jsx';
import { fechaHora, useAvisoTemporal, useBusqueda, useLista } from './comun.js';

export default function TabCiudadanos() {
  const sesionVencida = useSesionVencida();
  const [filtros, setFiltros] = useState({ q: '', activo: '', pagina: 1 });
  const [q, setQ] = useBusqueda((texto) => setFiltros((f) => (f.q === texto ? f : { ...f, q: texto, pagina: 1 })));
  const [exito, setExito] = useAvisoTemporal();
  const [recarga, setRecarga] = useState(0);
  const { datos, error, setError } = useLista(() => listarCiudadanosAdmin(filtros), [filtros, recarga], sesionVencida);

  async function alternar(c) {
    const pregunta = c.activo
      ? `¿Desactivar la cuenta de ${c.nombre}? No se borra: no podrá entrar ni publicar hasta que la actives de nuevo.`
      : `¿Activar de nuevo la cuenta de ${c.nombre}?`;
    if (!window.confirm(pregunta)) return;
    try {
      const r = await cambiarActivoCiudadanoAdmin(c.id, !c.activo);
      setExito(r.mensaje);
      setRecarga((n) => n + 1);
    } catch (err) {
      if (!sesionVencida(err)) setError(err.message);
    }
  }

  return (
    <section aria-label="Ciudadanos">
      <Avisos error={error} exito={exito} />
      <div className="par-filtros">
        <label className="cond-buscar par-buscar">
          <span className="cond-oculto">Buscar ciudadano</span>
          <input
            type="search"
            placeholder="Buscar por nombre o correo..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <select
          aria-label="Filtrar por estado de la cuenta"
          value={filtros.activo}
          onChange={(e) => setFiltros((f) => ({ ...f, activo: e.target.value, pagina: 1 }))}
        >
          <option value="">Activas e inactivas</option>
          <option value="true">Activas</option>
          <option value="false">Inactivas</option>
        </select>
      </div>

      <div className="par-tabla-marco">
        <table className="par-tabla">
          <thead>
            <tr>
              <th scope="col">Ciudadano</th>
              <th scope="col">Barrio</th>
              <th scope="col">Denuncias</th>
              <th scope="col">Publicaciones</th>
              <th scope="col">Registro</th>
              <th scope="col">Cuenta</th>
            </tr>
          </thead>
          <tbody>
            {!datos && !error && (
              <tr>
                <td colSpan={6} className="cond-vacio">
                  Cargando ciudadanos…
                </td>
              </tr>
            )}
            {datos && !datos.elementos.length && (
              <tr>
                <td colSpan={6} className="cond-vacio">
                  No hay cuentas de ciudadano con esa búsqueda.
                </td>
              </tr>
            )}
            {datos?.elementos.map((c) => (
              <tr key={c.id} className={c.activo ? '' : 'is-oculta'}>
                <td>
                  <b>{c.nombre}</b>
                  <small>{c.correo}</small>
                </td>
                <td>{c.barrio || '—'}</td>
                <td>{c.totalDenuncias}</td>
                <td>{c.totalPublicaciones}</td>
                <td>{fechaHora(c.creadoEn)}</td>
                <td>
                  <button
                    type="button"
                    className={`cond-btn cond-btn--sm ${c.activo ? 'cond-btn--peligro' : 'cond-btn--borde'}`}
                    onClick={() => alternar(c)}
                  >
                    {c.activo ? 'Desactivar' : 'Activar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginas datos={datos} onCambiar={(p) => setFiltros((f) => ({ ...f, pagina: p }))} />
    </section>
  );
}
