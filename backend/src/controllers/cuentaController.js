import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { enviarVerificacion } from './correoController.js';
import { borrarFoto, enviarFoto, fotoRevisada, guardarFoto, leerFoto, responderSinFoto } from '../modules/fotos/fotos.js';

// Costo de bcrypt para contraseñas nuevas (RNF-01)
const COSTO_BCRYPT = 12;

const SELECT_PERFIL = `
  SELECT u.id, u.nombre, u.correo, u.rol, u.activo, u.creado_en, u.barrio_id, u.correo_verificado_en,
         b.nombre AS barrio_nombre, uf.actualizado_en AS foto_actualizada_en
    FROM usuarios u
    LEFT JOIN barrios b ON b.id = u.barrio_id
    LEFT JOIN usuario_fotos uf ON uf.usuario_id = u.id
   WHERE u.id = $1`;

const formatearPerfil = (fila) => ({
  id: fila.id,
  nombre: fila.nombre,
  correo: fila.correo,
  rol: fila.rol,
  barrioId: fila.barrio_id,
  barrioNombre: fila.barrio_nombre ?? null,
  correoVerificado: Boolean(fila.correo_verificado_en),
  creadoEn: fila.creado_en,
  // Fecha de la foto de perfil (null si no tiene): la pantalla la usa para saber si pedirla y refrescarla.
  fotoActualizadaEn: fila.foto_actualizada_en ?? null,
});

/** Firma el JWT igual que el login: { id, nombre, correo, rol }. */
const firmarToken = (usuario) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    const error = new Error('JWT_SECRET no está configurado.');
    error.status = 500;
    throw error;
  }
  const payload = { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol };
  return {
    payload,
    token: jwt.sign(payload, secret, { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }),
  };
};

const errorBarrio = (res) =>
  res.status(400).json({
    error: 'Barrio inexistente',
    mensaje: 'El barrio seleccionado no existe. Elige uno de la lista.',
    detalles: [{ campo: 'barrioId', mensaje: 'El barrio seleccionado no existe.' }],
  });

/**
 * POST /api/auth/registro — Crea una cuenta de ciudadano e inicia sesión.
 * El rol SIEMPRE es 'ciudadano': el esquema descarta cualquier "rol" que llegue en el cuerpo.
 */
export const registro = async (req, res, next) => {
  try {
    const { nombre, correo, contrasena, barrioId = null } = req.body;
    const hash = await bcrypt.hash(contrasena, COSTO_BCRYPT);

    const { rows } = await query(
      `INSERT INTO usuarios (nombre, correo, contrasena_hash, rol, activo, barrio_id, acepto_datos_en)
       VALUES ($1, $2, $3, 'ciudadano', TRUE, $4, NOW())
       RETURNING id, nombre, correo, rol`,
      [nombre, correo, hash, barrioId]
    );

    const { token, payload } = firmarToken(rows[0]);
    // Correo de confirmación: si el proveedor falla, la cuenta igual queda creada y se puede pedir de nuevo
    const envio = await enviarVerificacion(rows[0]);
    return res.status(201).json({
      mensaje: envio.enviado
        ? `Cuenta creada. Te enviamos un correo a ${rows[0].correo} para confirmarla.`
        : 'Cuenta creada. No pudimos enviar el correo de confirmación; pídelo de nuevo desde Mi cuenta.',
      token,
      usuario: payload,
      datos: { correoVerificado: false, correoEnviado: envio.enviado },
    });
  } catch (error) {
    // 23505 = correo repetido (índice usuarios_correo_unico, sin importar mayúsculas)
    if (error.code === '23505') {
      return res.status(409).json({
        error: 'Correo ya registrado',
        mensaje: 'Ya existe una cuenta con ese correo. Ingresa con tu contraseña o usa otro correo.',
        detalles: [{ campo: 'correo', mensaje: 'Este correo ya está registrado.' }],
      });
    }
    if (error.code === '23503') return errorBarrio(res);
    return next(error);
  }
};

/** GET /api/auth/perfil — Datos de la cuenta con sesión (incluye el barrio). */
export const consultarPerfil = async (req, res, next) => {
  try {
    const { rows } = await query(SELECT_PERFIL, [req.usuario.id]);
    if (!rows[0]) {
      return res.status(404).json({ error: 'Cuenta no encontrada', mensaje: 'Tu cuenta ya no existe.' });
    }
    const perfil = formatearPerfil(rows[0]);
    // "usuario" se conserva por compatibilidad con el login y las pruebas existentes.
    return res.status(200).json({ datos: perfil, usuario: perfil });
  } catch (error) {
    return next(error);
  }
};

