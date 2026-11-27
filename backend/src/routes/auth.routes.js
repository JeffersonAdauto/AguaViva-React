// src/routes/auth.routes.js
import { Router } from 'express';
import { ruta } from '../middleware/errores.js';
import { registrar, iniciarSesion } from '../controllers/auth.controller.js';

const router = Router();
router.post('/registro', ruta(registrar));
router.post('/login', ruta(iniciarSesion));
export default router;
