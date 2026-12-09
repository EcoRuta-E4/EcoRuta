import { Router } from 'express';
import { validar, validarConsulta } from '../../middlewares/validar.js';
import { autenticarDispositivo } from '../../middlewares/autenticarDispositivo.js';
import { listarUltimas, registrar } from './posiciones.controller.js';
import { listarUltimasQuerySchema, registrarPosicionSchema } from './posiciones.schema.js';

const router = Router();

// Lectura de última posición de camiones para el mapa cada 5 s (RF-29, RNF-09, sin datos de personas RNF-19).
router.get('/ultimas', validarConsulta(listarUltimasQuerySchema), listarUltimas);

// Endpoint pensado para GPS real y simulación (RF-28): no usa la sesión del panel,
// pero exige la clave del dispositivo (X-Dispositivo-Token) para que nadie más mueva los camiones.
router.post('/', autenticarDispositivo, validar(registrarPosicionSchema), registrar);

export default router;
