// src/pages/Comprobante.jsx (antes: comprobante.html + js/comprobante/comprobante.js)
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Plantilla from '../components/Plantilla.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../utils/api.js';
import { formatearSoles } from '../utils/tarifario.js';
import { rutaInicioSegunRol } from '../utils/sesion.js';

const NOMBRES_METODO = {
  tarjeta_debito: 'Tarjeta de débito', tarjeta_credito: 'Tarjeta de crédito',
  billetera: 'Billetera electrónica', efectivo: 'Efectivo', pos: 'Tarjeta en POS'
};

function Dato({ etiqueta, valor }) {
  return (<><dt>{etiqueta}</dt><dd>{valor ?? '—'}</dd></>);
}

export default function Comprobante() {
  const { op } = useParams();
  const { usuario } = useAuth();
  const [pago, setPago] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.comprobante(op).then(setPago).catch((err) => setError(err.message));
  }, [op]);

  const volver = usuario.rol === 'cliente' ? '/consulta' : rutaInicioSegunRol(usuario.rol);

  return (
    <Plantilla titulo="Comprobante" clase="pag-comprobante">
      <h1>Constancia de pago</h1>
      <section id="comprobante" aria-live="polite">
        {error && 'Comprobante no encontrado.'}
        {!pago && !error && <span className="cargando">Cargando comprobante…</span>}
        {pago && (
          <dl>
            <Dato etiqueta="N.° de operación" valor={pago.codigo_operacion} />
            <Dato etiqueta="Solicitud" valor={pago.codigo_seguimiento} />
            <Dato etiqueta="Cliente" valor={pago.cliente ?? 'Atención presencial'} />
            <Dato etiqueta="Canal" valor={pago.canal === 'pasarela' ? 'Pago en línea' : 'Ventanilla'} />
            <Dato etiqueta="Medio" valor={`${NOMBRES_METODO[pago.metodo] ?? pago.metodo} ${pago.marca_tarjeta ?? pago.proveedor_billetera ?? ''} ${pago.referencia ?? ''}`.trim()} />
            <Dato etiqueta="Importe" valor={formatearSoles(Number(pago.monto))} />
            {pago.metodo === 'efectivo' && <Dato etiqueta="Recibido" valor={formatearSoles(Number(pago.monto_recibido))} />}
            {pago.metodo === 'efectivo' && <Dato etiqueta="Vuelto" valor={formatearSoles(Number(pago.vuelto))} />}
            {pago.cajero && <Dato etiqueta="Atendido por" valor={pago.cajero} />}
            <Dato etiqueta="Fecha y hora" valor={new Date(pago.fecha_pago).toLocaleString('es-PE', { timeZone: 'America/Lima' })} />
          </dl>
        )}
      </section>
      <div className="acciones">
        <button className="btn" type="button" onClick={() => window.print()} disabled={!pago}>Imprimir</button>
        <Link to={volver}>Volver</Link>
      </div>
    </Plantilla>
  );
}
