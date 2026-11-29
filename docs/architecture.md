# ARCHITECTURE — Cómo está construido

> **Estado:** Aprobado — Fuente única de verdad. **v3 — backend NestJS (reemplaza a Express de la v2), registrado en `decisions.md` como D-007. El frontend Vue SPA y el resto de v2 (D-006) siguen vigentes.**
> Igual que `spec.md`, cambia muy poco una vez aprobado. Si un agente necesita algo que no está aquí, se crea una entrada en `proposals.md`, no se decide por su cuenta.
> **Principio guía (sin cambios):** es una peluquería, no una fintech. Ante la duda entre la solución simple y la escalable/enterprise, se elige la simple.

---

## 1. Stack

| Capa | Tecnología |
|---|---|
| Runtime | Node.js 24.x LTS ("Krypton") — mínimo compatible 22.12 |
| Gestor de paquetes | pnpm, con **workspaces** (monorepo, ver §2) |
| Frontend | **Vue 3** (Composition API, `<script setup>`) + **Vite** — SPA, sin SSR |
| Backend | **NestJS** (corre sobre Express por debajo, vía `@nestjs/platform-express`) + TypeScript |
| Lenguaje | TypeScript (estricto, sin `any`) en ambos lados |
| Enrutamiento frontend | **Vue Router** |
| Estado frontend | **Pinia** |
| Formularios | **VeeValidate** + resolver de Zod (`@vee-validate/zod`) |
| Base de datos | PostgreSQL 16.x |
| Acceso a datos | Sin ORM. `pg` (node-postgres) + **Kysely**, inyectado como *provider* de Nest — sin cambios de fondo respecto a versiones anteriores |
| Validaciones | Zod, compartido entre frontend y backend vía `packages/shared`; en el backend se aplica con Pipes de Nest (`nestjs-zod`) |
| Autenticación | JWT propio (`@nestjs/jwt` + `argon2`), implementado como **Guards** de Nest — ver §1.5 |
| Estilos | Tailwind CSS |
| Componentes UI | shadcn-vue |
| Iconos | Lucide (`lucide-vue-next`) |
| Calendario | Componente compatible con Vue (a definir en `decisions.md` cuando se llegue a T-034 — ej. una librería ligera sobre `date-fns`, o un componente propio) |
| Testing | Vitest (unitario, backend y componentes Vue) + Playwright (e2e) |
| Calidad | ESLint + Prettier |
| Pagos | Culqi (con arquitectura modular `IPaymentGateway` para fácil intercambio) |

### 1.1 Por qué Culqi y Arquitectura Modular de Pagos (D-015)
Culqi es la pasarela principal por su soporte nativo en soles y simplicidad. El módulo `payments/` implementa el patrón **Adapter / Strategy** (`IPaymentGateway`), desacoplando la lógica de negocio (`PagosService`, `ReservasService`) de la pasarela concreta (`CulqiGatewayService`). Esto garantiza que cambiar o alternar a otra pasarela (como Mercado Pago o Stripe) en el futuro requiera cero modificaciones en el dominio de la aplicación.

### 1.2 Por qué Kysely y no Prisma, ni el ORM de Nest (TypeORM/Prisma vía `@nestjs/typeorm`)
Nest tiene integración oficial con TypeORM y Prisma, pero esta decisión ya estaba tomada independientemente del framework de backend (Kysely da SQL casi literal con chequeo de tipos, sin la capa adicional de un ORM completo) y se mantiene igual — Kysely se usa dentro de Nest como un *provider* inyectable más, no hay conflicto entre ambos.

### 1.3 Versiones fijadas: Node.js, pnpm y PostgreSQL (sin cambios)
Node 24.x LTS, pnpm (`decisions.md` D-001), PostgreSQL 16.x (`decisions.md` D-002).

