# AguaViva Huancayo — React + Express + Neon

Sistema de reportes de fugas de agua con pagos en línea y módulo de caja.
Migrado de HTML/CSS/JS puro a una arquitectura **frontend + backend**:

| Parte | Tecnología | Dónde se publica |
|---|---|---|
| Frontend | React 18 + Vite + React Router | Vercel |
| Backend (API REST) | Node.js + Express | Render |
| Base de datos | PostgreSQL en Neon | Neon |

```
AguaViva-React/
├── frontend/                 ← React (Vercel)
│   ├── src/
│   │   ├── pages/            Inicio, Login, Registro, Consulta, Actualizar, Pago, Comprobante, Panel, Caja
│   │   ├── components/       Plantilla (header/footer), RutaProtegida, Mensajes
│   │   ├── context/          AuthContext (sesión compartida)
│   │   ├── utils/api.js      ★ comunicación con el backend (VITE_API_URL)
│   │   └── css/index.css     estilos (tema agua neón)
│   ├── vercel.json
│   └── .env.example
└── backend/                  ← Express (Render)
    ├── src/
    │   ├── server.js         ★ CORS, rutas y arranque
    │   ├── config/db.js      conexión a Neon (DATABASE_URL)
    │   ├── routes/           auth, reportes, pagos, panel, caja
    │   ├── controllers/      lógica y consultas SQL
    │   ├── middleware/       autenticación por token y manejo de errores
    │   └── utils/            tarifario, validaciones, token
    └── .env.example
```

## Cómo se comunica el frontend con el backend

1. **El frontend sabe dónde está el backend** por la variable de entorno `VITE_API_URL`
   (en Vercel apunta a la URL de Render; en local, a `http://localhost:3001`).
2. **Todas las peticiones pasan por `frontend/src/utils/api.js`**, que usa `fetch`, envía JSON
   y agrega el token de sesión en el header `Authorization: Bearer <token>`.
3. **El backend acepta solo al frontend autorizado** con CORS: la variable `CORS_ORIGIN` de Render
   contiene la URL de Vercel (`backend/src/server.js`).
4. **El backend valida el token y el rol** (`middleware/auth.js`) y recién ahí consulta Neon.
5. **La contraseña de la base de datos solo existe en el backend** (`DATABASE_URL`). Antes estaba
   dentro del JavaScript del navegador; ahora el navegador nunca habla directo con Neon.

```
Navegador (React, Vercel) ──fetch + token──▶ API Express (Render) ──SQL──▶ Neon PostgreSQL
```

## Rutas de la API

| Método | Ruta | Quién |
|---|---|---|
| GET | `/api/health` | público (estado de la BD) |
| POST | `/api/auth/registro`, `/api/auth/login` | público |
| GET | `/api/reportes/mios`, `/api/reportes/pendientes`, `/api/reportes/:id` | cliente |
| POST / PUT | `/api/reportes`, `/api/reportes/:id` | cliente |
| POST | `/api/pagos/tarjeta`, `/api/pagos/billetera` | cliente |
| GET | `/api/pagos/comprobante/:op` | con sesión |
| GET / POST / PUT / DELETE | `/api/panel/reportes[/:id]` | administrador, empleado |
| GET / POST / PUT | `/api/caja/pendientes`, `/api/caja/cobros`, `/api/caja/en-linea`, `/api/caja/pagos/:id/verificar`, `/api/caja/resumen` | cajero, administrador |

## Ejecutar en tu computadora

Necesitas Node.js 20 o superior.

```bash
# 1) Backend
cd backend
cp .env.example .env        # y pega tu DATABASE_URL de Neon
npm install
npm run dev                 # http://localhost:3001

# 2) Frontend (otra terminal)
cd frontend
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

La base de datos es la misma de Neon que ya usaba el proyecto (tablas `usuarios`, `reportes_fuga`,
`pagos`, `banco_cuentas`, `banco_tarjetas`, `billeteras`). Usuarios y tarjetas de prueba en
[CREDENCIALES.md](CREDENCIALES.md).

## Publicar

**1. Backend en Render** → New → Web Service → conecta este repositorio
- Root Directory: `backend` · Build Command: `npm install` · Start Command: `npm start`
- Environment: `DATABASE_URL` (Neon), `JWT_SECRET` (una frase cualquiera), `CORS_ORIGIN` (URL de Vercel, se completa en el paso 3)

**2. Frontend en Vercel** → Add New → Project → importa este repositorio
- Root Directory: `frontend` (Vercel detecta Vite)
- Environment Variables: `VITE_API_URL` = URL de Render (por ejemplo `https://aguaviva-api.onrender.com`)

**3.** Copia la URL final de Vercel en `CORS_ORIGIN` de Render y guarda (Render se reinicia solo).

> Si cambias `VITE_API_URL` en Vercel, haz **Redeploy**: Vite la incrusta al compilar.
> El plan gratis de Render se duerme tras unos minutos sin uso; la primera petición puede tardar ~1 minuto.
