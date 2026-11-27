// src/pages/Registro.jsx (antes: registro.html + js/registro/registro.js)
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Plantilla from '../components/Plantilla.jsx';
import { Mensajes, useMensajes } from '../components/Mensajes.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../utils/api.js';
import { calcularMontoServicio, formatearSoles } from '../utils/tarifario.js';
import { normalizarReporte, validarReporte, validarDiametroYZona } from '../utils/reporte.js';

export default function Registro() {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const { mensaje, error } = useMensajes();
  const [enviando, setEnviando] = useState(false);
  const [datos, setDatos] = useState({
    nombre_vecino: usuario.nombre, direccion: '', descripcion: '', imagen_url: '', diametro_pulg: '0.5', zona: 'urbana'
  });

  const cambiar = (e) => setDatos({ ...datos, [e.target.name]: e.target.value });
  // Cotizador en vivo: React vuelve a calcular el monto en cada cambio del estado
  const monto = calcularMontoServicio(datos);

  async function enviar(e) {
    e.preventDefault();
    const d = normalizarReporte(datos);
    const problema = validarReporte(d) || validarDiametroYZona(d);
    if (problema) return error(problema);
    setEnviando(true);
    try {
      const { id } = await api.crearReporte(d);
      navigate(`/pago?id=${id}`);
    } catch (err) {
      error(err.message);
      setEnviando(false);
    }
  }

  return (
    <Plantilla titulo="Reportar fuga" clase="pag-registro">
      <h1>Reporte de fuga</h1>
      <form className="caja" noValidate onSubmit={enviar}>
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
        <fieldset>
          <legend>Zona</legend>
          <label><input type="radio" name="zona" value="urbana" checked={datos.zona === 'urbana'} onChange={cambiar} /> Urbana</label>
          <label><input type="radio" name="zona" value="rural" checked={datos.zona === 'rural'} onChange={cambiar} /> Rural (+ S/ 25.00)</label>
        </fieldset>
        <p>Tasa de inspección estimada: <output aria-live="polite">{formatearSoles(monto)}</output></p>
        <button className="btn" type="submit" disabled={enviando}>{enviando ? 'Guardando…' : 'Enviar reporte y pagar'}</button>
        <Mensajes mensaje={mensaje} />
      </form>
    </Plantilla>
  );
}
