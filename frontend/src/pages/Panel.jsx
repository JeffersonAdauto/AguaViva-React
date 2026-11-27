// src/pages/Panel.jsx (antes: panel.html + js/panel/panel.js)
import { useEffect, useRef, useState } from 'react';
import Plantilla from '../components/Plantilla.jsx';
import { Estado, Mensajes, useMensajes } from '../components/Mensajes.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../utils/api.js';
import { normalizarReporte, validarReporte } from '../utils/reporte.js';

// Turnos (hora de Lima): mañana 06-14, tarde 14-22, noche-madrugada 22-06
const TURNOS = { manana: 'mañana 06:00-14:00', tarde: 'tarde 14:00-22:00', noche: 'noche-madrugada 22:00-06:00' };
function turnoActual() {
  const hora = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'America/Lima' }).format(new Date()));
  return hora >= 6 && hora < 14 ? 'manana' : hora >= 14 && hora < 22 ? 'tarde' : 'noche';
}

const FORM_VACIO = { id: '', nombre_vecino: '', direccion: '', imagen_url: '', descripcion: '', estado: 'registrado' };

export default function Panel() {
  const { usuario } = useAuth();
  const { mensaje, ok, error } = useMensajes();
  const [filas, setFilas] = useState([]);
  const [form, setForm] = useState(FORM_VACIO);
  const formRef = useRef(null);

  const turnoAhora = turnoActual();
  // El administrador siempre puede; el empleado solo dentro de su turno (el backend lo vuelve a comprobar)
  const puedeEditar = usuario.rol === 'administrador' || usuario.turno === turnoAhora;
  const editando = Boolean(form.id);

  async function cargar() {
    try { setFilas(await api.panelListar()); }
    catch (err) { error(err.message); }
  }
  useEffect(() => { cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cambiar = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const modoCrear = () => setForm(FORM_VACIO);

  function editar(r) {
    setForm({
      id: r.id, nombre_vecino: r.nombre_vecino ?? '', direccion: r.direccion ?? '',
      imagen_url: r.imagen_url ?? '', descripcion: r.descripcion ?? '', estado: r.estado
    });
    formRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  async function eliminar(r) {
    if (!window.confirm('¿Seguro que quieres eliminar este reporte? No se puede deshacer.')) return;
    try {
      const res = await api.panelEliminar(r.id);
      ok(res.mensaje);
      if (String(form.id) === String(r.id)) modoCrear();
      await cargar();
    } catch (err) { error(err.message); }
  }

  async function guardar(e) {
    e.preventDefault();
    const d = normalizarReporte(form);
    const problema = validarReporte(d);
    if (problema) return error(problema);
    try {
      const res = editando ? await api.panelActualizar(form.id, d) : await api.panelCrear(d);
      ok(res.mensaje);
      modoCrear();
      await cargar();
    } catch (err) { error(err.message); }
  }

  const sesion = 'Sesión: ' + usuario.nombre + ' (' + usuario.rol +
    (usuario.turno ? ', turno ' + TURNOS[usuario.turno] : '') + ')' +
    (puedeEditar ? '' : ' · Fuera de tu turno: solo lectura. Ahora es el turno ' + TURNOS[turnoAhora] + '.');

  return (
    <Plantilla titulo="Panel" clase="pag-panel">
      <h1>Panel de gestión</h1>
      <p>{sesion}</p>
      <form ref={formRef} className="caja" noValidate onSubmit={guardar}>
        <h2>{editando ? 'Editar reporte ' + (filas.find((x) => x.id === form.id)?.codigo_seguimiento ?? '') : 'Nuevo reporte'}</h2>
        <fieldset disabled={!puedeEditar} style={{ border: 0, padding: 0, margin: 0 }}>
          <div className="fila">
            <div>
              <label htmlFor="nombre_vecino">Nombre del vecino</label>
              <input id="nombre_vecino" name="nombre_vecino" type="text" required value={form.nombre_vecino} onChange={cambiar} />
              <label htmlFor="direccion">Dirección</label>
              <input id="direccion" name="direccion" type="text" required value={form.direccion} onChange={cambiar} />
              <label htmlFor="imagen_url">Enlace de foto (opcional)</label>
              <input id="imagen_url" name="imagen_url" type="url" value={form.imagen_url} onChange={cambiar} />
            </div>
            <div>
              <label htmlFor="descripcion">Descripción</label>
              <textarea id="descripcion" name="descripcion" required value={form.descripcion} onChange={cambiar} />
              <label htmlFor="estado">Estado</label>
              {/* Un reporte nuevo siempre nace "registrado" */}
              <select id="estado" name="estado" value={form.estado} onChange={cambiar} disabled={!editando}>
                <option>registrado</option>
                <option>atendido</option>
                <option>rechazado</option>
              </select>
            </div>
          </div>
          <button className="btn" type="submit">{editando ? 'Guardar cambios' : 'Crear reporte'}</button>{' '}
          {editando && <button className="btn" type="button" onClick={modoCrear}>Cancelar edición</button>}
        </fieldset>
        <Mensajes mensaje={mensaje} />
      </form>

      <section className="caja">
        <h2>Todos los reportes</h2>
        <div className="tabla">
          <table>
            <thead>
              <tr><th>Código</th><th>Vecino</th><th>Dirección</th><th>Descripción</th><th>Estado</th><th>Pago</th><th>Acciones</th></tr>
            </thead>
            <tbody>
              {filas.map((r) => (
                <tr key={r.id}>
                  <td>{r.codigo_seguimiento}</td>
                  <td>{r.nombre_vecino}</td>
                  <td>{r.direccion}</td>
                  <td>{r.descripcion}</td>
                  <td><Estado valor={r.estado} /></td>
                  <td><Estado valor={r.estado_pago} />{r.canal_pago ? ' · ' + r.canal_pago : ''}</td>
                  <td>
                    <button type="button" onClick={() => editar(r)} disabled={!puedeEditar}>Editar</button>
                    <button type="button" className="borrar" onClick={() => eliminar(r)} disabled={!puedeEditar}>Eliminar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </Plantilla>
  );
}
