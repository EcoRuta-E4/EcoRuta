# Despliegue de EcoRuta (ECO-15)

| Parte | Proveedor | URL |
|---|---|---|
| Frontend (React + Vite) | Netlify, proyecto `ecoruta-buenaventura` | https://ecoruta-buenaventura.netlify.app |
| Backend (Node + Express) | Render, servicio web `ecoruta-api` (plan gratuito, Virginia) | https://ecoruta-api-1aju.onrender.com |
| Base de datos | Neon, proyecto `ecoruta` (rama por defecto, AWS us-east-1) | (solo en las variables de Render) |

Revisar que el backend esté vivo: `GET https://ecoruta-api-1aju.onrender.com/api/health`.

## Backend en Render
- Repositorio `EcoRuta-E4/EcoRuta`, rama **main**, despliegue automático con cada merge a `main` (desde el release `semana-3`).
- Build: `cd backend && npm ci --omit=dev` · Start: `cd backend && npm start`.
- Variables de entorno (se guardan **solo en Render**, nunca en GitHub):
  `DATABASE_URL` (cadena de Neon con pooler), `JWT_SECRET`, `JWT_EXPIRES_IN=8h`,
  `NODE_ENV=production`, `FRONTEND_URL=https://ecoruta-buenaventura.netlify.app`,
  `POSICIONES_TOKEN`, `NODE_VERSION=22`.
- Con `NODE_ENV=production`, CORS solo acepta los orígenes de `FRONTEND_URL` (ver `backend/src/app.js`).
- El plan gratuito se duerme tras 15 min sin uso: la primera petición puede tardar unos 50 s.

## Frontend en Netlify
- Enlazado al repositorio `EcoRuta-E4/EcoRuta`, rama de producción **main**: publica solo con cada merge a `main`.
- Configuración en `netlify.toml` (raíz del repo): base `frontend`, comando `npm run build`, publica `dist`.
- `VITE_API_URL` apunta al backend de Render. No es un secreto: el navegador la ve.
- La redirección `/* → /index.html` permite recargar rutas como `/dashboard` (igual que `frontend/public/_redirects`).

## Base de datos en Neon
Se preparó desde una base vacía, con la conexión directa (sin `-pooler`):
```bash
cd backend
npm run migrate up      # 15 migraciones
npm run seed            # geografía, datos de prueba y puntos de recolección
npm run crear-admin     # administrador inicial (correo y contraseña del .env local)
```
La contraseña del administrador de producción **no** es la de `.env.example`. La entrega el líder por un canal privado.

## Pruebas hechas en producción (6 dic 2026)
- `GET /api/health` → 200.
- Preflight CORS desde `https://ecoruta-buenaventura.netlify.app` → `access-control-allow-origin` correcto.
- `POST /api/auth/login` con el admin → 200 y token.
- `GET /api/admin/vehiculos`, `conductores`, `barrios`, `rutas`, `barrios/1/puntos`, `dashboard-resumen` → 200 (el dashboard devuelve totales reales de la base).
- `GET /api/admin/vehiculos` sin token → 401.