/** PUT /api/auth/perfil — Cambia nombre y barrio. Devuelve un token nuevo con el nombre actualizado. */
export const actualizarPerfil = async (req, res, next) => {
  try {
    const asignaciones = [];
    const parametros = [];
    if (req.body.nombre !== undefined) {
      parametros.push(req.body.nombre);
      asignaciones.push(`nombre = $${parametros.length}`);
    }
    if (req.body.barrioId !== undefined) {
      parametros.push(req.body.barrioId);
      asignaciones.push(`barrio_id = $${parametros.length}`);
    }
    parametros.push(req.usuario.id);

    const { rowCount } = await query(
      `UPDATE usuarios SET ${asignaciones.join(', ')} WHERE id = $${parametros.length}`,
      parametros
    );
    if (!rowCount) {
      return res.status(404).json({ error: 'Cuenta no encontrada', mensaje: 'Tu cuenta ya no existe.' });
    }

    const { rows } = await query(SELECT_PERFIL, [req.usuario.id]);
    const perfil = formatearPerfil(rows[0]);
    const { token, payload } = firmarToken(perfil);
    return res.status(200).json({ mensaje: 'Perfil actualizado.', datos: perfil, token, usuario: payload });
  } catch (error) {
    if (error.code === '23503') return errorBarrio(res);
    return next(error);
  }
};

/** PUT /api/auth/contrasena — Cambia la contraseña verificando la actual. */
export const cambiarContrasena = async (req, res, next) => {
  try {
    const { rows } = await query('SELECT contrasena_hash FROM usuarios WHERE id = $1', [req.usuario.id]);
    if (!rows[0]) {
      return res.status(404).json({ error: 'Cuenta no encontrada', mensaje: 'Tu cuenta ya no existe.' });
    }

    const valida = await bcrypt.compare(req.body.actual, rows[0].contrasena_hash);
    if (!valida) {
      return res.status(400).json({
        error: 'Contraseña incorrecta',
        mensaje: 'La contraseña actual no es correcta.',
        detalles: [{ campo: 'actual', mensaje: 'La contraseña actual no es correcta.' }],
      });
    }

    const hash = await bcrypt.hash(req.body.nueva, COSTO_BCRYPT);
    await query('UPDATE usuarios SET contrasena_hash = $1 WHERE id = $2', [hash, req.usuario.id]);
    return res.status(200).json({ mensaje: 'Contraseña actualizada correctamente.' });
  } catch (error) {
    return next(error);
  }
};

// ---------- Foto de perfil (/api/auth/perfil/foto): cada quien solo la suya (id del token) ----------

/** GET /api/auth/perfil/foto -> la imagen, o 404 si no tiene */
export const consultarFoto = async (req, res, next) => {
  try {
    const fila = await leerFoto('usuario', req.usuario.id);
    if (!fila) return responderSinFoto(res, 'Tu cuenta no tiene foto de perfil.');
    return enviarFoto(res, fila);
  } catch (error) {
    return next(error);
  }
};

/** PUT /api/auth/perfil/foto { foto: { tipo, datos } } -> crea o reemplaza la foto */
export const subirFoto = async (req, res, next) => {
  try {
    const foto = fotoRevisada(req, res);
    if (!foto) return undefined;
    const actualizadoEn = await guardarFoto('usuario', req.usuario.id, foto);
    return res.status(200).json({ mensaje: 'Foto de perfil actualizada.', datos: { fotoActualizadaEn: actualizadoEn } });
  } catch (error) {
    // 23503: la cuenta del token ya no existe
    if (error.code === '23503') {
      return res.status(404).json({ error: 'Cuenta no encontrada', mensaje: 'Tu cuenta ya no existe.' });
    }
    return next(error);
  }
};

/** DELETE /api/auth/perfil/foto -> quita la foto (vuelve la imagen por defecto) */
export const quitarFoto = async (req, res, next) => {
  try {
    const habia = await borrarFoto('usuario', req.usuario.id);
    if (!habia) return responderSinFoto(res, 'Tu cuenta no tenía foto de perfil.');
    return res.status(200).json({ mensaje: 'Foto de perfil eliminada.', datos: { fotoActualizadaEn: null } });
  } catch (error) {
    return next(error);
  }
};