### 1.4 Por qué NestJS y no Express plano (decisión reconsiderada, `decisions.md` D-007)
Se había elegido Express primero por simplicidad y por mayor representación en datos de entrenamiento de modelos de IA. Al revisar el proyecto real (8 Services de dominio, control de acceso por rol y por dueño del recurso en cada ruta, validación en cada entrada, pruebas unitarias por Service ya exigidas en `coding-standards.md`), se reconsideró:
- **Guards de Nest** encajan directo con el patrón de autorización que ya exigíamos a mano (rol + dueño del recurso) — un decorador reutilizable (`@UseGuards(RolesGuard)`) en vez de repetir middleware en cada ruta.
- **Inyección de dependencias** nativa hace mucho más simple lo que `coding-standards.md` §2 ya pedía (pruebas unitarias por Service con Repository "falso" inyectado), sin tener que armar esa parte a mano como en Express.
- **Pipes de validación** se integran directo con Zod (`nestjs-zod`), mismo patrón de validación en cada entrada, con menos código repetido por endpoint.
- Nest es de los frameworks de Node más documentados que existen, con una estructura de carpetas **impuesta por convención** (módulos/controllers/services) — a diferencia de Express, donde cada proyecto organiza las carpetas a su manera, lo cual es en sí mismo una fuente de inconsistencia para un agente de IA que tiene que inventar la estructura cada vez.
- El costo real, aceptado conscientemente: más ceremonia (decoradores, módulos, contenedor de DI) que Express plano.

### 1.5 Autenticación: JWT propio, implementado como Guard de Nest (no Passport)
Se sigue evitando Passport.js (aunque Nest lo soporta oficialmente vía `@nestjs/passport`) porque está pensado para múltiples estrategias/sesiones que este proyecto no usa (solo login con email/contraseña). En su lugar: `argon2` para hashear contraseñas (`coding-standards.md` §3.1) + `@nestjs/jwt` para emitir/verificar el token, aplicado mediante un `AuthGuard` propio + un `RolesGuard` que lee el rol requerido de un decorador personalizado (`@Roles('ADMINISTRADOR')`) en cada endpoint. El JWT se guarda en una cookie `httpOnly`/`secure`/`SameSite=Lax`, igual que en las versiones anteriores de este documento.

### 1.6 Por qué shadcn-vue (sin cambios, no depende del backend)
Mismo razonamiento que en v2: componentes copiados al proyecto, 100% Tailwind, sin sistema de theming propio que compita con los tokens de `ui.md`.

### 1.7 Monorepo con pnpm workspaces
```
package.json          (raíz, define el workspace)
pnpm-workspace.yaml
apps/
 ├── frontend/         (Vue + Vite)
 └── backend/          (NestJS)
packages/
 └── shared/           (tipos TypeScript y schemas Zod compartidos entre frontend y backend)
```
Un solo repositorio, no dos — evita que el agente tenga que mantener sincronizados a mano los mismos tipos/schemas en dos proyectos separados.

### 1.8 Passport, solo para OAuth (excepción puntual a D-006/D-007, ver `decisions.md` D-009)
Se había descartado `@nestjs/passport` para el login con email/contraseña, por traer complejidad de sesiones/estrategias que no hacía falta para un solo método de login (§1.5). Al agregar login con Google (F-43), esa razón deja de aplicar: implementar el flujo OAuth 2.0 completo a mano (redirección, validación del parámetro `state` contra CSRF, intercambio del código de autorización por un token con Google) es más riesgoso que usar `passport-google-oauth20`, que es el estándar del ecosistema para esto — es una excepción justificada, no una reversión general de la decisión sobre Passport. El JWT propio (§1.5) sigue siendo la sesión real de la app; Passport/Google solo se usa en el momento puntual de confirmar la identidad, después de eso todo sigue igual (mismo `AuthGuard`, mismo `RolesGuard`, misma cookie).

---

## 2. Arquitectura de carpetas

