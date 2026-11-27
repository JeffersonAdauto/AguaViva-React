// ============================================================
// src/utils/token.js — Token de sesión firmado (formato JWT HS256)
// Al iniciar sesión el backend firma un token con JWT_SECRET.
// El frontend lo envía en cada petición (Authorization: Bearer ...)
// y el backend comprueba la firma: nadie puede inventarse un rol.
// ============================================================
import crypto from 'node:crypto';

const secreto = () => process.env.JWT_SECRET || 'secreto-solo-para-desarrollo';
const aBase64Url = (texto) => Buffer.from(texto).toString('base64url');
const firmar = (contenido) => crypto.createHmac('sha256', secreto()).update(contenido).digest('base64url');

export function firmarToken(datos, horas = 8) {
  const cabecera = aBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const cuerpo = aBase64Url(JSON.stringify({ ...datos, exp: Math.floor(Date.now() / 1000) + horas * 3600 }));
  return `${cabecera}.${cuerpo}.${firmar(`${cabecera}.${cuerpo}`)}`;
}

// Devuelve los datos del token si la firma es válida y no venció; si no, null
export function verificarToken(token) {
  const [cabecera, cuerpo, firma] = String(token ?? '').split('.');
  if (!cabecera || !cuerpo || !firma) return null;
  const esperada = Buffer.from(firmar(`${cabecera}.${cuerpo}`));
  const recibida = Buffer.from(firma);
  if (esperada.length !== recibida.length || !crypto.timingSafeEqual(esperada, recibida)) return null;
  try {
    const datos = JSON.parse(Buffer.from(cuerpo, 'base64url').toString('utf8'));
    if (!datos.exp || datos.exp < Date.now() / 1000) return null;
    return datos;
  } catch {
    return null;
  }
}
