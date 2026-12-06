import { Link } from 'react-router-dom';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import './privacidad.css';

/** Política de tratamiento de datos personales (Ley 1581 de 2012) del panel ciudadano. */
export default function PrivacidadPage() {
  useTitulo('Tratamiento de datos personales');
  return (
    <section className="cz-section cz-section--alt">
      <div className="cz-wrap cz-legal">
        <p className="cz-eyebrow">Ley 1581 de 2012</p>
        <h1 className="cz-h1">Tratamiento de datos personales</h1>
        <p className="cz-lead">Qué datos guarda EcoRuta cuando creas una cuenta de ciudadano, para qué se usan y cuáles son tus derechos.</p>

        <article className="cz-card">
          <h2>¿Quién es el responsable?</h2>
          <p>
            EcoRuta es un proyecto académico de la Universidad del Pacífico para consultar el servicio de recolección de
            basura en Buenaventura. El equipo del proyecto es responsable del tratamiento de los datos que se registran en esta aplicación.
          </p>

          <h2>¿Qué datos guardamos?</h2>
          <ul>
            <li><b>Datos de la cuenta:</b> nombre completo, correo electrónico, barrio (opcional) y la fecha en que aceptaste esta política.</li>
            <li><b>Contraseña:</b> se guarda cifrada con bcrypt. Nadie, ni siquiera el administrador, puede verla.</li>
            <li><b>Lo que publicas:</b> denuncias (con su foto y ubicación si las agregas), apoyos, publicaciones, comentarios y asistencia a jornadas.</li>
          </ul>

          <h2>¿Para qué los usamos?</h2>
          <ul>
            <li>Identificarte al ingresar y permitirte publicar y participar.</li>
            <li>Mostrar tus reportes y publicaciones a la comunidad y al administrador del servicio, para que puedan atenderse.</li>
            <li>Evitar abusos, por ejemplo limitar la cantidad de denuncias por día.</li>
          </ul>

          <h2>¿Qué es público?</h2>
          <p>
            En las denuncias y en el foro solo se muestra tu nombre de pila y la inicial de tu apellido (por ejemplo,
            &laquo;Carlos M.&raquo;). <b>Nunca se publica tu correo.</b> El texto, la foto y la ubicación que agregues a una
            denuncia sí son públicos: no incluyas rostros, placas ni datos de otras personas.
          </p>

          <h2>Tus derechos</h2>
          <p>
            Puedes conocer, actualizar y rectificar tus datos desde <Link className="cz-link" to="/mi-cuenta">Mi cuenta</Link>, borrar
            tus publicaciones y comentarios, y pedir al administrador que elimine tu cuenta y la información asociada.
            También puedes revocar esta autorización en cualquier momento.
          </p>

          <h2>Importante</h2>
          <p>
            Los reportes de la comunidad no reemplazan una denuncia formal ante las autoridades. Si hay una emergencia,
            comunícate con la línea 123.
          </p>
        </article>
      </div>
    </section>
  );
}
