// ============================================================
// src/controllers/pagos.controller.js — Pasarela de pago y comprobante
// (antes: js/pago/pasarela.js y js/comprobante/comprobante.js)
// Simula la pasarela: (1) consulta a la entidad emisora o billetera,
// (2) autoriza o rechaza, (3) si aprueba: descuenta saldo + registra
// el pago + marca el reporte como pagado, en UNA transacción.
// ============================================================
import { sql } from '../config/db.js';
import {
  soloDigitos, enmascararTarjeta, enmascararCelular, generarCodigoOperacion,
  validarFormularioTarjeta, validarCelular, validarCodigoAprobacion
} from '../utils/validaciones.js';

// El monto SIEMPRE se lee de la base de datos, nunca del formulario
async function obtenerPendiente(idRegistro, idUsuario) {
  const filas = await sql`
    SELECT id, codigo_seguimiento, monto_calculado, estado_pago
    FROM reportes_fuga
    WHERE id = ${Number(idRegistro)} AND id_usuario = ${idUsuario};
  `;
  const registro = filas[0];
  return registro && registro.estado_pago === 'pendiente' ? registro : null;
}

// Todo intento rechazado también se guarda: el cajero y el auditor deben verlo
async function registrarRechazo({ registro, usuario, metodo, proveedor = null, marca = null, referencia, motivo }) {
  const codigo = generarCodigoOperacion('RCH');
  await sql`
    INSERT INTO pagos (codigo_operacion, id_registro, id_usuario, canal, metodo, proveedor_billetera,
                       marca_tarjeta, referencia, monto, estado, motivo_rechazo)
    VALUES (${codigo}, ${registro.id}, ${usuario.id}, 'pasarela', ${metodo}, ${proveedor},
            ${marca}, ${referencia}, ${registro.monto_calculado}, 'rechazado', ${motivo});
  `;
  return { aprobado: false, codigo, motivo };
}

// Traduce errores de PostgreSQL a mensajes para el usuario
function motivoDesdeError(error) {
  if (error.code === '23514') return 'Saldo insuficiente al momento de confirmar.'; // CHECK saldo >= 0
  if (error.code === '23505') return 'Esta solicitud ya fue pagada.';               // índice único
  return 'Error de comunicación con la entidad. No se realizó ningún cargo.';
}

// Las tres sentencias se confirman juntas o no se confirma ninguna
function confirmarCobro({ actualizarSaldo, registro, usuario, codigo, metodo, proveedor = null, marca = null, referencia, monto }) {
  return sql.transaction([
    actualizarSaldo,
    sql`INSERT INTO pagos (codigo_operacion, id_registro, id_usuario, canal, metodo, proveedor_billetera,
                           marca_tarjeta, referencia, monto, estado)
        VALUES (${codigo}, ${registro.id}, ${usuario.id}, 'pasarela', ${metodo}, ${proveedor},
                ${marca}, ${referencia}, ${monto}, 'aprobado');`,
    sql`UPDATE reportes_fuga
        SET estado_pago = 'pagado', canal_pago = 'pasarela', fecha_pago = NOW()
        WHERE id = ${registro.id} AND estado_pago = 'pendiente';`
  ]);
}

// POST /api/pagos/tarjeta  { idRegistro, numero, vencimiento, cvv, titular }
export async function pagarConTarjeta(req, res) {
  const usuario = req.usuario;
  const { valido, errores, marca, venc } = validarFormularioTarjeta(req.body);
  if (!valido) return res.status(400).json({ error: 'Revisa los datos de la tarjeta.', errores });

  const registro = await obtenerPendiente(req.body.idRegistro, usuario.id);
  if (!registro) return res.status(400).json({ error: 'Selecciona una solicitud pendiente de pago.' });

  const pan = soloDigitos(req.body.numero);
  const referencia = enmascararTarjeta(pan);           // en "pagos" solo se guardan los últimos 4
  const filas = await sql`
    SELECT t.tipo, t.mes_venc, t.anio_venc, t.cvv, t.estado,
           c.id AS id_cuenta, c.saldo_disponible
    FROM banco_tarjetas t
    JOIN banco_cuentas c ON c.id = t.id_cuenta
    WHERE t.numero = ${pan};
  `;
  const tarjeta = filas[0];
  const metodo = tarjeta?.tipo === 'credito' ? 'tarjeta_credito' : 'tarjeta_debito';
  const base = { registro, usuario, metodo, marca, referencia };
  const monto = Number(registro.monto_calculado);       // NUMERIC llega como texto: convertir

  if (!tarjeta) return res.json(await registrarRechazo({ ...base, motivo: 'Tarjeta no reconocida por la entidad emisora.' }));
  if (tarjeta.estado !== 'activa') return res.json(await registrarRechazo({ ...base, motivo: 'Tarjeta bloqueada. Comunícate con tu entidad.' }));
  if (Number(tarjeta.mes_venc) !== venc.mes || Number(tarjeta.anio_venc) !== venc.anio) {
    return res.json(await registrarRechazo({ ...base, motivo: 'Fecha de vencimiento incorrecta.' }));
  }
  if (String(tarjeta.cvv) !== String(req.body.cvv)) return res.json(await registrarRechazo({ ...base, motivo: 'Código de seguridad incorrecto.' }));
  if (Number(tarjeta.saldo_disponible) < monto) {
    const motivo = tarjeta.tipo === 'credito' ? 'Línea de crédito insuficiente.' : 'Saldo insuficiente en la cuenta de ahorros.';
    return res.json(await registrarRechazo({ ...base, motivo }));
  }

  const codigo = generarCodigoOperacion('OP');
  try {
    await confirmarCobro({
      ...base, codigo, monto,
      actualizarSaldo: sql`UPDATE banco_cuentas SET saldo_disponible = saldo_disponible - ${monto}
                           WHERE id = ${tarjeta.id_cuenta};`
    });
    res.json({ aprobado: true, codigo });
  } catch (error) {
    console.error(error);
    res.json(await registrarRechazo({ ...base, motivo: motivoDesdeError(error) }));
  }
}

