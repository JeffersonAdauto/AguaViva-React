// src/utils/sesion.js
// La sesión (usuario + token firmado por el backend) se guarda en sessionStorage:
// se borra sola al cerrar la pestaña.
const CLAVE = 'aguaviva_sesion';

export function leerSesion() {
  try { return JSON.parse(sessionStorage.getItem(CLAVE) || 'null'); }
  catch { return null; }
}
export const guardarSesion = (sesion) => sessionStorage.setItem(CLAVE, JSON.stringify(sesion));
export const borrarSesion = () => sessionStorage.removeItem(CLAVE);

// Página de inicio de cada perfil después de iniciar sesión
export function rutaInicioSegunRol(rol) {
  const rutas = { cliente: '/registro', administrador: '/panel', empleado: '/panel', cajero: '/caja' };
  return rutas[rol] ?? '/';
}
