// ============================================================
// src/controllers/auth.controller.js — Registro, login y estado de la BD
// ============================================================
import { sql } from '../config/db.js';
import { firmarToken } from '../utils/token.js';

// POST /api/auth/registro
export async function registrar(req, res) {
  const nombre = String(req.body.nombre ?? '').trim();
  const correo = String(req.body.correo ?? '').trim().toLowerCase();
  const contrasena = String(req.body.contrasena ?? '');
  if (nombre.length < 3) return res.status(400).json({ error: 'Escribe tu nombre completo.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return res.status(400).json({ error: 'Escribe un correo válido.' });
  if (contrasena.length < 4) return res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres.' });

  try {
    await sql`INSERT INTO usuarios (nombre, correo, contrasena) VALUES (${nombre}, ${correo}, ${contrasena})`;
    res.status(201).json({ mensaje: 'Cuenta creada. Ahora inicia sesión.' });
  } catch (err) {
    if (err.code === '23505' || /duplicate|unique/i.test(err.message)) {
      return res.status(409).json({ error: 'Ese correo ya está registrado.' });
    }
    throw err;
  }
}

// POST /api/auth/login  → devuelve el usuario y su token
export async function iniciarSesion(req, res) {
  const correo = String(req.body.correo ?? '').trim().toLowerCase();
  const contrasena = String(req.body.contrasena ?? '');
  const filas = await sql`
    SELECT id, nombre, rol, turno FROM usuarios
    WHERE LOWER(correo) = ${correo} AND contrasena = ${contrasena};
  `;
  if (filas.length === 0) return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
  const usuario = filas[0];
  res.json({ usuario, token: firmarToken(usuario) });
}

// GET /api/health → indicador "Base de datos Neon: conectada" del login
export async function estado(req, res) {
  try {
    await sql`SELECT 1`;
    res.json({ ok: true, bd: 'conectada' });
  } catch (err) {
    console.error(err);
    res.status(503).json({ ok: false, error: 'El backend no pudo conectarse a Neon. Revisa DATABASE_URL.' });
  }
}
