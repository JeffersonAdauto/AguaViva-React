// ============================================================
// src/middleware/errores.js — Manejo centralizado de errores
// ============================================================

// Envuelve un controlador async para que sus errores lleguen a manejarErrores
export const ruta = (controlador) => (req, res, next) =>
  Promise.resolve(controlador(req, res, next)).catch(next);

export function noEncontrado(req, res) {
  res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function manejarErrores(err, req, res, next) {
  console.error('[ERROR]', err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'El cuerpo de la petición no es JSON válido.' });
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Error interno del servidor.' });
}
