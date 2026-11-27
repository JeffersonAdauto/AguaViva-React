// ============================================================
// src/middleware/auth.js — Protección de rutas
// autenticar: exige un token válido y deja el usuario en req.usuario
// permitir:   además exige uno de los roles indicados
// ============================================================
import { verificarToken } from '../utils/token.js';

export function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  const datos = tipo === 'Bearer' ? verificarToken(token) : null;
  if (!datos) return res.status(401).json({ error: 'Tu sesión venció. Inicia sesión de nuevo.' });
  req.usuario = { id: datos.id, nombre: datos.nombre, rol: datos.rol, turno: datos.turno };
  next();
}

export function permitir(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.usuario?.rol)) {
      return res.status(403).json({ error: 'Tu perfil no tiene acceso a esta opción.' });
    }
    next();
  };
}
