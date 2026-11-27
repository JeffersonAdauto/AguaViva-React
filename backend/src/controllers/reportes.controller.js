// ============================================================
// src/controllers/reportes.controller.js — Reportes de fuga del CLIENTE
// (antes: js/registro/registro.js, js/consulta/consulta.js,
//  js/actualizar/actualizar.js y parte de js/pago/pasarela.js)
// ============================================================
import { sql } from '../config/db.js';
import { calcularMontoServicio } from '../utils/tarifario.js';
import { normalizarReporte, validarReporte, validarDiametroYZona } from '../utils/reporte.js';

// GET /api/reportes/mios
export async function listarPropios(req, res) {
  const filas = await sql`
    SELECT r.id, r.codigo_seguimiento, r.direccion, r.descripcion, r.estado, r.estado_pago, r.monto_calculado,
           r.fecha_registro, p.codigo_operacion
    FROM reportes_fuga r
    LEFT JOIN pagos p ON p.id_registro = r.id AND p.estado = 'aprobado'
    WHERE r.id_usuario = ${req.usuario.id} ORDER BY r.fecha_registro DESC;
  `;
  res.json(filas);
}

// GET /api/reportes/pendientes  (para el select de la página de pago)
export async function listarPendientes(req, res) {
  const filas = await sql`
    SELECT id, codigo_seguimiento, monto_calculado, estado_pago
    FROM reportes_fuga
    WHERE id_usuario = ${req.usuario.id} AND estado_pago = 'pendiente'
    ORDER BY fecha_registro DESC;
  `;
  res.json(filas);
}

// GET /api/reportes/:id  (solo si es del cliente en sesión)
export async function obtenerPropio(req, res) {
  const id = Number(req.params.id);
  const filas = await sql`SELECT * FROM reportes_fuga WHERE id = ${id} AND id_usuario = ${req.usuario.id};`;
  if (filas.length === 0) return res.status(404).json({ error: 'No se encontró ese reporte.' });
  res.json(filas[0]);
}

// POST /api/reportes  → el monto se calcula AQUÍ, no se confía en el navegador
export async function crear(req, res) {
  const d = normalizarReporte(req.body);
  const problema = validarReporte(d) || validarDiametroYZona(d);
  if (problema) return res.status(400).json({ error: problema });

  const monto = calcularMontoServicio(d);
  const codigo = 'COD-' + Date.now().toString().slice(-8);
  const filas = await sql`
    INSERT INTO reportes_fuga (codigo_seguimiento, nombre_vecino, direccion, descripcion, imagen_url, id_usuario,
                               diametro_pulg, zona, monto_calculado, estado_pago)
    VALUES (${codigo}, ${d.nombre_vecino}, ${d.direccion}, ${d.descripcion}, ${d.imagen_url}, ${req.usuario.id},
            ${d.diametro_pulg}, ${d.zona}, ${monto}, 'pendiente')
    RETURNING id;
  `;
  res.status(201).json({ id: filas[0].id, codigo, monto });
}

// PUT /api/reportes/:id  → solo el dueño, solo si sigue registrado y NO está pagado
export async function actualizar(req, res) {
  const id = Number(req.params.id);
  const d = normalizarReporte(req.body);
  const problema = validarReporte(d) || validarDiametroYZona(d);
  if (problema) return res.status(400).json({ error: problema });

  const monto = calcularMontoServicio(d);
  const filas = await sql`
    UPDATE reportes_fuga
    SET nombre_vecino = ${d.nombre_vecino}, direccion = ${d.direccion}, descripcion = ${d.descripcion},
        imagen_url = ${d.imagen_url}, diametro_pulg = ${d.diametro_pulg}, zona = ${d.zona}, monto_calculado = ${monto}
    WHERE id = ${id} AND id_usuario = ${req.usuario.id} AND estado = 'registrado' AND estado_pago <> 'pagado'
    RETURNING id;
  `;
  if (filas.length !== 1) return res.status(409).json({ error: 'Este reporte ya fue pagado o atendido y no se puede editar.' });
  res.json({ mensaje: 'Reporte actualizado. El monto se recalculó.', monto });
}
