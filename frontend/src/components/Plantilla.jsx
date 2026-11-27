// src/components/Plantilla.jsx
// Estructura común de todas las páginas: encabezado + <main> + pie de página
import { useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function enlacesSegunRol(usuario) {
  if (!usuario) return [['/', 'Inicio'], ['/registro', 'Reportar fuga'], ['/consulta', 'Mis reportes'], ['/panel', 'Panel']];
  switch (usuario.rol) {
    case 'cliente': return [['/', 'Inicio'], ['/registro', 'Reportar fuga'], ['/consulta', 'Mis reportes'], ['/pago', 'Pagar']];
    case 'administrador': return [['/', 'Inicio'], ['/panel', 'Panel'], ['/caja', 'Caja']];
    case 'empleado': return [['/', 'Inicio'], ['/panel', 'Panel']];
    case 'cajero': return [['/caja', 'Caja']];
    default: return [['/', 'Inicio']];
  }
}

const claseActiva = ({ isActive }) => (isActive ? 'activo' : undefined);

function Encabezado() {
  const { usuario, cerrarSesion } = useAuth();
  const navigate = useNavigate();

  function salir(e) {
    e.preventDefault();
    cerrarSesion();
    navigate('/login');
  }

  return (
    <header>
      <div className="marca">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2C12 2 5 10 5 15a7 7 0 0 0 14 0c0-5-7-13-7-13z" fill="currentColor" />
        </svg>
        <span>AguaViva Huancayo</span>
      </div>
      <nav>
        {enlacesSegunRol(usuario).map(([ruta, texto]) => (
          <NavLink key={ruta} to={ruta} end className={claseActiva}>{texto}</NavLink>
        ))}
        {usuario?.rol === 'cajero' && <span className="usuario-nav">{usuario.nombre}</span>}
        {usuario
          ? <a href="/login" onClick={salir}>Cerrar sesión</a>
          : <NavLink to="/login" className={claseActiva}>Ingresar</NavLink>}
      </nav>
    </header>
  );
}

export default function Plantilla({ titulo, clase, children }) {
  useEffect(() => { document.title = `${titulo} · AguaViva Huancayo`; }, [titulo]);
  return (
    <>
      <Encabezado />
      <main className={clase}>{children}</main>
      <footer>AguaViva Huancayo · Diseño Web NRC 30239 · Jefferson Adauto Asmat</footer>
    </>
  );
}
