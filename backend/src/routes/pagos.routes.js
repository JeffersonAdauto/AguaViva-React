// src/routes/pagos.routes.js
import { Router } from 'express';
import { ruta } from '../middleware/errores.js';
import { autenticar, permitir } from '../middleware/auth.js';
import { pagarConTarjeta, pagarConBilletera, obtenerComprobante } from '../controllers/pagos.controller.js';

const router = Router();
router.use(autenticar);
router.post('/tarjeta', permitir('cliente'), ruta(pagarConTarjeta));
router.post('/billetera', permitir('cliente'), ruta(pagarConBilletera));
router.get('/comprobante/:op', ruta(obtenerComprobante)); // cualquier usuario con sesión
export default router;
