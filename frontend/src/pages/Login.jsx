// src/pages/Login.jsx (antes: login.html + js/auth/login.js)
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Plantilla from '../components/Plantilla.jsx';
import { Mensajes, useMensajes } from '../components/Mensajes.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../utils/api.js';
import { rutaInicioSegunRol } from '../utils/sesion.js';

export default function Login() {
  const { iniciarSesion } = useAuth();
  const navigate = useNavigate();
  const desde = useLocation().state?.desde;
  const { mensaje, ok, error } = useMensajes();

  const [crear, setCrear] = useState(false);
  const [login, setLogin] = useState({ correo: '', clave: '' });
  const [cuenta, setCuenta] = useState({ nombre: '', correo: '', clave: '' });
  const [bd, setBd] = useState({ texto: 'Comprobando conexión con el backend…', ok: undefined });

  // Indicador de conexión: frontend → backend (Render) → Neon
  useEffect(() => {
    api.health()
      .then(() => setBd({ texto: 'Backend y base de datos Neon: conectados', ok: 'si' }))
      .catch((err) => setBd({ texto: 'Sin conexión. ' + err.message, ok: 'no' }));
  }, []);

  useEffect(() => { if (desde) error('Inicia sesión para entrar a esa página.'); }, [desde]); // eslint-disable-line react-hooks/exhaustive-deps

  async function entrar(e) {
    e.preventDefault();
    try {
      const usuario = await iniciarSesion(login.correo.trim(), login.clave);
      const destino = typeof desde === 'string' && desde.startsWith('/') && !desde.startsWith('//') ? desde : rutaInicioSegunRol(usuario.rol);
      navigate(destino, { replace: true });
    } catch (err) {
      error(err.message);
    }
  }

  async function crearCuenta(e) {
    e.preventDefault();
    if (cuenta.nombre.trim().length < 3) return error('Escribe tu nombre completo.');
    try {
      await api.registro({ nombre: cuenta.nombre.trim(), correo: cuenta.correo.trim(), contrasena: cuenta.clave });
      setCuenta({ nombre: '', correo: '', clave: '' });
      setCrear(false);
      ok('Cuenta creada. Ahora inicia sesión.');
    } catch (err) {
      error(err.message);
    }
  }

  return (
    <Plantilla titulo="Ingresar" clase="pag-login">
      <h1>Accede a tu cuenta</h1>
      <p className="estado-bd" data-ok={bd.ok}>{bd.texto}</p>
      <div className="caja">
        <div className="pestanas">
          <button type="button" className={crear ? '' : 'activa'} onClick={() => setCrear(false)}>Iniciar sesión</button>
          <button type="button" className={crear ? 'activa' : ''} onClick={() => setCrear(true)}>Crear cuenta</button>
        </div>

        {!crear ? (
          <form onSubmit={entrar}>
            <label htmlFor="l-correo">Correo</label>
            <input id="l-correo" type="email" required value={login.correo}
              onChange={(e) => setLogin({ ...login, correo: e.target.value })} />
            <label htmlFor="l-clave">Contraseña</label>
            <input id="l-clave" type="password" required value={login.clave}
              onChange={(e) => setLogin({ ...login, clave: e.target.value })} />
            <button className="btn" type="submit">Entrar</button>
          </form>
        ) : (
          <form onSubmit={crearCuenta}>
            <label htmlFor="c-nombre">Nombre completo</label>
            <input id="c-nombre" type="text" required value={cuenta.nombre}
              onChange={(e) => setCuenta({ ...cuenta, nombre: e.target.value })} />
            <label htmlFor="c-correo">Correo</label>
            <input id="c-correo" type="email" required value={cuenta.correo}
              onChange={(e) => setCuenta({ ...cuenta, correo: e.target.value })} />
            <label htmlFor="c-clave">Contraseña (mínimo 4 caracteres)</label>
            <input id="c-clave" type="password" minLength={4} required value={cuenta.clave}
              onChange={(e) => setCuenta({ ...cuenta, clave: e.target.value })} />
            <button className="btn" type="submit">Crear cuenta</button>
          </form>
        )}
        <Mensajes mensaje={mensaje} />
      </div>
    </Plantilla>
  );
}
