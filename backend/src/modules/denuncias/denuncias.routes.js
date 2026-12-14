import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { autenticarOpcional } from '../../middlewares/autenticarOpcional.js';
import { soloCiudadano, soloCiudadanoVerificado } from '../../middlewares/soloCiudadano.js';
import { validar, validarConsulta, validarParametros } from '../../middlewares/validar.js';
import { listar, detalle, foto, mias, crear, apoyar, quitarApoyo } from './denuncias.controller.js';
import { crearDenunciaSchema, idParamSchema, listarDenunciasSchema } from './denuncias.schema.js';

const router = Router();

// Leer es público (con sesión se sabe si el ciudadano ya apoyó: yoApoyo)
router.get('/', autenticarOpcional, validarConsulta(listarDenunciasSchema), listar);
// /mias va antes de /:id para que "mias" no se tome como un id
router.get('/mias', autenticar, soloCiudadano, mias);
router.get('/:id', autenticarOpcional, validarParametros(idParamSchema), detalle);
router.get('/:id/foto', validarParametros(idParamSchema), foto);

// Publicar y apoyar: solo con cuenta de ciudadano
router.post('/', autenticar, soloCiudadanoVerificado, validar(crearDenunciaSchema), crear);
router.post('/:id/apoyo', autenticar, soloCiudadano, validarParametros(idParamSchema), apoyar);
router.delete('/:id/apoyo', autenticar, soloCiudadano, validarParametros(idParamSchema), quitarApoyo);

export default router;
