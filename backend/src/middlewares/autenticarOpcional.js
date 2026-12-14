import jwt from 'jsonwebtoken';

/**
 * Si llega un token válido, deja el usuario en req.usuario; si no llega (o no es válido),
 * deja pasar sin usuario. Sirve en endpoints públicos que cambian un poco con sesión,
 * por ejemplo para saber si el ciudadano ya apoyó una denuncia (yoApoyo).
 */
export const autenticarOpcional = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const secret = process.env.JWT_SECRET;

  if (authHeader?.startsWith('Bearer ') && secret) {
    try {
      req.usuario = jwt.verify(authHeader.split(' ')[1], secret);
    } catch {
      // Token vencido o alterado: se trata como visitante sin sesión.
      req.usuario = undefined;
    }
  }

  return next();
};
