/** Aviso en línea: tipo = error | ok | info | warn. Los errores se anuncian a lectores de pantalla. */
export default function Aviso({ tipo = 'info', titulo, children }) {
  return (
    <div className={`cz-alert cz-alert--${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
      <div>
        {titulo && <strong>{titulo}</strong>}
        {children}
      </div>
    </div>
  );
}
