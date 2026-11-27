// src/pages/Inicio.jsx (antes: index.html)
import { Link } from 'react-router-dom';
import Plantilla from '../components/Plantilla.jsx';

const TARJETAS = [
  { titulo: 'Reporte de fuga', texto: 'Registra la dirección y describe lo que ocurre.', ruta: '/registro', boton: 'Ir al formulario' },
  { titulo: 'Mis reportes', texto: 'Consulta el estado de los reportes que enviaste.', ruta: '/consulta', boton: 'Ver mis reportes' },
  { titulo: 'Panel de gestión', texto: 'Para el personal: administrar todos los reportes.', ruta: '/panel', boton: 'Entrar al panel' }
];

export default function Inicio() {
  return (
    <Plantilla titulo="Inicio" clase="pag-inicio">
      <section className="hero">
        <h1>Agua potable y alcantarillado para Huancayo</h1>
        <p>Si ves una fuga de agua en tu calle, repórtala aquí. Recibirás un código de seguimiento para saber cuándo
          fue atendida.</p>
        <Link className="btn" to="/registro">Reportar una fuga</Link>
      </section>
      <section className="tarjetas">
        {TARJETAS.map((t) => (
          <article className="tarjeta" key={t.ruta}>
            <h2>{t.titulo}</h2>
            <p>{t.texto}</p>
            <Link className="btn" to={t.ruta}>{t.boton}</Link>
          </article>
        ))}
      </section>
    </Plantilla>
  );
}
