import { query } from '../config/db.js';

/**
 * Permite el paso solo a cuentas de ciudadano activas (panel ciudadano: crear denuncias,
 * apoyarlas, publicar y comentar). Va siempre después de `autenticar`.
 * Se consulta la base porque un token sigue siendo válido hasta 8 h aunque el administrador
 * desactive la cuenta: así la desactivación tiene efecto inmediato.
 * Con `exigirCorreo`, además, la cuenta debe haber confirmado su correo (para publicar contenido).
 */
const crearFiltro = ({ exigirCorreo }) =>
  async function filtroCiudadano(req, res, next) {
    if (!req.usuario) {
      return res.status(401).json({
        error: 'No autenticado',
        mensaje: 'Debes iniciar sesión con tu cuenta de ciudadano para hacer esto.',
      });
    }

    if (req.usuario.rol !== 'ciudadano') {
      return res.status(403).json({
        error: 'Acceso denegado',
        mensaje: 'Esta acción es solo para cuentas de ciudadano.',
      });
    }

    try {
      const { rows } = await query('SELECT activo, correo_verificado_en FROM usuarios WHERE id = $1', [
        req.usuario.id,
      ]);
      if (!rows[0] || !rows[0].activo) {
        return res.status(403).json({
          error: 'Cuenta inactiva',
          mensaje: 'Tu cuenta está desactivada. Contacta al administrador.',
        });
      }
      if (exigirCorreo && !rows[0].correo_verificado_en) {
        return res.status(403).json({
          error: 'Correo sin confirmar',
          mensaje:
            'Confirma tu correo para publicar: abre el enlace que te enviamos al crear la cuenta o pide uno nuevo en Mi cuenta.',
        });
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };

/** Ciudadano activo (apoyar denuncias, confirmar asistencia a jornadas, borrar lo propio). */
export const soloCiudadano = crearFiltro({ exigirCorreo: false });

/** Ciudadano activo con el correo confirmado (crear denuncias, publicaciones y comentarios). */
export const soloCiudadanoVerificado = crearFiltro({ exigirCorreo: true });
