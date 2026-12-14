import { useEffect, useState } from 'react';
import { apiImagen } from '../../api/client.js';

// Fotos ya descargadas en esta pestaña: clave "ruta|version" -> promesa con la URL local (o null).
// Cuando la foto cambia, cambia la versión (su fecha) y se descarga de nuevo.
const descargadas = new Map();

function descargar(ruta, clave) {
  if (!descargadas.has(clave)) {
    const promesa = apiImagen(ruta)
      .then((blob) => (blob ? URL.createObjectURL(blob) : null))
      .catch(() => {
        descargadas.delete(clave); // si falló la red, se reintenta la próxima vez
        return null;
      });
    descargadas.set(clave, promesa);
  }
  return descargadas.get(clave);
}

/**
 * URL local de una foto que pide sesión (perfil o conductor), o null mientras carga o si no hay foto.
 * version: algo que cambia cuando cambia la foto (su fecha). Con version null/false no se pide nada.
 */
export default function useFotoProtegida(ruta, version) {
  const clave = ruta && version !== null && version !== undefined && version !== false ? `${ruta}|${version}` : null;
  const [estado, setEstado] = useState({ clave: null, url: null });

  useEffect(() => {
    if (!clave) return undefined;
    let vivo = true;
    descargar(ruta, clave).then((url) => {
      if (vivo) setEstado({ clave, url });
    });
    return () => {
      vivo = false;
    };
  }, [ruta, clave]);

  return clave && estado.clave === clave ? estado.url : null;
}
