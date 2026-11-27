// ============================================================
// src/controllers/caja.controller.js — Módulo de CAJA (cajero / administrador)
// (antes: sección "A. DATOS" de js/caja/caja.js)
// ============================================================
import { sql } from '../config/db.js';
import { redondear } from '../utils/tarifario.js';
import { generarCodigoOperacion } from '../utils/validaciones.js';

const METODOS_CAJA = {
  efectivo:  { metodo: 'efectivo',  proveedor: null },
  pos:       { metodo: 'pos',       proveedor: null },
  andipay:   { metodo: 'billetera', proveedor: 'andipay' },
  pagomovil: { metodo: 'billetera', proveedor: 'pagomovil' }
};

// Fecha de HOY en Lima con formato AAAA-MM-DD
const hoyEnLima = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
const fechaValida = (f) => (/^\d{4}-\d{2}-\d{2}$/.test(f ?? '') ? f : hoyEnLima());

// GET /api/caja/pendientes?q=texto  → busca por código, DNI o nombre
export async function buscarPendientes(req, res) {
  const patron = `%${String(req.query.q ?? '').trim()}%`;
  const filas = await sql`
    SELECT r.id, r.id_usuario, r.codigo_seguimiento, r.monto_calculado, r.fecha_registro,
           u.nombre AS cliente, u.dni
    FROM reportes_fuga r
    LEFT JOIN usuarios u ON u.id = r.id_usuario       -- LEFT: incluye registros creados en el panel
    WHERE r.estado_pago = 'pendiente'
      AND (r.codigo_seguimiento ILIKE ${patron} OR u.dni ILIKE ${patron} OR u.nombre ILIKE ${patron})
    ORDER BY r.fecha_registro ASC
    LIMIT 50;
  `;
  res.json(filas);
}

// POST /api/caja/cobros  { idRegistro, metodo, montoRecibido, referencia }
export async function cobrarPresencial(req, res) {
  const opcion = METODOS_CAJA[req.body.metodo];
  if (!opcion) return res.status(400).json({ error: 'Elige un medio de pago válido.' });

  // El monto y el cliente se leen de la base de datos, no del navegador
  const filas = await sql`
    SELECT id, id_usuario, codigo_seguimiento, monto_calculado
    FROM reportes_fuga WHERE id = ${Number(req.body.idRegistro)} AND estado_pago = 'pendiente';
  `;
  const registro = filas[0];
  if (!registro) return res.status(409).json({ error: 'Esta solicitud ya fue pagada o no existe.' });

  const { metodo, proveedor } = opcion;
  const monto = Number(registro.monto_calculado);
  let montoRecibido = Number(req.body.montoRecibido);
  let referencia = String(req.body.referencia ?? '').trim();
  let vuelto = null;

  if (metodo === 'efectivo') {
    if (!(montoRecibido >= monto)) return res.status(400).json({ error: 'El monto recibido es menor que el total.' });
    vuelto = redondear(montoRecibido - monto);
    referencia = 'Efectivo';
  } else {
    if (!/^\d{6,12}$/.test(referencia)) return res.status(400).json({ error: 'Ingresa el número de voucher u operación (6 a 12 dígitos).' });
    montoRecibido = null;
    referencia = (metodo === 'pos' ? 'Voucher ' : 'Op. ') + referencia;
  }

  const codigo = generarCodigoOperacion('CJ');
  try {
    await sql.transaction([
      sql`INSERT INTO pagos (codigo_operacion, id_registro, id_usuario, canal, metodo, proveedor_billetera,
                             referencia, monto, monto_recibido, vuelto, estado, id_cajero)
          VALUES (${codigo}, ${registro.id}, ${registro.id_usuario}, 'caja', ${metodo}, ${proveedor},
                  ${referencia}, ${monto}, ${montoRecibido}, ${vuelto}, 'aprobado', ${req.usuario.id});`,
      sql`UPDATE reportes_fuga
          SET estado_pago = 'pagado', canal_pago = 'caja', fecha_pago = NOW()
          WHERE id = ${registro.id} AND estado_pago = 'pendiente';`
    ]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Esta solicitud ya fue pagada.' });
    throw err;
  }
  res.status(201).json({ codigo, vuelto });
}

// GET /api/caja/en-linea?fecha=AAAA-MM-DD&soloPorVerificar=true
export async function listarPagosEnLinea(req, res) {
  const fecha = fechaValida(req.query.fecha);
  const soloPorVerificar = req.query.soloPorVerificar === 'true';
  const filas = await sql`
    SELECT p.id, p.codigo_operacion, p.metodo, p.proveedor_billetera, p.marca_tarjeta, p.referencia,
           p.monto, p.estado, p.motivo_rechazo, p.verificado, p.fecha_pago,
           r.codigo_seguimiento, u.nombre AS cliente, v.nombre AS verificador
    FROM pagos p
    JOIN reportes_fuga r ON r.id = p.id_registro
    LEFT JOIN usuarios u ON u.id = p.id_usuario
    LEFT JOIN usuarios v ON v.id = p.verificado_por
    WHERE p.canal = 'pasarela'
      AND (p.fecha_pago AT TIME ZONE 'America/Lima')::date = ${fecha}::date
      AND (${soloPorVerificar} = false OR (p.estado = 'aprobado' AND p.verificado = false))
    ORDER BY p.fecha_pago DESC;
  `;
  res.json(filas);
}

// PUT /api/caja/pagos/:id/verificar
export async function verificarPago(req, res) {
  const r = await sql`
    UPDATE pagos
    SET verificado = true, verificado_por = ${req.usuario.id}, fecha_verificacion = NOW()
    WHERE id = ${Number(req.params.id)} AND canal = 'pasarela' AND estado = 'aprobado'
    RETURNING id;
  `;
  if (r.length === 0) return res.status(404).json({ error: 'No se encontró ese pago aprobado.' });
  res.json({ mensaje: 'Pago verificado.' });
}

// GET /api/caja/resumen?fecha=AAAA-MM-DD  (cierre de caja)
export async function resumenDelDia(req, res) {
  const fecha = fechaValida(req.query.fecha);
  const filas = await sql`
    SELECT canal, metodo, COUNT(*)::int AS operaciones, SUM(monto) AS total
    FROM pagos
    WHERE estado = 'aprobado'
      AND (fecha_pago AT TIME ZONE 'America/Lima')::date = ${fecha}::date
    GROUP BY canal, metodo
    ORDER BY canal, metodo;
  `;
  res.json(filas);
}