```
peluqueria/
 ├── package.json
 ├── pnpm-workspace.yaml
 ├── docker-compose.yml           (desarrollo — solo PostgreSQL)
 ├── docker-compose.prod.yml      (producción — Caddy + backend + PostgreSQL)
 │
 ├── apps/
 │   ├── frontend/
 │   │   ├── src/
 │   │   │   ├── components/
 │   │   │   ├── views/
 │   │   │   ├── router/
 │   │   │   ├── stores/          (Pinia)
 │   │   │   ├── lib/
 │   │   │   │   ├── api/         (cliente HTTP hacia el backend — un archivo por recurso)
 │   │   │   │   └── utils/
 │   │   │   └── App.vue
 │   │   ├── index.html
 │   │   └── vite.config.ts       (proxy a /api en desarrollo, ver §3.3)
 │   │
 │   └── backend/                 (estructura estándar de Nest, un módulo por dominio)
 │       ├── src/
 │       │   ├── main.ts          (arranque de Nest; en producción también sirve el build estático del frontend, ver §8)
 │       │   ├── app.module.ts    (módulo raíz, importa todos los módulos de dominio)
 │       │   │
 │       │   ├── auth/
 │       │   │   ├── auth.module.ts
 │       │   │   ├── auth.controller.ts
 │       │   │   ├── auth.service.ts
 │       │   │   ├── guards/          (AuthGuard, RolesGuard)
 │       │   │   └── decorators/      (@Roles(), @CurrentUser())
 │       │   │
 │       │   ├── reservas/            (mismo patrón se repite en pagos/, servicios/, empleados/, horarios/, reportes/, configuracion/)
 │       │   │   ├── reservas.module.ts
 │       │   │   ├── reservas.controller.ts   (equivalente a las rutas de `api.md`)
 │       │   │   ├── reservas.service.ts       (lógica de negocio — un Service por módulo, igual que antes)
 │       │   │   ├── reservas.repository.ts    (acceso a datos vía Kysely — un Repository por entidad, igual que antes)
 │       │   │   └── dto/                      (Zod schemas específicos de este módulo)
 │       │   │
 │       │   ├── payments/            (cliente de Mercado Pago, webhooks)
 │       │   └── database/
 │       │       ├── kysely.provider.ts   (Kysely como provider inyectable de Nest)
 │       │       ├── schema.ts             (tipos Kysely — sin cambios respecto a `database.md`)
 │       │       └── migrations/
 │       │
 │       └── test/                (pruebas e2e propias de Nest, además de las de `tests/e2e` del monorepo)
 │
 ├── packages/
 │   └── shared/
 │       └── src/
 │           ├── types/
 │           └── schemas/         (schemas Zod compartidos — fuente única de validación en ambos lados)
 │
 └── tests/
     └── e2e/                     (Playwright, corre contra frontend + backend levantados juntos)
```

---

## 3. Flujo de la aplicación

### 3.1 Flujo general
```
Navegador (Vue SPA) → fetch/axios → Nest Controller → Guard (rol + dueño del recurso)
                                          → Pipe (valida con Zod) → Service → Repository
                                          → Kysely → PostgreSQL
```
El Guard y el Pipe corren **antes** de que el Controller le pase el control al Service — la autorización y la validación nunca dependen de que el propio Service se acuerde de revisarlas (aunque, igual que antes, cada Service puede volver a validar la propiedad del recurso como segunda barrera — `coding-standards.md` §3.2 no cambia).

### 3.2 Flujo específico de pago (con Culqi y arquitectura modular)
```
1. El frontend Vue completa el wizard de reserva y hace
   POST /api/reservas → ReservasController → ReservasService crea la
   reserva en estado PENDIENTE_PAGO y bloquea el horario temporalmente (RN-06)
        ↓
2. El frontend genera el token de pago (tarjeta o Yape) con el Checkout
   de Culqi directo en el navegador — los datos de tarjeta NUNCA pasan
   por el backend (RN-16)
        ↓
3. El frontend envía el token a POST /api/pagos → PaymentsController
   → PaymentsService invoca IPaymentGateway (CulqiGatewayService) para procesar el cargo
        ↓
4a. Aprobado                          4b. Rechazado
    → reserva pasa a CONFIRMADA           → reserva se elimina/expira
    → se guarda id de transacción         → horario se libera
        ↓
5. Culqi también notifica el resultado vía webhook
   (POST /api/webhooks/culqi, sin Guard de sesión — se valida la firma
   de Culqi en su lugar) — fuente de verdad final
```

### 3.3 CORS y el proxy de desarrollo
En **desarrollo**, el frontend (`pnpm --filter frontend dev`, puerto 5173 de Vite) y el backend (`pnpm --filter backend start:dev`, puerto 3000 de Nest) corren como dos procesos separados. `vite.config.ts` define un proxy: toda petición a `/api/*` desde el frontend se redirige internamente al backend — el navegador solo ve un origen, nunca hace una petición cross-origin real.

En **producción**, Nest sirve el build estático de Vue (`apps/frontend/dist/`, vía `@nestjs/serve-static`) **y** expone `/api/*` desde el mismo proceso y puerto (ver §8). Mismo origen, cero configuración de CORS en ningún ambiente.

---

## 4. Convenciones (sin cambios de fondo)

