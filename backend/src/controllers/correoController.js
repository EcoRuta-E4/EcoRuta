import bcrypt from 'bcrypt';
import { query } from '../config/db.js';
import { enviarCorreo, urlFrontend } from '../utils/correo.js';
import { correoRestablecer, correoVerificacion } from '../utils/plantillasCorreo.js';
import { consumirToken, crearToken } from '../utils/tokensCuenta.js';

const COSTO_BCRYPT = 12;

const enlaceInvalido = (res) =>
  res.status(400).json({
    error: 'Enlace inválido',
    mensaje: 'El enlace no es válido, ya se usó o venció. Pide uno nuevo.',
  });

/** Crea el enlace de confirmación y envía el correo. Lo usan el registro y "reenviar". */
export async function enviarVerificacion(usuario) {
  const token = await crearToken(usuario.id, 'verificacion');
  const enlace = `${urlFrontend()}/verificar-correo?token=${token}`;
  return enviarCorreo({ para: usuario.correo, ...correoVerificacion({ nombre: usuario.nombre, enlace }) });
}

/** POST /api/auth/verificar-correo { token } — confirma el correo de la cuenta (no necesita sesión). */
export const verificarCorreo = async (req, res, next) => {
  try {
    const usuarioId = await consumirToken(req.body.token, 'verificacion');
    if (!usuarioId) return enlaceInvalido(res);
    await query(
      'UPDATE usuarios SET correo_verificado_en = COALESCE(correo_verificado_en, NOW()) WHERE id = $1',
      [usuarioId]
    );
    return res.status(200).json({ mensaje: '¡Listo! Tu correo quedó confirmado. Ya puedes publicar en EcoRuta.' });
  } catch (error) {
    return next(error);
  }
};

/** POST /api/auth/reenviar-verificacion — con sesión: vuelve a enviar el correo de confirmación. */
export const reenviarVerificacion = async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT id, nombre, correo, correo_verificado_en FROM usuarios WHERE id = $1 AND activo = TRUE',
      [req.usuario.id]
    );
    const usuario = rows[0];
    if (!usuario) return res.status(404).json({ error: 'Cuenta no encontrada', mensaje: 'Tu cuenta ya no existe.' });
    if (usuario.correo_verificado_en) {
      return res.status(200).json({ mensaje: 'Tu correo ya está confirmado.', datos: { correoVerificado: true } });
    }
    const envio = await enviarVerificacion(usuario);
    if (!envio.enviado && envio.motivo === 'error_smtp') {
      return res.status(502).json({
        error: 'Correo no enviado',
        mensaje: 'No pudimos enviar el correo en este momento. Intenta de nuevo en unos minutos.',
      });
    }
    return res.status(200).json({
      mensaje: `Te enviamos un nuevo enlace a ${usuario.correo}. Revisa también la carpeta de spam.`,
      datos: { correoVerificado: false },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/auth/olvide-contrasena { correo } — envía el enlace para elegir una contraseña nueva.
 * Responde siempre lo mismo, exista o no la cuenta, para no revelar qué correos están registrados.
 */
export const olvideContrasena = async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT id, nombre, correo FROM usuarios WHERE LOWER(correo) = LOWER($1) AND activo = TRUE',
      [req.body.correo]
    );
    if (rows[0]) {
      const token = await crearToken(rows[0].id, 'restablecer');
      const enlace = `${urlFrontend()}/restablecer-contrasena?token=${token}`;
      // No se espera el envío: si se esperara, la respuesta tardaría más cuando la cuenta existe y por el
      // tiempo se sabría qué correos están registrados.
      enviarCorreo({ para: rows[0].correo, ...correoRestablecer({ nombre: rows[0].nombre, enlace }) }).catch((error) =>
        console.error('No se pudo enviar el correo para restablecer la contraseña:', error.message)
      );
    }
    return res.status(200).json({
      mensaje:
        'Si el correo está registrado, te enviamos un enlace para cambiar la contraseña. Revisa tu bandeja de entrada y la carpeta de spam.',
    });
  } catch (error) {
    return next(error);
  }
};

/** POST /api/auth/restablecer-contrasena { token, nueva } — cambia la contraseña con el enlace del correo. */
export const restablecerContrasena = async (req, res, next) => {
  try {
    const usuarioId = await consumirToken(req.body.token, 'restablecer');
    if (!usuarioId) return enlaceInvalido(res);
    const hash = await bcrypt.hash(req.body.nueva, COSTO_BCRYPT);
    // Quien recibió el enlace demostró que el correo es suyo: también queda confirmado
    await query(
      `UPDATE usuarios SET contrasena_hash = $1, correo_verificado_en = COALESCE(correo_verificado_en, NOW())
        WHERE id = $2`,
      [hash, usuarioId]
    );
    return res.status(200).json({ mensaje: 'Tu contraseña quedó actualizada. Ya puedes ingresar con la nueva.' });
  } catch (error) {
    return next(error);
  }
};
