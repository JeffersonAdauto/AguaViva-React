// ============================================================
// src/config/db.js — Conexión a Neon PostgreSQL
// La cadena de conexión ahora vive en el archivo .env del
// servidor (variable DATABASE_URL) y ya NO está en el frontend.
// ============================================================
import { neon } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) {
  throw new Error('Falta DATABASE_URL en el archivo .env (cadena de conexión de Neon).');
}

// sql`...` ejecuta una consulta; sql.transaction([...]) ejecuta varias en bloque (todo o nada)
export const sql = neon(process.env.DATABASE_URL);
