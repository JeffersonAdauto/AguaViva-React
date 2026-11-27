// src/utils/reporte.js (mismas reglas en frontend y backend)
// Limpia y valida los datos del formulario "Reporte de fuga".

export function normalizarReporte(d = {}) {
  return {
    nombre_vecino: String(d.nombre_vecino ?? '').trim(),
    direccion: String(d.direccion ?? '').trim(),
    descripcion: String(d.descripcion ?? '').trim(),
    imagen_url: String(d.imagen_url ?? '').trim() || null,
    diametro_pulg: d.diametro_pulg,
    zona: d.zona,
    estado: d.estado,
  };
}

export function validarReporte(d) {
  if (d.nombre_vecino.length < 3) return 'Escribe tu nombre (mínimo 3 letras).';
  if (d.direccion.length < 5) return 'Escribe la dirección de la fuga (mínimo 5 caracteres).';
  if (d.descripcion.length < 10) return 'Describe la fuga con al menos 10 caracteres.';
  if (d.imagen_url && !/^https?:\/\//i.test(d.imagen_url)) return 'El enlace de la foto debe empezar con http:// o https://';
  return null;
}

// Diámetro y zona solo los llena el cliente (registro y actualizar)
export function validarDiametroYZona(d) {
  const diametro = Number(d.diametro_pulg);
  if (!(diametro > 0 && diametro <= 48)) return 'Indica un diámetro mayor que 0 (máximo 48").';
  if (!['urbana', 'rural'].includes(d.zona)) return 'Elige una zona válida.';
  return null;
}
