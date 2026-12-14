/** Solo se permite volver a rutas internas de la aplicación (evita redirecciones a otros sitios). */
export function rutaSegura(volver, porDefecto = '/') {
  if (!volver || !volver.startsWith('/') || volver.startsWith('//') || volver.startsWith('/\\')) return porDefecto;
  if (volver.startsWith('/ingresar') || volver.startsWith('/registro')) return porDefecto;
  return volver;
}
