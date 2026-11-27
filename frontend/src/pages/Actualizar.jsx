// src/pages/Actualizar.jsx (antes: actualizar.html + js/actualizar/actualizar.js)
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Plantilla from '../components/Plantilla.jsx';
import { Mensajes, useMensajes } from '../components/Mensajes.jsx';
import { api } from '../utils/api.js';
import { normalizarReporte, validarReporte, validarDiametroYZona } from '../utils/reporte.js';

export default function Actualizar() {
  const { id } = useParams();
  const { mensaje, ok, error } = useMensajes();
  const [reporte, setReporte] = useState(null);   // datos originales (código, estado...)
  const [datos, setDatos] = useState(null);       // lo que se edita en el formulario
  const [noEncontrado, setNoEncontrado] = useState(false);

  useEffect(() => {
    api.obtenerReporte(id)
      .then((r) => {
        setReporte(r);
        setDatos({
          nombre_vecino: r.nombre_vecino ?? '', direccion: r.direccion ?? '', descripcion: r.descripcion ?? '',
          imagen_url: r.imagen_url ?? '', diametro_pulg: r.diametro_pulg ?? '0.5', zona: r.zona ?? 'urbana'
        });
      })
      .catch((err) => { setNoEncontrado(true); error(err.message); });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ya pagado o atendido: solo lectura
  const soloLectura = reporte && (reporte.estado !== 'registrado' || reporte.estado_pago === 'pagado');
  const cambiar = (e) => setDatos({ ...datos, [e.target.name]: e.target.value });

  async function guardar(e) {
    e.preventDefault();
    const d = normalizarReporte(datos);
    const problema = validarReporte(d) || validarDiametroYZona(d);
    if (problema) return error(problema);
    try {
      const r = await api.actualizarReporte(id, d);
      ok(r.mensaje);
    } catch (err) {
      error(err.message);
    }
  }

  return (
    <Plantilla titulo="Actualizar reporte" clase="pag-actualizar">
      <h1>Actualizar reporte</h1>
      <form className="caja" noValidate onSubmit={guardar}>
        {reporte && <p>Código de seguimiento: {reporte.codigo_seguimiento}</p>}
        {soloLectura && <p>Este reporte ya fue pagado o atendido, por eso solo puedes verlo.</p>}
        {datos && (
          <fieldset id="campos" disabled={soloLectura}>
            <label htmlFor="nombre_vecino">Nombre del vecino</label>
            <input id="nombre_vecino" name="nombre_vecino" type="text" required value={datos.nombre_vecino} onChange={cambiar} />
            <label htmlFor="direccion">Dirección de la fuga</label>
            <input id="direccion" name="direccion" type="text" required value={datos.direccion} onChange={cambiar} />
            <label htmlFor="descripcion">Descripción</label>
            <textarea id="descripcion" name="descripcion" required value={datos.descripcion} onChange={cambiar} />
            <label htmlFor="imagen_url">Enlace de una foto (opcional)</label>
            <input id="imagen_url" name="imagen_url" type="url" placeholder="https://..." value={datos.imagen_url} onChange={cambiar} />
            <label htmlFor="diametro_pulg">Diámetro de la tubería (pulgadas)</label>
            <input id="diametro_pulg" name="diametro_pulg" type="number" min="0.25" max="48" step="0.25" required
              value={datos.diametro_pulg} onChange={cambiar} />
            <label htmlFor="zona">Zona</label>
            <select id="zona" name="zona" value={datos.zona} onChange={cambiar}>
              <option value="urbana">Urbana</option>
              <option value="rural">Rural</option>
            </select>
          </fieldset>
        )}
        {datos && !soloLectura && !noEncontrado && <button className="btn" type="submit">Guardar cambios</button>}{' '}
        <Link to="/consulta">Volver</Link>
        <Mensajes mensaje={mensaje} />
      </form>
    </Plantilla>
  );
}