- TypeScript estricto, sin `any`, en `apps/frontend`, `apps/backend` y `packages/shared`.
- Todo dato validado con Zod — en el backend, vía Pipes de Nest; el mismo schema de `packages/shared` valida también en el frontend antes de enviar el formulario.
- Un Service por módulo de dominio, un Repository por entidad, un Controller por módulo (nuevo respecto a versiones anteriores, es la capa que reemplaza a las Actions/rutas de SvelteKit y Express) — la estructura de carpetas de Nest ya impone esta separación, no hay que recordarla a mano.
- Nombres: español para conceptos de dominio, inglés para términos técnicos.
- Guards para autorización, Pipes para validación, Services para lógica de negocio — nunca lógica de negocio dentro de un Controller.

### 4.1 Regla específica de pagos (sin cambios)
El backend nunca recibe número de tarjeta completo, CVV ni fecha de expiración — solo el token que genera Culqi en el navegador.

---

## 5. Diseño UI
Ver `ui.md` — los tokens de color/tipografía (paleta vintage de barbería, D-003) no dependen del framework de backend en absoluto.

---

## 6. Variables de entorno necesarias

```
DATABASE_URL=            # cadena de conexión a PostgreSQL
JWT_SECRET=               # secreto para firmar los JWT de sesión
CULQI_PUBLIC_KEY=        # usada en el frontend para tokenizar
CULQI_SECRET_KEY=        # usada solo en el backend para cargar el pago
CULQI_WEBHOOK_SECRET=    # para validar la firma del webhook
GOOGLE_CLIENT_ID=        # login social, F-43 — de Google Cloud Console
GOOGLE_CLIENT_SECRET=    # login social, F-43 — nunca expuesta al frontend
GOOGLE_CALLBACK_URL=     # ej. https://tudominio.com/api/auth/google/callback (o localhost en dev)
ADMIN_INICIAL_EMAIL=     # solo se usa una vez, al correr la migración 011_seed_admin_inicial.ts (D-010)
ADMIN_INICIAL_TELEFONO=  # ídem — se puede quitar del .env después de correr esa migración
ADMIN_INICIAL_PASSWORD=  # ídem — nunca queda grabada en el código, solo se lee y se hashea al migrar
SMTP_HOST=               # host del servidor SMTP (ej. smtp.gmail.com)
SMTP_PORT=               # puerto SMTP (ej. 465 SSL o 587 TLS)
SMTP_SECURE=             # true para puerto 465 (SSL directo), false para otros
SMTP_USER=               # usuario o dirección de correo del remitente
SMTP_PASS=               # clave o contraseña de aplicación del proveedor
EMAIL_FROM=              # nombre y correo formateado del remitente (ej. "Barberia Sodix <correo@gmail.com>")
```

`CULQI_PUBLIC_KEY` es la única segura de exponer al frontend (vía variables de entorno de Vite, prefijo `VITE_`). El resto vive exclusivamente en `apps/backend`. `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` se obtienen creando un proyecto en Google Cloud Console y configurando la pantalla de consentimiento OAuth — es un paso manual de José, no algo que el agente pueda generar. Las 3 variables `ADMIN_INICIAL_*` son de uso único (ver `database.md` §8-bis y `decisions.md` D-010) — a diferencia de las demás, no necesitan quedar en el `.env` de forma permanente. Las variables `SMTP_*` y `EMAIL_FROM` alimentan el módulo de email transaccional (`EmailModule`), desacoplado con la interfaz `IEmailGateway` (D-011).

---

## 7. Qué NO incluye esta arquitectura (a propósito)

- ❌ Colas de mensajes, microservicios, cache distribuida.
- ❌ Múltiples proveedores de pago en paralelo.
- ❌ SSR/meta-framework para el frontend (Nuxt) — SPA simple, decisión explícita del usuario (`decisions.md` D-006). Costo aceptado: la landing pública pierde algo de SEO/velocidad de primera carga frente a lo que daba SvelteKit.
- ❌ Passport.js — Guards propios de Nest son suficientes para un solo método de login (§1.5).
- ❌ TypeORM/Prisma (los ORMs oficiales de Nest) — se mantiene Kysely (§1.2).
- ❌ Dos repositorios separados para frontend/backend — un solo monorepo (§1.7).
- ❌ Infraestructura multi-región o Kubernetes — un solo VPS con Docker Compose (§8) sigue siendo suficiente.

---

## 8. Despliegue en producción — Docker Compose (topología sin cambios de fondo, D-005 sigue vigente)

### 8.1 Topología
```
Internet → HTTPS → Caddy (único con puertos 80/443 publicados)
                      │  reverse_proxy interno (red de Docker)
                    NestJS (sirve el build estático de Vue + expone /api/*)
                      │  conexión interna (red de Docker)
                  PostgreSQL (volumen persistente, sin puertos publicados)
```