// POST /api/pagos/billetera  { idRegistro, proveedor, celular, codigo }
export async function pagarConBilletera(req, res) {
  const usuario = req.usuario;
  const { proveedor, celular, codigo: codigoAprobacion } = req.body;
  if (!['andipay', 'pagomovil'].includes(proveedor)) return res.status(400).json({ error: 'Elige una billetera válida.' });
  if (!validarCelular(celular)) return res.status(400).json({ error: 'Celular de 9 dígitos que empiece con 9.' });
  if (!validarCodigoAprobacion(codigoAprobacion)) return res.status(400).json({ error: 'El código tiene 6 dígitos.' });

  const registro = await obtenerPendiente(req.body.idRegistro, usuario.id);
  if (!registro) return res.status(400).json({ error: 'Selecciona una solicitud pendiente de pago.' });

  const cel = soloDigitos(celular);
  const base = { registro, usuario, metodo: 'billetera', proveedor, referencia: enmascararCelular(cel) };
  const monto = Number(registro.monto_calculado);

  const filas = await sql`
    SELECT id, saldo_disponible, codigo_aprobacion
    FROM billeteras
    WHERE proveedor = ${proveedor} AND celular = ${cel};
  `;
  const billetera = filas[0];

  if (!billetera) return res.json(await registrarRechazo({ ...base, motivo: 'El celular no está afiliado a esa billetera.' }));
  if (String(billetera.codigo_aprobacion) !== String(codigoAprobacion)) return res.json(await registrarRechazo({ ...base, motivo: 'Código de aprobación incorrecto.' }));
  if (Number(billetera.saldo_disponible) < monto) return res.json(await registrarRechazo({ ...base, motivo: 'Saldo insuficiente en la billetera.' }));

  const codigo = generarCodigoOperacion('OP');
  try {
    await confirmarCobro({
      ...base, codigo, monto,
      actualizarSaldo: sql`UPDATE billeteras SET saldo_disponible = saldo_disponible - ${monto}
                           WHERE id = ${billetera.id};`
    });
    res.json({ aprobado: true, codigo });
  } catch (error) {
    console.error(error);
    res.json(await registrarRechazo({ ...base, motivo: motivoDesdeError(error) }));
  }
}

// GET /api/pagos/comprobante/:op  (un cliente solo ve sus propios comprobantes)
export async function obtenerComprobante(req, res) {
  const filas = await sql`
    SELECT p.codigo_operacion, p.canal, p.metodo, p.proveedor_billetera, p.marca_tarjeta, p.referencia,
           p.monto, p.monto_recibido, p.vuelto, p.fecha_pago, p.id_usuario,
           r.codigo_seguimiento, u.nombre AS cliente, c.nombre AS cajero
    FROM pagos p
    JOIN reportes_fuga r ON r.id = p.id_registro
    LEFT JOIN usuarios u ON u.id = p.id_usuario
    LEFT JOIN usuarios c ON c.id = p.id_cajero
    WHERE p.codigo_operacion = ${req.params.op} AND p.estado = 'aprobado';
  `;
  const pago = filas[0];
  if (!pago || (req.usuario.rol === 'cliente' && pago.id_usuario !== req.usuario.id)) {
    return res.status(404).json({ error: 'Comprobante no encontrado.' });
  }
  res.json(pago);
}
