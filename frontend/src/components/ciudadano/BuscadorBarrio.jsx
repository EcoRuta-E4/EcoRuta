import { useEffect, useId, useRef, useState } from 'react';
import { buscarBarrios } from '../../api/publico.js';
import { barrioConComuna } from './utilidades.js';

/**
 * Campo de barrio con autocompletado (GET /api/publico/barrios?q=), accesible con teclado:
 * flechas para moverse, Enter para elegir y Escape para cerrar.
 *
 * Props: label, valor ({ id, nombre } | null), onElegir(barrio | null), placeholder,
 * ocultarLabel, invalido, describedBy, requerido.
 */
export default function BuscadorBarrio({
  label = 'Barrio',
  valor = null,
  onElegir,
  placeholder = 'Escribe el nombre de tu barrio',
  ocultarLabel = false,
  invalido = false,
  describedBy,
  requerido = false,
  inputClassName = 'cz-input',
}) {
  const id = useId();
  const listaId = `${id}-lista`;
  const [texto, setTexto] = useState(valor ? barrioConComuna(valor) : '');
  const [opciones, setOpciones] = useState([]);
  const [abierta, setAbierta] = useState(false);
  const [activa, setActiva] = useState(-1);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(false);
  const escribio = useRef(false);

  // Si el valor cambia desde afuera (por ejemplo, al cargar el perfil), se muestra
  useEffect(() => {
    if (!escribio.current) setTexto(valor ? barrioConComuna(valor) : '');
  }, [valor]);

  // Búsqueda con espera de 250 ms para no llamar al servidor en cada tecla
  useEffect(() => {
    if (!escribio.current) return undefined;
    const q = texto.trim();
    if (q.length < 2) {
      setOpciones([]);
      return undefined;
    }
    let vigente = true;
    setCargando(true);
    const t = setTimeout(async () => {
      try {
        const res = await buscarBarrios({ q, porPagina: 8 });
        if (vigente) {
          setOpciones(res.datos.elementos);
          setError(false);
          setActiva(res.datos.elementos.length ? 0 : -1);
        }
      } catch {
        if (vigente) setError(true);
      } finally {
        if (vigente) setCargando(false);
      }
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [texto]);

  function elegir(barrio) {
    escribio.current = false;
    setTexto(barrioConComuna(barrio));
    setAbierta(false);
    setOpciones([]);
    onElegir?.(barrio);
  }

  function alEscribir(e) {
    escribio.current = true;
    setTexto(e.target.value);
    setAbierta(true);
    if (valor) onElegir?.(null);
  }

  function alTeclear(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAbierta(true);
      setActiva((i) => Math.min(i + 1, opciones.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiva((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && abierta && opciones[activa]) {
      e.preventDefault();
      elegir(opciones[activa]);
    } else if (e.key === 'Escape') {
      setAbierta(false);
    }
  }

  const mostrarLista = abierta && texto.trim().length >= 2;

  return (
    <div className="cz-combo">
      <label htmlFor={id} className={ocultarLabel ? 'cz-sr-only' : 'cz-label'}>
        {label}
      </label>
      <input
        id={id}
        className={inputClassName}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={mostrarLista}
        aria-controls={listaId}
        aria-activedescendant={mostrarLista && activa >= 0 ? `${listaId}-${activa}` : undefined}
        aria-invalid={invalido || undefined}
        aria-describedby={describedBy}
        aria-required={requerido || undefined}
        placeholder={placeholder}
        value={texto}
        onChange={alEscribir}
        onKeyDown={alTeclear}
        onFocus={() => texto.trim().length >= 2 && escribio.current && setAbierta(true)}
        onBlur={() => setTimeout(() => setAbierta(false), 150)}
      />
      {mostrarLista && (
        <ul id={listaId} role="listbox" className="cz-combo__lista" aria-label="Barrios encontrados">
          {opciones.map((b, i) => (
            <li
              key={b.id}
              id={`${listaId}-${i}`}
              role="option"
              aria-selected={i === activa}
              onMouseDown={(e) => {
                e.preventDefault();
                elegir(b);
              }}
            >
              <span>{b.nombre}</span>
              <small>{b.comuna?.nombre || ''}</small>
            </li>
          ))}
          {!cargando && !error && opciones.length === 0 && (
            <li className="cz-combo__vacio" role="option" aria-selected="false" aria-disabled="true">
              No encontramos ese barrio. Revisa cómo está escrito.
            </li>
          )}
          {error && (
            <li className="cz-combo__vacio" role="option" aria-selected="false" aria-disabled="true">
              No pudimos buscar en este momento.
            </li>
          )}
          {cargando && opciones.length === 0 && (
            <li className="cz-combo__vacio" role="option" aria-selected="false" aria-disabled="true">
              Buscando…
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
