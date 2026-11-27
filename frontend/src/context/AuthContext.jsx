// ============================================================
// src/context/AuthContext.jsx — Sesión compartida por toda la app
// Cualquier componente puede usar: const { usuario, iniciarSesion, cerrarSesion } = useAuth();
// ============================================================
import { createContext, useContext, useState } from 'react';
import { api } from '../utils/api.js';
import { leerSesion, guardarSesion, borrarSesion } from '../utils/sesion.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => leerSesion()?.usuario ?? null);

  async function iniciarSesion(correo, contrasena) {
    const { usuario, token } = await api.login({ correo, contrasena });
    guardarSesion({ usuario, token });
    setUsuario(usuario);
    return usuario;
  }

  function cerrarSesion() {
    borrarSesion();
    setUsuario(null);
  }

  return (
    <AuthContext.Provider value={{ usuario, iniciarSesion, cerrarSesion }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
