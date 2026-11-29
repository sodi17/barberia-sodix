# Barbería Sodix

Plataforma web para la gestión integral de reservas, agenda de barberos, pagos en línea y administración operativa de una barbería.

## Qué incluye el proyecto

- **Clientes:** catálogo público de servicios y barberos, registro/login tradicional o con Google, asistente de reservas en 4 pasos con disponibilidad en tiempo real, pago de abono o total en línea (tarjeta o Yape vía Culqi), reprogramación y cancelación con reembolso automático o penalización configurable.
- **Barberos:** panel de agenda (día, semana y mes), notificaciones de nuevas citas, marcado de citas como completadas o no-show, bloqueo de horarios propios y edición de perfil profesional.
- **Administradores:** calendario maestro de todo el local, gestión de reservas (incluyendo reservas manuales y reasignación de barberos), CRUD de servicios, gestión de empleados y horarios laborales, directorio de clientes, feriados/excepciones, reportes de ocupación/ingresos y configuración global de reglas de negocio.

## Stack principal

Monorepo con **pnpm workspaces**:

- **Frontend (`apps/frontend`):** Vue 3, Vite, TypeScript, Pinia, Vue Router, Tailwind CSS, shadcn-vue, VeeValidate + Zod.
- **Backend (`apps/backend`):** NestJS 11, TypeScript, Kysely + `pg`, Argon2, JWT en cookies `httpOnly`, Passport (Google OAuth 2.0), Nodemailer, Culqi.
- **Compartido (`packages/shared`):** Tipos DTO y esquemas Zod compartidos entre frontend y backend.
- **Base de datos:** PostgreSQL 16 (levantado con Docker).

---

## Requisitos previos

Antes de clonar o correr el proyecto en una PC nueva, necesitas tener instalado:

1. **Node.js 24 LTS** (compatible desde `22.18.0` o `>=24.12.0`). Recomendado usar `nvm-windows` o `nvm`.
2. **pnpm**:
   ```bash
   corepack enable
   corepack prepare pnpm@latest --activate
   ```
3. **Docker Desktop** (para levantar PostgreSQL 16 sin instalarlo manualmente en el sistema).
4. **Git**.

---

## Instalación y puesta en marcha

### 1. Clonar el repositorio e instalar dependencias

```bash
git clone <URL_DEL_REPOSITORIO>
cd Barberia_sodix
pnpm install
```

### 2. Configurar variables de entorno

Copia el archivo de ejemplo en la raíz del proyecto:

```bash
# En Linux / macOS
cp .env.example .env

# En Windows (PowerShell)
copy .env.example .env
```

Edita `.env` siguiendo la guía de variables de la siguiente sección.

### 3. Levantar la base de datos y ejecutar migraciones

```bash
# Inicia el contenedor de PostgreSQL 16 en segundo plano
docker compose up -d

# Compila el paquete compartido
pnpm --filter @barberia-sodix/shared build

# Crea las tablas, restricciones e inserta el administrador inicial
pnpm --filter backend db:migrate
```

### 4. Iniciar el proyecto en desarrollo

Abre dos terminales en la raíz del proyecto:

```bash
# Terminal 1 - Backend (http://localhost:3000/api)
pnpm start:backend

# Terminal 2 - Frontend (http://localhost:5173)
pnpm start:frontend
```

El frontend usa el proxy de Vite para redirigir automáticamente todas las peticiones `/api` hacia `http://localhost:3000`.

---

## Guía de variables de entorno (`.env`)

Todas las variables se configuran en el archivo `.env` de la raíz.

### Base de datos y autenticación

| Variable | Qué poner | Ejemplo |
|---|---|---|
| `DATABASE_URL` | Cadena de conexión a PostgreSQL. Si usas el `docker-compose.yml` incluido, déjala con los valores por defecto. | `postgresql://postgres:postgrespassword@localhost:5432/barberia_sodix?schema=public` |
| `JWT_SECRET` | Cadena aleatoria larga (mínimo 32 caracteres) para firmar los tokens de sesión. | `mi_clave_secreta_super_larga_y_aleatoria_12345` |
| `FRONTEND_URL` | URL donde corre el frontend. Se usa para CORS y redirecciones de OAuth. | `http://localhost:5173` |

### Administrador inicial (seed automático en migración `011`)

Al correr `pnpm --filter backend db:migrate`, la migración `011` crea automáticamente el primer usuario con rol `ADMINISTRADOR` usando estas tres variables:

