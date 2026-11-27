// src/pages/Caja.jsx (antes: caja.html + sección "B. INTERFAZ" de js/caja/caja.js)
import { useCallback, useEffect, useRef, useState } from 'react';
import Plantilla from '../components/Plantilla.jsx';
import { api } from '../utils/api.js';
import { formatearSoles, redondear } from '../utils/tarifario.js';

// Fecha de HOY en Lima con formato AAAA-MM-DD (el formato que espera <input type="date">)
const hoyEnLima = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
const COBRO_VACIO = { metodo: 'efectivo', monto_recibido: '', referencia: '' };

function describirMedio(p) {
  if (p.metodo === 'billetera') return `Billetera ${p.proveedor_billetera} ${p.referencia}`;
  if (p.marca_tarjeta) return `${p.marca_tarjeta} ${p.referencia}`;
  return p.referencia ?? p.metodo;
}

function FilaVacia({ columnas, texto }) {
  return <tr><td colSpan={columnas}>{texto}</td></tr>;
}

export default function Caja() {
  // ---- Cobro presencial ----
  const [criterio, setCriterio] = useState('');
  const [pendientes, setPendientes] = useState([]);
  const [registroEnCobro, setRegistroEnCobro] = useState(null);
  const [cobro, setCobro] = useState(COBRO_VACIO);
  const [cobrando, setCobrando] = useState(false);
  const dialogo = useRef(null);

  // ---- Pagos en línea y resumen ----
  const [fecha, setFecha] = useState(hoyEnLima());
  const [soloPorVerificar, setSoloPorVerificar] = useState(false);
  const [pagos, setPagos] = useState([]);
  const [resumen, setResumen] = useState([]);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');
  const ultimoIdVisto = useRef(null);

  async function pintarPendientes(texto = criterio) {
    try { setPendientes(await api.cajaPendientes(texto)); setError(''); }
    catch (err) { setError(err.message); }
  }

  const refrescar = useCallback(async () => {
    try {
      const [listaPagos, listaResumen] = await Promise.all([api.cajaEnLinea(fecha, soloPorVerificar), api.cajaResumen(fecha)]);
      setPagos(listaPagos);
      setResumen(listaResumen);
      // Aviso de pagos nuevos desde la última revisión
      const idsAprobados = listaPagos.filter((p) => p.estado === 'aprobado').map((p) => p.id);
      const maxId = idsAprobados.length ? Math.max(...idsAprobados) : 0;
      if (ultimoIdVisto.current !== null && maxId > ultimoIdVisto.current) {
        const nuevos = idsAprobados.filter((id) => id > ultimoIdVisto.current).length;
        setAviso(`Ingresaron ${nuevos} pago(s) nuevo(s) por la pasarela.`);
      }
      ultimoIdVisto.current = Math.max(ultimoIdVisto.current ?? 0, maxId);
    } catch (err) {
      console.error(err);
    }
  }, [fecha, soloPorVerificar]);

  useEffect(() => { pintarPendientes(''); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Revisa cada 15 segundos si entraron pagos por la pasarela (solo con la pestaña visible)
  useEffect(() => {
    refrescar();
    const intervalo = setInterval(() => { if (!document.hidden) refrescar(); }, 15000);
    return () => clearInterval(intervalo);
  }, [refrescar]);

  function abrirCobro(r) {
    setRegistroEnCobro(r);
    setCobro(COBRO_VACIO);
    dialogo.current?.showModal();
  }

  const totalEnCobro = Number(registroEnCobro?.monto_calculado ?? 0);
  const esEfectivo = cobro.metodo === 'efectivo';
  const vuelto = Number(cobro.monto_recibido) - totalEnCobro;

  async function confirmarCobro(e) {
    e.preventDefault();
    if (esEfectivo && !(Number(cobro.monto_recibido) >= totalEnCobro)) {
      return alert('El monto recibido es menor que el total.');
    }
    if (!esEfectivo && !/^\d{6,12}$/.test(cobro.referencia)) {
      return alert('Ingresa el número de voucher u operación (6 a 12 dígitos).');
    }
    if (!confirm(`¿Confirmar el cobro de ${formatearSoles(totalEnCobro)} por la solicitud ${registroEnCobro.codigo_seguimiento}?`)) return;

    setCobrando(true);
    try {
      const { codigo, vuelto } = await api.cajaCobrar({
        idRegistro: registroEnCobro.id,
        metodo: cobro.metodo,
        montoRecibido: Number(cobro.monto_recibido),
        referencia: cobro.referencia
      });
      dialogo.current?.close();
      alert(`Cobro registrado. Operación ${codigo}.` + (vuelto !== null ? ` Vuelto: ${formatearSoles(vuelto)}.` : ''));
      window.open(`/comprobante/${encodeURIComponent(codigo)}`, '_blank');
      await Promise.all([pintarPendientes(), refrescar()]);
    } catch (err) {
      alert(err.message || 'No se pudo registrar el cobro.');
    } finally {
      setCobrando(false);
    }
  }

  async function verificar(p) {
    if (!confirm('¿Confirmas que este pago figura en el estado de cuenta de la entidad?')) return;
    try { await api.cajaVerificar(p.id); await refrescar(); }
    catch (err) { alert(err.message); }
  }

  const totalDia = redondear(resumen.reduce((suma, f) => suma + Number(f.total), 0));

  return (
    <Plantilla titulo="Caja" clase="pag-caja">
      <h1>Módulo de Caja</h1>
      {error && <p className="error" role="alert">{error}</p>}

      <section className="caja" aria-labelledby="t-cobro">
        <h2 id="t-cobro">Cobro presencial</h2>
        <form role="search" onSubmit={(e) => { e.preventDefault(); pintarPendientes(criterio); }}>
          <label htmlFor="criterio">Código de seguimiento, DNI o nombre</label>
          <input id="criterio" type="search" autoComplete="off" value={criterio} onChange={(e) => setCriterio(e.target.value)} />
          <button className="btn" type="submit">Buscar</button>
        </form>
        <div className="tabla">
          <table>
            <caption>Solicitudes pendientes de pago</caption>
            <thead>
              <tr><th scope="col">Código</th><th scope="col">Cliente</th><th scope="col">DNI</th><th scope="col">Monto</th><th scope="col">Acción</th></tr>
            </thead>
            <tbody>
              {pendientes.length === 0 && <FilaVacia columnas={5} texto="Sin solicitudes pendientes." />}
              {pendientes.map((r) => (
                <tr key={r.id}>
                  <td>{r.codigo_seguimiento}</td>
                  <td>{r.cliente ?? 'Atención presencial'}</td>
                  <td>{r.dni ?? '—'}</td>
                  <td>{formatearSoles(Number(r.monto_calculado))}</td>
                  <td><button type="button" onClick={() => abrirCobro(r)}>Cobrar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="caja" aria-labelledby="t-linea">
        <h2 id="t-linea">Pagos recibidos por la pasarela</h2>
        <p role="status" aria-live="polite">{aviso}</p>
        <label htmlFor="fecha-caja">Fecha</label>
        <input id="fecha-caja" type="date" value={fecha}
          onChange={(e) => { ultimoIdVisto.current = null; setAviso(''); setFecha(e.target.value); }} />
        <label>
          <input type="checkbox" checked={soloPorVerificar} onChange={(e) => setSoloPorVerificar(e.target.checked)}
            style={{ width: 'auto', marginRight: 8 }} />
          Solo pendientes de verificar
        </label>
        <div className="tabla">
          <table>
            <caption>Operaciones en línea</caption>
            <thead>
              <tr>
                <th scope="col">Hora</th><th scope="col">Operación</th><th scope="col">Solicitud</th><th scope="col">Cliente</th>
                <th scope="col">Medio</th><th scope="col">Monto</th><th scope="col">Resultado</th><th scope="col">Verificación</th>
              </tr>
            </thead>
            <tbody>
              {pagos.length === 0 && <FilaVacia columnas={8} texto="Sin operaciones en línea para esta fecha." />}
              {pagos.map((p) => (
                <tr key={p.id} className={p.estado === 'rechazado' ? 'fila-rechazada' : undefined}>
                  <td>{new Date(p.fecha_pago).toLocaleTimeString('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit' })}</td>
                  <td>{p.codigo_operacion}</td>
                  <td>{p.codigo_seguimiento}</td>
                  <td>{p.cliente ?? '—'}</td>
                  <td>{describirMedio(p)}</td>
                  <td>{formatearSoles(Number(p.monto))}</td>
                  <td>{p.estado === 'aprobado' ? 'Aprobado' : `Rechazado: ${p.motivo_rechazo}`}</td>
                  <td>
                    {p.estado === 'aprobado' && !p.verificado && <button type="button" onClick={() => verificar(p)}>Verificar</button>}
                    {p.verificado && `Verificado por ${p.verificador}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="caja" aria-labelledby="t-resumen">
        <h2 id="t-resumen">Resumen del día (cierre de caja)</h2>
        <div className="tabla">
          <table>
            <thead>
              <tr><th scope="col">Canal</th><th scope="col">Medio</th><th scope="col">Operaciones</th><th scope="col">Total</th></tr>
            </thead>
            <tbody>
              {resumen.map((f) => (
                <tr key={`${f.canal}-${f.metodo}`}>
                  <td>{f.canal === 'pasarela' ? 'En línea' : 'Ventanilla'}</td>
                  <td>{f.metodo}</td>
                  <td>{f.operaciones}</td>
                  <td>{formatearSoles(Number(f.total))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>Total recaudado: <strong id="total-dia">{formatearSoles(totalDia)}</strong></p>
      </section>

      <dialog ref={dialogo} aria-labelledby="t-dialogo">
        <form onSubmit={confirmarCobro}>
          <h2 id="t-dialogo">Registrar cobro</h2>
          <p>Solicitud <strong>{registroEnCobro?.codigo_seguimiento}</strong> — Total <strong>{formatearSoles(totalEnCobro)}</strong></p>

          <label htmlFor="metodo-caja">Medio de pago</label>
          <select id="metodo-caja" value={cobro.metodo} onChange={(e) => setCobro({ ...COBRO_VACIO, metodo: e.target.value })}>
            <option value="efectivo">Efectivo</option>
            <option value="pos">Tarjeta en POS</option>
            <option value="andipay">Billetera AndiPay (QR)</option>
            <option value="pagomovil">Billetera PagoMóvil (QR)</option>
          </select>

          {esEfectivo ? (
            <div>
              <label htmlFor="monto-recibido">Monto recibido (S/)</label>
              <input id="monto-recibido" type="number" min="0" step="0.01" required value={cobro.monto_recibido}
                onChange={(e) => setCobro({ ...cobro, monto_recibido: e.target.value })} />
              <p>Vuelto: <output>{cobro.monto_recibido === '' ? formatearSoles(0) : vuelto >= 0 ? formatearSoles(redondear(vuelto)) : 'Monto insuficiente'}</output></p>
            </div>
          ) : (
            <div>
              <label htmlFor="referencia">N.° de voucher u operación</label>
              <input id="referencia" inputMode="numeric" maxLength={12} required value={cobro.referencia}
                onChange={(e) => setCobro({ ...cobro, referencia: e.target.value })} />
            </div>
          )}

          <button className="btn" type="submit" disabled={cobrando}>{cobrando ? 'Registrando…' : 'Confirmar cobro'}</button>{' '}
          <button type="button" onClick={() => dialogo.current?.close()}>Cancelar</button>
        </form>
      </dialog>
    </Plantilla>
  );
}
