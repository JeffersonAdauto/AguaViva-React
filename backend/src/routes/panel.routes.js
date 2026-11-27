// src/routes/panel.routes.js — administrador y empleado
import { Router } from 'express';
import { ruta } from '../middleware/errores.js';
import { autenticar, permitir } from '../middleware/auth.js';
import { listarTodos, crear, actualizar, eliminar } from '../controllers/panel.controller.js';

const router = Router();
router.use(autenticar, permitir('administrador', 'empleado'));
router.get('/reportes', ruta(listarTodos));
router.post('/reportes', ruta(crear));
router.put('/reportes/:id', ruta(actualizar));
router.delete('/reportes/:id', ruta(eliminar));
export default router;
