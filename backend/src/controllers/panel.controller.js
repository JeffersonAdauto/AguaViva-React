// ============================================================
// src/controllers/panel.controller.js — Panel de ADMINISTRADOR / EMPLEADO
// (antes: js/panel/panel.js)
// La base de datos vuelve a comprobar el rol y el turno (hora de Lima):
// el administrador siempre puede; el empleado solo dentro de su turno.
// ============================================================
import { sql } from '../config/db.js';
import { normalizarReporte, validarReporte } from '../utils/reporte.js';

const ESTADOS = ['registrado', 'atendido', 'rechazado'];
const FUERA_DE_TURNO = (accion) => ({ error: `No puedes ${accion} reportes fuera de tu turno.` });

// GET /api/panel/reportes  → todos los registros, no solo los propios
export async function listarTodos(req, res) {
  res.json(await sql`SELECT * FROM reportes_fuga ORDER BY fecha_registro DESC;`);
}

// POST /api/panel/reportes  → sin cliente: id_usuario queda NULL (atención presencial o telefónica)
export async function crear(req, res) {
  const d = normalizarReporte(req.body);
  const problema = validarReporte(d);
  if (problema) return res.status(400).json({ error: problema });

  const codigo = 'COD-' + Date.now().toString().slice(-8);
  const r = await sql`
    INSERT INTO reportes_fuga (codigo_seguimiento, nombre_vecino, direccion, descripcion, imagen_url, estado, monto_calculado)
    SELECT ${codigo}::text, ${d.nombre_vecino}::text, ${d.direccion}::text, ${d.descripcion}::text, ${d.imagen_url}::text, 'registrado', 20.00
    WHERE EXISTS (SELECT 1 FROM usuarios u WHERE u.id = ${req.usuario.id} AND (u.rol = 'administrador' OR (u.rol = 'empleado' AND u.turno =
    CASE WHEN EXTRACT(HOUR FROM now() AT TIME ZONE 'America/Lima') BETWEEN 6 AND 13 THEN 'manana'
         WHEN EXTRACT(HOUR FROM now() AT TIME ZONE 'America/Lima') BETWEEN 14 AND 21 THEN 'tarde' ELSE 'noche' END)))
    RETURNING id;
  `;
  if (r.length === 0) return res.status(403).json(FUERA_DE_TURNO('crear'));
  res.status(201).json({ mensaje: 'Reporte creado con código ' + codigo, codigo });
}

// PUT /api/panel/reportes/:id  → cualquier registro, incluido el estado
export async function actualizar(req, res) {
  const id = Number(req.params.id);
  const d = normalizarReporte(req.body);
  const problema = validarReporte(d) || (ESTADOS.includes(d.estado) ? null : 'Elige un estado válido.');
  if (problema) return res.status(400).json({ error: problema });

  const r = await sql`
    UPDATE reportes_fuga
    SET nombre_vecino = ${d.nombre_vecino}, direccion = ${d.direccion}, descripcion = ${d.descripcion},
        imagen_url = ${d.imagen_url}, estado = ${d.estado}
    WHERE id = ${id} AND EXISTS (SELECT 1 FROM usuarios u WHERE u.id = ${req.usuario.id} AND (u.rol = 'administrador' OR (u.rol = 'empleado' AND u.turno =
    CASE WHEN EXTRACT(HOUR FROM now() AT TIME ZONE 'America/Lima') BETWEEN 6 AND 13 THEN 'manana'
         WHEN EXTRACT(HOUR FROM now() AT TIME ZONE 'America/Lima') BETWEEN 14 AND 21 THEN 'tarde' ELSE 'noche' END)))
    RETURNING id;
  `;
  if (r.length === 0) return res.status(403).json(FUERA_DE_TURNO('modificar'));
  res.json({ mensaje: 'Reporte actualizado.' });
}

// DELETE /api/panel/reportes/:id
export async function eliminar(req, res) {
  const id = Number(req.params.id);
  try {
    const r = await sql`DELETE FROM reportes_fuga WHERE id = ${id} AND EXISTS (SELECT 1 FROM usuarios u WHERE u.id = ${req.usuario.id} AND (u.rol = 'administrador' OR (u.rol = 'empleado' AND u.turno =
      CASE WHEN EXTRACT(HOUR FROM now() AT TIME ZONE 'America/Lima') BETWEEN 6 AND 13 THEN 'manana'
           WHEN EXTRACT(HOUR FROM now() AT TIME ZONE 'America/Lima') BETWEEN 14 AND 21 THEN 'tarde' ELSE 'noche' END))) RETURNING id;`;
    if (r.length === 0) return res.status(403).json(FUERA_DE_TURNO('eliminar'));
    res.json({ mensaje: 'Reporte eliminado.' });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(409).json({ error: 'No se puede eliminar: tiene historial de pagos. Cambia su estado a rechazado.' });
    }
    throw err;
  }
}
