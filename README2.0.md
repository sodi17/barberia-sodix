# Barbería Sodix — Guía Rápida sin Docker

Esta guía te permite levantar **Barbería Sodix** directamente en tu PC o servidor **sin instalar Docker**.  
Docker en este proyecto solo se usaba para PostgreSQL; todo lo demás ya corre directo con Node.js y `pnpm`.

---

## 1. ¿Qué necesitas instalar?

1. **Node.js 24 LTS** (o `>= 22.18.0`) — [nodejs.org](https://nodejs.org/)
2. **pnpm** (ejecuta esto en tu terminal después de instalar Node):
   ```bash
   corepack enable
   corepack prepare pnpm@latest --activate
   ```
3. **PostgreSQL 16**:
   - **Windows:** descarga el instalador desde [enterprisedb.com](https://www.enterprisedb.com/downloads/postgres-postgresql-downloads) (deja el puerto `5432` y anota la contraseña que elijas para `postgres`).
   - **Mac:** `brew install postgresql@16 && brew services start postgresql@16`
   - **Ubuntu/Debian:** `sudo apt update && sudo apt install -y postgresql-16`
4. **Git**

---

## 2. Instalación en 5 pasos

### Paso 1: Crea la base de datos `barberia_sodix`
Abre **pgAdmin 4** (viene con PostgreSQL en Windows), entra a **Databases → Create → Database...** y crea una base llamada `barberia_sodix`.

*(Si prefieres terminal, abre `psql` y ejecuta:)*
```sql
CREATE DATABASE barberia_sodix;
```

### Paso 2: Descarga el proyecto e instala librerías
```bash
git clone <URL_DEL_REPOSITORIO>
cd Barberia_sodix
pnpm install
```

### Paso 3: Crea tu archivo `.env`
Copia el archivo de ejemplo en la raíz:
```bash
# Windows (PowerShell)
copy .env.example .env

# Linux / Mac
cp .env.example .env
```

Abre `.env` y pon tu contraseña de PostgreSQL en `DATABASE_URL`:
```env
DATABASE_URL=postgresql://postgres:TU_CONTRASEÑA@localhost:5432/barberia_sodix?schema=public
```
*(Si quieres saber qué poner en el resto del `.env`, revisa las secciones de abajo.)*

### Paso 4: Crea las tablas y el usuario administrador
```bash
pnpm --filter @barberia-sodix/shared build
pnpm --filter backend db:migrate
```

### Paso 5: Arranca el sistema
Abre **dos terminales** en la carpeta del proyecto:
```bash
# Terminal 1 - Backend (http://localhost:3000/api)
pnpm start:backend

# Terminal 2 - Frontend (http://localhost:5173)
pnpm start:frontend
```
¡Listo! Entra a `http://localhost:5173` en tu navegador.

---

## 3. Si tienes tu propio dominio (ej. `https://mibarberia.com`)

Si vas a publicar el proyecto con un dominio propio en lugar de `localhost`, solo debes actualizar estas variables y paneles externos:

### A. Cambios en tu archivo `.env`

Cambia `http://localhost:5173` y `http://localhost:3000` por tu dominio (siempre con `https://` y **sin** barra `/` al final en `FRONTEND_URL`):

```env
# 1. URL principal de tu web (controla CORS, enlaces en correos y redirecciones)
FRONTEND_URL=https://mibarberia.com

# 2. Callback de Google Login (tu dominio + /api/auth/google/callback)
GOOGLE_CALLBACK_URL=https://mibarberia.com/api/auth/google/callback
```

### B. Cambios en Google Cloud Console (Login con Google)
En las credenciales OAuth 2.0 de tu proyecto en [Google Cloud Console](https://console.cloud.google.com/):
- **Orígenes de JavaScript autorizados:** agrega `https://mibarberia.com`
- **URIs de redirección autorizadas:** agrega `https://mibarberia.com/api/auth/google/callback`

### C. Cambios en Culqi (si pasas a pagos reales)
- Cambia las llaves de prueba (`pk_test_...` / `sk_test_...`) por tus llaves de producción (`pk_live_...` / `sk_live_...`) en `CULQI_PUBLIC_KEY`, `VITE_CULQI_PUBLIC_KEY` y `CULQI_SECRET_KEY`.
- Actualiza la URL del Webhook en el panel de Culqi para que apunte a `https://mibarberia.com/api/...` en lugar de localhost o ngrok.

### D. Cómo conectar el dominio al servidor (Reverse Proxy)
Para que el login con cookies `httpOnly`, el CORS y las rutas `/api` funcionen con un solo dominio:
- Configura **Nginx**, **Caddy** o **Cloudflare** con SSL (`https://`) para que:
  - Todas las rutas `/api/*` se envíen al backend (`http://localhost:3000`).
  - Todo el resto (`/`) cargue el frontend compilado (`apps/frontend/dist`) o apunte al servidor frontend.

---

## 4. Guía rápida de todas las variables del `.env`

| Grupo | Variable | Qué poner |
|---|---|---|
| **Base de datos** | `DATABASE_URL` | `postgresql://postgres:TU_CONTRASEÑA@localhost:5432/barberia_sodix?schema=public` |
| **Seguridad** | `JWT_SECRET` | Texto largo aleatorio (mínimo 32 caracteres). |
| **Dominio / Web** | `FRONTEND_URL` | En local: `http://localhost:5173`. Con dominio: `https://mibarberia.com`. |
| **Admin inicial** | `ADMIN_INICIAL_EMAIL` | Correo del primer administrador (se crea al correr `db:migrate`). |
| | `ADMIN_INICIAL_TELEFONO` | Teléfono único del admin (ej. `999999999`). |
| | `ADMIN_INICIAL_PASSWORD` | Contraseña para entrar como admin la primera vez. |
| **Culqi (Pagos)** | `CULQI_PUBLIC_KEY` | Llave pública de Culqi (`pk_test_...` o `pk_live_...`). |
| | `VITE_CULQI_PUBLIC_KEY` | **La misma** llave pública de arriba (la usa el frontend). |
| | `CULQI_SECRET_KEY` | Llave privada de Culqi (`sk_test_...` o `sk_live_...`). |
| | `CULQI_WEBHOOK_USERNAME` | Usuario del webhook configurado en Culqi. |
| | `CULQI_WEBHOOK_PASSWORD` | Contraseña del webhook configurado en Culqi. |
| | `CULQI_WEBHOOK_SECRET` | Secreto de firma del webhook (`whsec_...`). |
| **Google Login** | `GOOGLE_CLIENT_ID` | ID de cliente OAuth de Google Cloud. |
| | `GOOGLE_CLIENT_SECRET` | Secreto de cliente OAuth de Google Cloud. |
| | `GOOGLE_CALLBACK_URL` | En local: `http://localhost:3000/api/auth/google/callback`. Con dominio: `https://mibarberia.com/api/auth/google/callback`. |
| **Correos (SMTP)** | `SMTP_HOST` | Ej. `smtp.gmail.com`. |
| | `SMTP_PORT` | `465` (SSL) o `587` (TLS). |
| | `SMTP_SECURE` | `true` si usas puerto `465`, `false` si usas `587`. |
| | `SMTP_USER` | Correo remitente (ej. `tucorreo@gmail.com`). |
| | `SMTP_PASS` | En Gmail, usa una **Contraseña de aplicación** de 16 letras (no tu clave normal). |
| | `EMAIL_FROM` | Nombre visible, ej. `"Barbería Sodix <tucorreo@gmail.com>"`. |

---

## 5. Problemas comunes

- **Error `ECONNREFUSED 127.0.0.1:5432`:** PostgreSQL está apagado. En Windows abre **Servicios** (`services.msc`) y dale **Iniciar** a `postgresql-x64-16`.
- **Error `password authentication failed`:** la contraseña en `DATABASE_URL` no coincide con la que pusiste al instalar PostgreSQL.
- **Error `database "barberia_sodix" does not exist`:** te faltó el **Paso 1** (crear la base de datos en pgAdmin o `psql`).
- **Error de CORS o Google Login con dominio propio:** revisa que `FRONTEND_URL` y `GOOGLE_CALLBACK_URL` tengan exactamente tu dominio con `https://` y sin `/` al final.