### 8.2 Cómo se construye el contenedor "app"
El `Dockerfile` multi-stage hace dos builds: `pnpm --filter frontend build` (genera `apps/frontend/dist/`) y `pnpm --filter backend build` (`nest build`, compila a `apps/backend/dist/`). La etapa final copia el `dist/` del frontend a la carpeta que Nest sirve como estáticos vía `@nestjs/serve-static`, junto con el backend compilado — un solo proceso Node, mismo contenedor.

### 8.3 Persistencia de datos, reinicio automático y endurecimiento del contenedor de la app
- **Volumen nombrado para PostgreSQL** (`postgres_data:/var/lib/postgresql/data` en `docker-compose.prod.yml`). Sin esto, cualquier reinicio o recreación del contenedor de Postgres **borra toda la base de datos** — reservas, pagos, clientes.
- **`restart: unless-stopped` en los tres servicios** (Caddy, app, Postgres). Sin esto, un reinicio del VPS (mantenimiento del proveedor, corte de luz) deja el sistema caído hasta que alguien entre a mano a levantarlo.
- **La app corre con un usuario no-root dentro del contenedor** (`USER node` en el `Dockerfile`, después de las etapas de build que sí pueden requerir root) — reduce el daño posible si algo dentro de la app se ve comprometido.

### 8.4 `.dockerignore`
El `Dockerfile` necesita un `.dockerignore` que excluya al menos `.env`, `.env.*`, `node_modules/` (de ambas apps) y `.git/` — sin esto, un `COPY . .` descuidado puede meter el `.env` con `CULQI_SECRET_KEY`/`JWT_SECRET` **dentro de la imagen**.

### 8.5 Firewall del VPS y Docker — una combinación que falla en silencio
Docker manipula las reglas de `iptables` directamente al publicar puertos, y **puede saltarse las reglas de `ufw`** sin avisar — problema conocido y documentado del propio proyecto Docker. Dos mitigaciones, no excluyentes:
- Nunca publicar puertos que no sean estrictamente los de Caddy (nada de `ports:` en los servicios de `app` ni `postgres` en `docker-compose.prod.yml` — solo `expose:` interno).
- Verificar con `sudo iptables -L -n` (no solo con `ufw status`) qué puertos están realmente abiertos antes de dar por segura la configuración del VPS.

### 8.6 Secretos — nunca como build args
`CULQI_SECRET_KEY`, `CULQI_WEBHOOK_SECRET`, `JWT_SECRET` y `DATABASE_URL` se inyectan como variables de entorno de Docker Compose (`environment:` / `env_file`) en **tiempo de ejecución**, nunca como `ARG`/`ENV` del `Dockerfile` en tiempo de build — un secreto pasado como build arg queda grabado en el historial de capas de la imagen (visible con `docker history`) aunque no aparezca en el contenedor final corriendo. Ver también `coding-standards.md` §3.7.

### 8.7 Desarrollo local vs. producción — no son el mismo Docker Compose
Para desarrollo (`backlog.md` T-008) se sigue usando `pnpm --filter frontend dev` + `pnpm --filter backend start:dev` nativos (fuera de Docker, por velocidad de hot-reload) + **solo PostgreSQL** en Docker. El `docker-compose.prod.yml` completo (Caddy + app + Postgres) es exclusivo de producción.

### 8.8 Migraciones en producción
El primer despliegue (y cada despliegue que agregue una migración nueva) debe correr las migraciones de Kysely (`apps/backend/src/database/migrations/`, ver `database.md` §8) contra la base de datos del contenedor de Postgres **antes** de que el contenedor de la app reciba tráfico nuevo — nunca se asume que la migración "ya corrió sola". En la práctica: un paso explícito en el proceso de deploy (`backlog.md` T-099) que ejecuta el comando de migración dentro del contenedor de la app o como un paso aparte del pipeline.

### 8.9 Backups de PostgreSQL
Al no haber un proveedor gestionado, los backups (`backlog.md` T-100) se implementan como un script de `pg_dump` corriendo por cron en el VPS (o un contenedor aparte con esa única responsabilidad), con los archivos resultantes subidos a un almacenamiento externo al mismo VPS (ej. un bucket de object storage) — un backup guardado en el mismo servidor que falla no sirve de nada. Como el volumen de §8.3 hace que los datos sobrevivan un reinicio normal, este backup cubre el escenario distinto de perder el VPS entero.