| Variable | Qué poner | Ejemplo |
|---|---|---|
| `ADMIN_INICIAL_EMAIL` | Correo con el que iniciarás sesión como administrador por primera vez. | `admin@barberia.com` |
| `ADMIN_INICIAL_TELEFONO` | Número de teléfono único para la cuenta admin. | `999999999` |
| `ADMIN_INICIAL_PASSWORD` | Contraseña inicial del administrador. | `PasswordSegura123!` |

### Pasarela de pagos (Culqi)

Necesitas una cuenta en [Culqi](https://culqi.com/) (puedes usar sus llaves de ambiente de pruebas/sandbox).

| Variable | Qué poner |
|---|---|
| `CULQI_PUBLIC_KEY` | Tu llave pública de Culqi (`pk_test_...` en pruebas o `pk_live_...` en producción). |
| `VITE_CULQI_PUBLIC_KEY` | La misma llave pública que `CULQI_PUBLIC_KEY` (expuesta al frontend por Vite). |
| `CULQI_SECRET_KEY` | Tu llave privada de Culqi (`sk_test_...` o `sk_live_...`). |
| `CULQI_WEBHOOK_USERNAME` | Usuario configurado en el panel de webhooks de Culqi (ej. `sodix_webhook`). |
| `CULQI_WEBHOOK_PASSWORD` | Contraseña configurada para el webhook de Culqi. |
| `CULQI_WEBHOOK_SECRET` | Secreto de firma de webhooks de Culqi (`whsec_...`). |

### Login con Google (OAuth 2.0)

Para habilitar el botón "Continuar con Google", crea credenciales OAuth 2.0 en [Google Cloud Console](https://console.cloud.google.com/) y agrega `http://localhost:3000/api/auth/google/callback` como URI de redirección autorizada.

| Variable | Qué poner |
|---|---|
| `GOOGLE_CLIENT_ID` | ID de cliente generado en Google Cloud (`...apps.googleusercontent.com`). |
| `GOOGLE_CLIENT_SECRET` | Secreto de cliente generado en Google Cloud. |
| `GOOGLE_CALLBACK_URL` | URL de callback del backend. En local: `http://localhost:3000/api/auth/google/callback`. |

### Correo transaccional (SMTP)

Se usa para enviar los correos de confirmación y cancelación de citas. Si usas Gmail, debes generar una "Contraseña de aplicación" de 16 caracteres (no tu contraseña normal).

| Variable | Qué poner | Ejemplo |
|---|---|---|
| `SMTP_HOST` | Servidor SMTP de tu proveedor de correo. | `smtp.gmail.com` |
| `SMTP_PORT` | Puerto SMTP (`465` para SSL, `587` para TLS). | `465` |
| `SMTP_SECURE` | `true` si usas puerto `465`, `false` si usas `587`. | `true` |
| `SMTP_USER` | Dirección de correo desde la que se enviarán los mensajes. | `tu_correo@gmail.com` |
| `SMTP_PASS` | Contraseña SMTP o contraseña de aplicación (16 caracteres en Gmail). | `abcd efgh ijkl mnop` |
| `EMAIL_FROM` | Nombre y correo visible para el cliente que recibe el email. | `"Barbería Sodix <tu_correo@gmail.com>"` |

---

## Comandos útiles

| Comando | Descripción |
|---|---|
| `pnpm test` | Ejecuta pruebas unitarias (Vitest) en todo el monorepo. |
| `pnpm test:e2e` | Ejecuta las pruebas end-to-end con Playwright. |
| `pnpm lint` | Ejecuta ESLint con autocorrección en todos los paquetes. |
| `pnpm format` | Formatea el código con Prettier. |
| `pnpm --filter backend db:rollback` | Revierte la última migración aplicada en PostgreSQL. |
| `pnpm db:clean` | Limpia los datos de prueba de la base de datos. |
| `pnpm start:backend:exposed` | Levanta el backend usando `.env.exposed` (útil para pruebas desde móvil o ngrok). |
| `pnpm start:frontend:exposed` | Levanta Vite escuchando en la red local (`--host`). |
| `pnpm ngrok` | Abre un túnel de ngrok hacia el puerto `5173`. |

---

## Documentación adicional

En la carpeta `docs/` se encuentran los manuales y especificaciones del proyecto:

- `docs/Manual_de_Usuario_Barberia_Sodix.docx`: guía detallada de uso para clientes, barberos y administradores.
- `docs/Manual_Tecnico_Barberia_Sodix.docx`: documentación de arquitectura, diagrama ER de la base de datos y configuración técnica.
- `docs/spec.md`, `docs/architecture.md`, `docs/database.md` y `docs/api.md`: especificaciones técnicas de referencia.
