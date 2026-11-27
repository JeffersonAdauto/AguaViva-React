// ============================================================
// src/server.js — Punto de entrada del backend de AguaViva Huancayo
// API REST con Express. El frontend en React (Vercel) la llama por
// HTTP usando la variable VITE_API_URL.
// ============================================================
import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import authRoutes from './routes/auth.routes.js';
import reportesRoutes from './routes/reportes.routes.js';
import pagosRoutes from './routes/pagos.routes.js';
import panelRoutes from './routes/panel.routes.js';
import cajaRoutes from './routes/caja.routes.js';
import { estado } from './controllers/auth.controller.js';
import { ruta, noEncontrado, manejarErrores } from './middleware/errores.js';

const app = express();

// --- CORS: qué páginas web pueden llamar a esta API ---
const limpiar = (url) => url.trim().replace(/\/$/, '');
const origenesPermitidos = ['http://localhost:5173', 'http://localhost:4173'];
(process.env.CORS_ORIGIN || '').split(',').map(limpiar).filter(Boolean)
  .forEach((url) => { if (!origenesPermitidos.includes(url)) origenesPermitidos.push(url); });

app.use(cors({
  origin(origen, callback) {
    // Sin origen = Postman, curl o el navegador abriendo la URL directamente
    if (!origen || origenesPermitidos.includes('*') || origenesPermitidos.includes(limpiar(origen))) {
      return callback(null, true);
    }
    console.warn('[CORS] Origen bloqueado:', origen);
    callback(null, false);
  },
  allowedHeaders: ['Content-Type', 'Authorization'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
}));
app.use(express.json());

// --- Rutas ---
app.get('/', (req, res) => res.json({ api: 'AguaViva Huancayo', estado: 'en línea', salud: '/api/health' }));
app.get('/api/health', ruta(estado));
app.use('/api/auth', authRoutes);
app.use('/api/reportes', reportesRoutes);
app.use('/api/pagos', pagosRoutes);
app.use('/api/panel', panelRoutes);
app.use('/api/caja', cajaRoutes);

// --- Errores ---
app.use(noEncontrado);
app.use(manejarErrores);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Backend AguaViva escuchando en http://localhost:${PORT}`);
  console.log('Orígenes permitidos (CORS):', origenesPermitidos.join(', '));
});
