import { Router } from 'express';
import { validar } from '../../middlewares/validar.js';
import { registrar } from './posiciones.controller.js';
import { registrarPosicionSchema } from './posiciones.schema.js';

const router = Router();

// Endpoint pensado para GPS real y simulación (RF-28): no requiere sesión de panel.
router.post('/', validar(registrarPosicionSchema), registrar);

export default router;
