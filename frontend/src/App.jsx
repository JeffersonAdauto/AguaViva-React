// ============================================================
// src/App.jsx — Rutas de la aplicación (React Router)
// Cada antigua página .html ahora es un componente en src/pages
// ============================================================
import { Routes, Route, Navigate } from 'react-router-dom';
import RutaProtegida from './components/RutaProtegida.jsx';
import Inicio from './pages/Inicio.jsx';
import Login from './pages/Login.jsx';
import Registro from './pages/Registro.jsx';
import Consulta from './pages/Consulta.jsx';
import Actualizar from './pages/Actualizar.jsx';
import Pago from './pages/Pago.jsx';
import Comprobante from './pages/Comprobante.jsx';
import Panel from './pages/Panel.jsx';
import Caja from './pages/Caja.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Inicio />} />
      <Route path="/login" element={<Login />} />

      {/* Cliente */}
      <Route path="/registro" element={<RutaProtegida roles={['cliente']}><Registro /></RutaProtegida>} />
      <Route path="/consulta" element={<RutaProtegida roles={['cliente']}><Consulta /></RutaProtegida>} />
      <Route path="/actualizar/:id" element={<RutaProtegida roles={['cliente']}><Actualizar /></RutaProtegida>} />
      <Route path="/pago" element={<RutaProtegida roles={['cliente']}><Pago /></RutaProtegida>} />

      {/* Cualquier usuario con sesión (el backend revisa que sea suyo) */}
      <Route path="/comprobante/:op" element={<RutaProtegida><Comprobante /></RutaProtegida>} />

      {/* Personal */}
      <Route path="/panel" element={<RutaProtegida roles={['administrador', 'empleado']}><Panel /></RutaProtegida>} />
      <Route path="/caja" element={<RutaProtegida roles={['cajero', 'administrador']}><Caja /></RutaProtegida>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
