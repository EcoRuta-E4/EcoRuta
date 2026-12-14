import { Router } from 'express';
import { login, logout } from '../controllers/authController.js';
import {
  registro,
  consultarPerfil,
  actualizarPerfil,
  cambiarContrasena,
  consultarFoto,
  subirFoto,
  quitarFoto,
} from '../controllers/cuentaController.js';
import { subirFotoSchema } from '../modules/fotos/fotos.js';
import {
  verificarCorreo,
  reenviarVerificacion,
  olvideContrasena,
  restablecerContrasena,
} from '../controllers/correoController.js';
import { autenticar } from '../middlewares/autenticar.js';
import { validar } from '../middlewares/validar.js';
import {
  limiteLogin,
  limiteRegistro,
  limiteCorreos,
  limiteVerificarCorreo,
  limiteRestablecer,
} from '../middlewares/limiteIntentos.js';
import {
  loginSchema,
  registroSchema,
  actualizarPerfilSchema,
  cambiarContrasenaSchema,
  verificarCorreoSchema,
  olvideContrasenaSchema,
  restablecerContrasenaSchema,
} from '../schemas/authSchemas.js';

const router = Router();

// Rutas públicas de autenticación (límite de 10 intentos fallidos cada 15 min por IP en el login)
router.post('/login', limiteLogin, validar(loginSchema), login);
router.post('/registro', limiteRegistro, validar(registroSchema), registro);
router.post('/logout', logout);

// Correo: confirmar la cuenta y recuperar la contraseña (los enlaces llegan por correo)
router.post('/verificar-correo', limiteVerificarCorreo, validar(verificarCorreoSchema), verificarCorreo);
router.post('/olvide-contrasena', limiteCorreos, validar(olvideContrasenaSchema), olvideContrasena);
router.post('/restablecer-contrasena', limiteRestablecer, validar(restablecerContrasenaSchema), restablecerContrasena);
router.post('/reenviar-verificacion', limiteCorreos, autenticar, reenviarVerificacion);

// Rutas autenticadas: la cuenta con sesión (admin o ciudadano)
router.get('/perfil', autenticar, consultarPerfil);
router.put('/perfil', autenticar, validar(actualizarPerfilSchema), actualizarPerfil);
router.put('/contrasena', autenticar, validar(cambiarContrasenaSchema), cambiarContrasena);
router.get('/perfil/foto', autenticar, consultarFoto);
router.put('/perfil/foto', autenticar, validar(subirFotoSchema), subirFoto);
router.delete('/perfil/foto', autenticar, quitarFoto);

export default router;
