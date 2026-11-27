// src/routes/reportes.routes.js — solo para clientes
import { Router } from 'express';
import { ruta } from '../middleware/errores.js';
import { autenticar, permitir } from '../middleware/auth.js';
import { listarPropios, listarPendientes, obtenerPropio, crear, actualizar } from '../controllers/reportes.controller.js';

const router = Router();
router.use(autenticar, permitir('cliente'));
router.get('/mios', ruta(listarPropios));
router.get('/pendientes', ruta(listarPendientes));
router.get('/:id', ruta(obtenerPropio));
router.post('/', ruta(crear));
router.put('/:id', ruta(actualizar));
export default router;
