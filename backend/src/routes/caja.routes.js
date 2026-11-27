// src/routes/caja.routes.js — cajero y administrador
import { Router } from 'express';
import { ruta } from '../middleware/errores.js';
import { autenticar, permitir } from '../middleware/auth.js';
import {
  buscarPendientes, cobrarPresencial, listarPagosEnLinea, verificarPago, resumenDelDia
} from '../controllers/caja.controller.js';

const router = Router();
router.use(autenticar, permitir('cajero', 'administrador'));
router.get('/pendientes', ruta(buscarPendientes));
router.post('/cobros', ruta(cobrarPresencial));
router.get('/en-linea', ruta(listarPagosEnLinea));
router.put('/pagos/:id/verificar', ruta(verificarPago));
router.get('/resumen', ruta(resumenDelDia));
export default router;
