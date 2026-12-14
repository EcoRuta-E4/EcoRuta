/** Columna izquierda de Ingresar y Registro (foto con degradado y mensaje). */
export default function PanelAcceso() {
  return (
    <div className="cz-acceso-foto">
      <div>
        <h2>Tu barrio limpio también es tu ruta</h2>
        <p>Con tu cuenta de ciudadano puedes reportar problemas, apoyar las denuncias de tus vecinos y participar en la comunidad.</p>
        <ul>
          <li><span aria-hidden="true">📣</span> Reporta basura acumulada o puntos críticos</li>
          <li><span aria-hidden="true">👍</span> Apoya los reportes de tu barrio</li>
          <li><span aria-hidden="true">🤝</span> Únete a las jornadas de limpieza</li>
        </ul>
      </div>
    </div>
  );
}
