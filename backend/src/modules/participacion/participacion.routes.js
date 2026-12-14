import { Router } from 'express';
import { validar, validarConsulta, validarParametros } from '../../middlewares/validar.js';
import {
  denuncias,
  historial,
  actualizar,
  publicaciones,
  comentarios,
  moderarPublicacion,
  moderarComentario,
  jornadas,
  nuevaJornada,
  editarJornada,
  borrarJornada,
  ciudadanos,
  cambiarActivo,
} from './participacion.controller.js';
import {
  idParamSchema,
  listarDenunciasAdminSchema,
  actualizarDenunciaSchema,
  listarForoAdminSchema,
  ocultarSchema,
  jornadaSchema,
  listarCiudadanosSchema,
  activoSchema,
} from './participacion.schema.js';

// Moderación del panel ciudadano. Se monta en adminRoutes, que ya exige autenticar + soloAdmin.
const router = Router();
const conId = validarParametros(idParamSchema);

router.get('/denuncias', validarConsulta(listarDenunciasAdminSchema), denuncias);
router.get('/denuncias/:id/historial', conId, historial);
router.patch('/denuncias/:id', conId, validar(actualizarDenunciaSchema), actualizar);

router.get('/publicaciones', validarConsulta(listarForoAdminSchema), publicaciones);
router.patch('/publicaciones/:id', conId, validar(ocultarSchema), moderarPublicacion);
router.get('/comentarios', validarConsulta(listarForoAdminSchema), comentarios);
router.patch('/comentarios/:id', conId, validar(ocultarSchema), moderarComentario);

router.get('/jornadas', jornadas);
router.post('/jornadas', validar(jornadaSchema), nuevaJornada);
router.put('/jornadas/:id', conId, validar(jornadaSchema), editarJornada);
router.delete('/jornadas/:id', conId, borrarJornada);

router.get('/ciudadanos', validarConsulta(listarCiudadanosSchema), ciudadanos);
router.patch('/ciudadanos/:id', conId, validar(activoSchema), cambiarActivo);

export default router;
