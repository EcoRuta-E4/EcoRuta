import { Router } from 'express';
import { validar } from '../../middlewares/validar.js';
import { autenticarDispositivo } from '../../middlewares/autenticarDispositivo.js';
import { registrar } from './posiciones.controller.js';
import { registrarPosicionSchema } from './posiciones.schema.js';

const router = Router();

// La lectura de la última posición con placa es del administrador: GET /api/admin/posiciones/ultimas
// (ver routes/adminRoutes.js). Aquí solo queda la escritura del GPS o del simulador.

// Endpoint pensado para GPS real y simulación (RF-28): no usa la sesión del panel,
// pero exige la clave del dispositivo (X-Dispositivo-Token) para que nadie más mueva los camiones.
router.post('/', autenticarDispositivo, validar(registrarPosicionSchema), registrar);

export default router;
