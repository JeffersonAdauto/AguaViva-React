// ============================================================
// src/utils/api.js — Comunicación del frontend con el backend
// Todas las peticiones pasan por aquí:
//   1. La URL base sale de la variable de entorno VITE_API_URL
//      (en Vercel apunta al backend publicado en Render).
//   2. Se envía JSON y, si hay sesión, el token en el header
//      Authorization: Bearer <token>.
//   3. Si el backend responde con error, se lanza un Error con
//      el mensaje que mandó el servidor.
// ============================================================
import { leerSesion, borrarSesion } from './sesion.js';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/$/, '');

async function request(method, path, body) {
  const token = leerSesion()?.token;
  const opciones = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
  };
  if (body !== undefined) opciones.body = JSON.stringify(body);

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, opciones);
  } catch {
    throw new Error(`No se pudo conectar con el servidor (${API_URL}). ¿Está el backend activo?`);
  }

  let data = null;
  try { data = await res.json(); } catch { /* respuesta sin JSON */ }

  if (res.status === 401 && token) {           // token vencido o inválido
    borrarSesion();
    window.location.assign('/login');
  }
  if (!res.ok) {
    const error = new Error(data?.error || `Error HTTP ${res.status}`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
}

const q = encodeURIComponent;

export const api = {
  // Estado del backend y de Neon
  health: () => request('GET', '/api/health'),

  // Autenticación
  registro: (datos) => request('POST', '/api/auth/registro', datos),
  login: (datos) => request('POST', '/api/auth/login', datos),

  // Reportes del cliente
  misReportes: () => request('GET', '/api/reportes/mios'),
  pendientesDePago: () => request('GET', '/api/reportes/pendientes'),
  obtenerReporte: (id) => request('GET', `/api/reportes/${q(id)}`),
  crearReporte: (datos) => request('POST', '/api/reportes', datos),
  actualizarReporte: (id, datos) => request('PUT', `/api/reportes/${q(id)}`, datos),

  // Pagos en línea y comprobante
  pagarConTarjeta: (datos) => request('POST', '/api/pagos/tarjeta', datos),
  pagarConBilletera: (datos) => request('POST', '/api/pagos/billetera', datos),
  comprobante: (op) => request('GET', `/api/pagos/comprobante/${q(op)}`),

  // Panel (administrador / empleado)
  panelListar: () => request('GET', '/api/panel/reportes'),
  panelCrear: (datos) => request('POST', '/api/panel/reportes', datos),
  panelActualizar: (id, datos) => request('PUT', `/api/panel/reportes/${q(id)}`, datos),
  panelEliminar: (id) => request('DELETE', `/api/panel/reportes/${q(id)}`),

  // Caja (cajero / administrador)
  cajaPendientes: (texto = '') => request('GET', `/api/caja/pendientes?q=${q(texto)}`),
  cajaCobrar: (datos) => request('POST', '/api/caja/cobros', datos),
  cajaEnLinea: (fecha, soloPorVerificar) =>
    request('GET', `/api/caja/en-linea?fecha=${q(fecha)}&soloPorVerificar=${soloPorVerificar}`),
  cajaVerificar: (id) => request('PUT', `/api/caja/pagos/${q(id)}/verificar`),
  cajaResumen: (fecha) => request('GET', `/api/caja/resumen?fecha=${q(fecha)}`)
};
