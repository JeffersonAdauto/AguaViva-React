// src/pages/Pago.jsx (antes: pago.html + js/pago/pago.js)
// El navegador solo valida y envía; el cobro real lo hace el backend.
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Plantilla from '../components/Plantilla.jsx';
import { api } from '../utils/api.js';
import { formatearSoles } from '../utils/tarifario.js';
import {
  formatearNumeroTarjeta, formatearVencimiento, detectarMarca, validarFormularioTarjeta,
  validarCelular, validarCodigoAprobacion
} from '../utils/validaciones.js';

const TARJETA_VACIA = { numero: '', vencimiento: '', cvv: '', titular: '' };
const BILLETERA_VACIA = { proveedor: 'andipay', celular: '', codigo: '' };

export default function Pago() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [pendientes, setPendientes] = useState(null);
  const [idSeleccionado, setIdSeleccionado] = useState('');
  const [metodo, setMetodo] = useState('tarjeta');
  const [tarjeta, setTarjeta] = useState(TARJETA_VACIA);
  const [billetera, setBilletera] = useState(BILLETERA_VACIA);
  const [errores, setErrores] = useState({});
  const [mensaje, setMensaje] = useState({ texto: '', tipo: '' });
  const [procesando, setProcesando] = useState(false);

  const mostrarMensaje = (texto, tipo) => setMensaje({ texto, tipo });

  // 1. Cargar las solicitudes pendientes del cliente
  useEffect(() => {
    api.pendientesDePago()
      .then((lista) => {
        setPendientes(lista);
        if (lista.length === 0) return mostrarMensaje('No tienes solicitudes pendientes de pago.', 'info');
        // Si llegó desde Registro o Consulta con ?id=, preseleccionarlo
        const idUrl = params.get('id');
        setIdSeleccionado(idUrl && lista.some((p) => String(p.id) === idUrl) ? idUrl : String(lista[0].id));
      })
      .catch((err) => { setPendientes([]); mostrarMensaje(err.message, 'error'); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const registroActual = pendientes?.find((p) => String(p.id) === idSeleccionado) ?? null;
  const marca = detectarMarca(tarjeta.numero);

  // 2. Procesar un pago (común a tarjeta y billetera)
  async function procesar(operacion, limpiarFormulario) {
    if (!registroActual) return mostrarMensaje('Selecciona una solicitud pendiente de pago.', 'error');
    setProcesando(true);                        // evita el doble clic = doble cobro
    mostrarMensaje('Conectando con la entidad...', 'info');
    try {
      const resultado = await operacion();
      if (resultado.aprobado) {
        limpiarFormulario();
        mostrarMensaje(`Pago aprobado. Operación ${resultado.codigo}.`, 'exito');
        setTimeout(() => navigate(`/comprobante/${encodeURIComponent(resultado.codigo)}`), 1500);
      } else {
        mostrarMensaje(`Pago rechazado: ${resultado.motivo}`, 'error');
      }
    } catch (err) {
      if (err.data?.errores) setErrores(err.data.errores);
      mostrarMensaje(err.message || 'No se pudo procesar el pago. Revisa tu conexión.', 'error');
    } finally {
      setProcesando(false);
    }
  }

  function pagarConTarjeta(e) {
    e.preventDefault();
    const { valido, errores } = validarFormularioTarjeta(tarjeta);
    setErrores(errores);
    if (!valido) return;
    procesar(() => api.pagarConTarjeta({ idRegistro: registroActual?.id, ...tarjeta }), () => setTarjeta(TARJETA_VACIA));
  }

  function pagarConBilletera(e) {
    e.preventDefault();
    const nuevos = {};
    if (!validarCelular(billetera.celular)) nuevos.celular = 'Celular de 9 dígitos que empiece con 9.';
    if (!validarCodigoAprobacion(billetera.codigo)) nuevos.codigo = 'El código tiene 6 dígitos.';
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;
    procesar(() => api.pagarConBilletera({ idRegistro: registroActual?.id, ...billetera }), () => setBilletera(BILLETERA_VACIA));
  }

  const hayPendientes = pendientes?.length > 0;
  const textoBoton = (texto) => (procesando ? 'Procesando...' : texto);
  const invalido = (campo) => (errores[campo] ? 'true' : 'false');

  return (
    <Plantilla titulo="Pagar servicio" clase="pag-pago">
      <h1>Pago en línea</h1>

      <section className="caja" aria-labelledby="t-resumen">
        <h2 id="t-resumen">Resumen</h2>
        <label htmlFor="registro">Solicitud a pagar</label>
        <select id="registro" value={idSeleccionado} onChange={(e) => setIdSeleccionado(e.target.value)} disabled={!hayPendientes}>
          {(pendientes ?? []).map((p) => (
            <option key={p.id} value={p.id}>{p.codigo_seguimiento} — {formatearSoles(Number(p.monto_calculado))}</option>
          ))}
        </select>
        <p>Total a pagar: <strong id="resumen-monto">{registroActual ? formatearSoles(Number(registroActual.monto_calculado)) : '—'}</strong></p>
      </section>

      {hayPendientes && (
        <fieldset>
          <legend>Método de pago</legend>
          <label><input type="radio" name="metodo" value="tarjeta" checked={metodo === 'tarjeta'}
            onChange={() => { setMetodo('tarjeta'); setErrores({}); }} /> Tarjeta de débito o crédito</label>
          <label><input type="radio" name="metodo" value="billetera" checked={metodo === 'billetera'}
            onChange={() => { setMetodo('billetera'); setErrores({}); }} /> Billetera electrónica</label>
        </fieldset>
      )}

      {hayPendientes && metodo === 'tarjeta' && (
        <form className="caja" noValidate onSubmit={pagarConTarjeta}>
          <label htmlFor="numero">Número de tarjeta</label>
          <input id="numero" inputMode="numeric" autoComplete="cc-number" maxLength={23} required aria-invalid={invalido('numero')}
            value={tarjeta.numero} onChange={(e) => setTarjeta({ ...tarjeta, numero: formatearNumeroTarjeta(e.target.value) })} />
          <span>{marca ?? ''}</span>
          <span className="error-campo">{errores.numero}</span>

          <label htmlFor="vencimiento">Vencimiento (MM/AA)</label>
          <input id="vencimiento" inputMode="numeric" autoComplete="cc-exp" maxLength={5} placeholder="MM/AA" required
            aria-invalid={invalido('vencimiento')} value={tarjeta.vencimiento}
            onChange={(e) => setTarjeta({ ...tarjeta, vencimiento: formatearVencimiento(e.target.value) })} />
          <span className="error-campo">{errores.vencimiento}</span>

          <label htmlFor="cvv">CVV</label>
          <input id="cvv" type="password" inputMode="numeric" autoComplete="cc-csc" maxLength={4} required
            aria-invalid={invalido('cvv')} value={tarjeta.cvv} onChange={(e) => setTarjeta({ ...tarjeta, cvv: e.target.value })} />
          <span className="error-campo">{errores.cvv}</span>

          <label htmlFor="titular">Nombre del titular</label>
          <input id="titular" autoComplete="cc-name" required aria-invalid={invalido('titular')}
            value={tarjeta.titular} onChange={(e) => setTarjeta({ ...tarjeta, titular: e.target.value })} />
          <span className="error-campo">{errores.titular}</span>

          <button className="btn" type="submit" disabled={procesando}>{textoBoton('Pagar con tarjeta')}</button>
        </form>
      )}

      {hayPendientes && metodo === 'billetera' && (
        <form className="caja" noValidate onSubmit={pagarConBilletera}>
          <label htmlFor="proveedor">Billetera</label>
          <select id="proveedor" value={billetera.proveedor} onChange={(e) => setBilletera({ ...billetera, proveedor: e.target.value })}>
            <option value="andipay">AndiPay</option>
            <option value="pagomovil">PagoMóvil</option>
          </select>

          <label htmlFor="celular">Celular afiliado</label>
          <input id="celular" inputMode="numeric" autoComplete="tel-national" maxLength={9} required aria-invalid={invalido('celular')}
            value={billetera.celular} onChange={(e) => setBilletera({ ...billetera, celular: e.target.value })} />
          <span className="error-campo">{errores.celular}</span>

          <label htmlFor="codigo">Código de aprobación (6 dígitos que muestra tu billetera)</label>
          <input id="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required aria-invalid={invalido('codigo')}
            value={billetera.codigo} onChange={(e) => setBilletera({ ...billetera, codigo: e.target.value })} />
          <span className="error-campo">{errores.codigo}</span>

          <button className="btn" type="submit" disabled={procesando}>{textoBoton('Pagar con billetera')}</button>
        </form>
      )}

      <p role="status" aria-live="polite" className={mensaje.tipo ? `mensaje mensaje--${mensaje.tipo}` : undefined}>{mensaje.texto}</p>
    </Plantilla>
  );
}
