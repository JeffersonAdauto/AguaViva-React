// src/components/Mensajes.jsx
// Mensajes de éxito (con la animación "pop") y de error.
import { useState } from 'react';

export function useMensajes() {
  const [mensaje, setMensaje] = useState({ tipo: null, texto: '', clave: 0 });
  const ok = (texto) => setMensaje((m) => ({ tipo: 'exito', texto, clave: m.clave + 1 }));
  const error = (texto) => setMensaje((m) => ({ tipo: 'error', texto, clave: m.clave + 1 }));
  const limpiar = () => setMensaje((m) => ({ ...m, tipo: null }));
  return { mensaje, ok, error, limpiar };
}

export function Mensajes({ mensaje }) {
  if (mensaje.tipo === 'exito') {
    // La "key" cambia en cada mensaje: React vuelve a crear el <p> y la animación se repite
    return <p key={mensaje.clave} className="exito" role="status">{mensaje.texto}</p>;
  }
  if (mensaje.tipo === 'error') return <p className="error" role="alert">{mensaje.texto}</p>;
  return null;
}

// Etiqueta de estado con color (registrado, atendido, pendiente, pagado...)
export function Estado({ valor }) {
  return <span className="estado" data-estado={valor}>{valor}</span>;
}
