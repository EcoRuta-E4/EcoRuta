import { useRef, useState } from 'react';
import { prepararFoto } from '../ciudadano/foto.js';
import { mensajeDeError } from '../ciudadano/utilidades.js';
import './controles-foto.css';

/**
 * Botones "Subir foto" / "Cambiar foto" y "Quitar foto" (foto de perfil y foto de conductores).
 * La foto se recorta cuadrada y se reduce en el navegador (480 px, JPG) antes de enviarla:
 * así pesa poco en la base de datos (el backend acepta máximo 500 KB).
 *   onSubir(foto)  -> promesa con la respuesta del backend ({ mensaje })
 *   onQuitar()     -> promesa con la respuesta del backend ({ mensaje })
 *   onError(err)   -> opcional: devuelve true si ya se manejó (por ejemplo, sesión vencida)
 */
export default function ControlesFoto({ tieneFoto, onSubir, onQuitar, onError, centrado = false }) {
  const entrada = useRef(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  async function ejecutar(accion, porDefecto) {
    setOcupado(true);
    setError('');
    setExito('');
    try {
      const r = await accion();
      setExito(r?.mensaje || porDefecto);
    } catch (err) {
      if (!onError?.(err)) setError(mensajeDeError(err, 'No se pudo guardar la foto.'));
    } finally {
      setOcupado(false);
    }
  }

  function elegir(e) {
    const archivo = e.target.files?.[0];
    e.target.value = ''; // permite volver a elegir el mismo archivo
    if (!archivo) return;
    ejecutar(async () => onSubir(await prepararFoto(archivo, { cuadrada: true, ladoMaximo: 480 })), 'Foto actualizada.');
  }

  return (
    <div className={`fotoctl${centrado ? ' fotoctl--centrado' : ''}`}>
      <div className="fotoctl__botones">
        <button type="button" className="fotoctl__btn" onClick={() => entrada.current?.click()} disabled={ocupado}>
          {ocupado ? 'Guardando…' : tieneFoto ? 'Cambiar foto' : 'Subir foto'}
        </button>
        {tieneFoto && (
          <button
            type="button"
            className="fotoctl__btn fotoctl__btn--quitar"
            onClick={() => ejecutar(onQuitar, 'Foto eliminada.')}
            disabled={ocupado}
          >
            Quitar
          </button>
        )}
      </div>
      <input
        ref={entrada}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="fotoctl__archivo"
        onChange={elegir}
        tabIndex={-1}
        aria-hidden="true"
      />
      <small className="fotoctl__ayuda">JPG, PNG o WebP. Se recorta cuadrada.</small>
      {error && (
        <small className="fotoctl__error" role="alert">
          {error}
        </small>
      )}
      {exito && (
        <small className="fotoctl__ok" role="status">
          {exito}
        </small>
      )}
    </div>
  );
}
