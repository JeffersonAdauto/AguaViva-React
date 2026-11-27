// src/pages/Consulta.jsx (antes: consulta.html + js/consulta/consulta.js)
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Plantilla from '../components/Plantilla.jsx';
import { Estado } from '../components/Mensajes.jsx';
import { api } from '../utils/api.js';
import { formatearSoles } from '../utils/tarifario.js';

function Acciones({ r }) {
  const enlaces = [];
  if (r.estado === 'registrado' && r.estado_pago !== 'pagado') enlaces.push(<Link key="e" to={`/actualizar/${r.id}`}>Editar</Link>);
  if (r.estado_pago === 'pendiente') enlaces.push(<Link key="p" to={`/pago?id=${r.id}`}>Pagar</Link>);
  if (r.estado_pago === 'pagado' && r.codigo_operacion) {
    enlaces.push(<Link key="c" to={`/comprobante/${encodeURIComponent(r.codigo_operacion)}`}>Ver comprobante</Link>);
  }
  if (enlaces.length === 0) return r.estado_pago === 'exonerado' ? 'Exonerado' : '—';
  return enlaces.flatMap((enlace, i) => (i === 0 ? [enlace] : [' · ', enlace]));
}

export default function Consulta() {
  const [filas, setFilas] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.misReportes().then(setFilas).catch((err) => setError(err.message));
  }, []);

  return (
    <Plantilla titulo="Mis reportes" clase="pag-consulta">
      <h1>Mis reportes de fuga</h1>
      <section className="caja">
        <h2>
          <svg className="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 9 17 20 6" fill="none" strokeWidth="3" /></svg>
          Resultados
        </h2>
        {error && <p className="error" role="alert">{error}</p>}
        {filas === null && !error && <p className="cargando">Cargando reportes…</p>}
        <div className="tabla">
          <table>
            <thead>
              <tr>
                <th>Código</th><th>Dirección</th><th>Descripción</th><th>Estado</th>
                <th>Monto</th><th>Pago</th><th>Fecha</th><th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {(filas ?? []).map((r) => (
                <tr key={r.id}>
                  <td>{r.codigo_seguimiento}</td>
                  <td>{r.direccion}</td>
                  <td>{r.descripcion}</td>
                  <td><Estado valor={r.estado} /></td>
                  <td>{formatearSoles(Number(r.monto_calculado))}</td>
                  <td><Estado valor={r.estado_pago} /></td>
                  <td>{new Date(r.fecha_registro).toLocaleDateString('es-PE')}</td>
                  <td><Acciones r={r} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filas?.length === 0 && <p>Aún no tienes reportes. <Link to="/registro">Envía el primero</Link>.</p>}
      </section>
    </Plantilla>
  );
}
