import { Router } from 'express';
import { login, logout } from '../controllers/authController.js';
import {
  registro,
  consultarPerfil,
  actualizarPerfil,
  cambiarContrasena,
} from '../controllers/cuentaController.js';
import {
  verificarCorreo,
  reenviarVerificacion,
  olvideContrasena,
  restablecerContrasena,
} from '../controllers/correoController.js';
import { autenticar } from '../middlewares/autenticar.js';
import { validar } from '../middlewares/validar.js';
import { limiteLogin, limiteRegistro, limiteCorreos } from '../middlewares/limiteIntentos.js';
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

// Rutas públicas de autenticación (con límite de 10 intentos cada 15 min por IP)
router.post('/login', limiteLogin, validar(loginSchema), login);
router.post('/registro', limiteRegistro, validar(registroSchema), registro);
router.post('/logout', logout);

// Correo: confirmar la cuenta y recuperar la contraseña (los enlaces llegan por correo)
router.post('/verificar-correo', limiteLogin, validar(verificarCorreoSchema), verificarCorreo);
router.post('/olvide-contrasena', limiteCorreos, validar(olvideContrasenaSchema), olvideContrasena);
router.post('/restablecer-contrasena', limiteLogin, validar(restablecerContrasenaSchema), restablecerContrasena);
router.post('/reenviar-verificacion', limiteCorreos, autenticar, reenviarVerificacion);

// Rutas autenticadas: la cuenta con sesión (admin o ciudadano)
router.get('/perfil', autenticar, consultarPerfil);
router.put('/perfil', autenticar, validar(actualizarPerfilSchema), actualizarPerfil);
router.put('/contrasena', autenticar, validar(cambiarContrasenaSchema), cambiarContrasena);

export default router;
