// src/components/RutaProtegida.jsx
// Reemplaza a exigirSesion() / exigirRol() de la versión HTML:
// sin sesión → /login ; con un rol no permitido → su página de inicio
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { rutaInicioSegunRol } from '../utils/sesion.js';

export default function RutaProtegida({ roles, children }) {
  const { usuario } = useAuth();
  const location = useLocation();

  if (!usuario) {
    return <Navigate to="/login" replace state={{ desde: location.pathname + location.search }} />;
  }
  if (roles && !roles.includes(usuario.rol)) {
    return <Navigate to={rutaInicioSegunRol(usuario.rol)} replace />;
  }
  return children;
}
