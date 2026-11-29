# BACKLOG — Tareas del proyecto

> **Estado:** vivo — a diferencia de `spec.md`/`architecture.md`, este documento sí se actualiza (marcar tareas hechas, agregar tareas nuevas que surjan de `proposals.md` aprobadas). Lo que no cambia es el orden de fases ni el spec/arquitectura que cada tarea implementa.
> Cada tarea está pensada para ~1 hora y termina en **un commit independiente**.
> **v2 — reescrito para el stack Vue (SPA) + NestJS del monorepo (`decisions.md` D-006/D-007), reemplaza la versión basada en SvelteKit.**

---

## 0. Reglas para trabajar este backlog (para cualquier agente: Codex, OpenHands, Qwen Coder, etc.)

1. `spec.md` es la fuente de verdad de qué hace el sistema. No se modifica para "resolver" un problema de implementación.
2. `architecture.md`, `database.md`, `api.md`, `ui.md` y `coding-standards.md` definen el cómo. No se cambia el stack ni se agregan dependencias sin autorización.
3. Si al implementar una tarea aparece un problema, ambigüedad o necesidad de desviarse de estos documentos, se crea una entrada en `proposals.md` en vez de improvisar.
4. Se trabaja **una sola tarea a la vez**, de esta lista, en orden (salvo dependencias explícitas marcadas abajo).
5. Al terminar una tarea: correr `pnpm run test` + `pnpm run test:e2e` de lo afectado, aplicar el checklist de seguridad de `coding-standards.md` sección 3.15 si la tarea toca auth/pagos/datos de otro usuario, y recién ahí hacer el commit.
6. Flujo diario: revisar backlog → elegir la siguiente tarea no marcada → el agente implementa → corre pruebas → corrige → el humano revisa el código → commit → siguiente tarea.

Convención de estado: `[ ]` pendiente, `[x]` hecha. El ID (`T-0XX`) es estable — no se reordena aunque se reordene la tabla.

---

## Fase 0 — Configuración inicial

- [X] **T-001** Inicializar el monorepo con pnpm workspaces (`package.json` raíz + `pnpm-workspace.yaml`), y dentro: `apps/frontend` con `pnpm create vue@latest` (Vue 3 + Vite + TypeScript) y `apps/backend` con `nest new` (Nest CLI) (`architecture.md` §1.7, §2)
- [X] **T-002** Crear `packages/shared` (tipos TypeScript y schemas Zod compartidos) y conectarlo como dependencia interna de `apps/frontend` y `apps/backend`
- [X] **T-003** Configurar Tailwind CSS + shadcn-vue + tokens de color y tipografía en `apps/frontend` (`ui.md` §1.1, §1.2)
- [X] **T-004** Configurar ESLint + Prettier con las convenciones de `coding-standards.md` en ambas apps
- [X] **T-005** Levantar PostgreSQL local (`docker-compose.yml`, solo la base) + `.env.example` con todas las variables de `architecture.md` §6
- [X] **T-006** Configurar `pg` + Kysely como provider de Nest (`apps/backend/src/database/kysely.provider.ts`) y probar la conexión (`architecture.md` §1.2)
- [X] **T-007** Configurar sistema de migraciones de Kysely (`apps/backend/src/database/migrations/`) con una migración de prueba
- [X] **T-008** Configurar Vitest (backend y componentes Vue) + Playwright (e2e), un test dummy de cada uno corriendo en CI local
- [X] **T-009** Crear la estructura de módulos base de Nest de `architecture.md` §2 (`auth/`, `database/`, `payments/`, y los módulos de dominio vacíos: `reservas/`, `servicios/`, `empleados/`, `horarios/`, `reportes/`, `configuracion/`)

## Fase 1 — Base de datos (`database.md`)

- [X] **T-010** Migración: extensión `btree_gist`
- [X] **T-011** Migración: tabla `usuarios` + enum `rol_usuario` + trigger `updated_at`
- [X] **T-012** Migración: tabla `perfiles_peluquero`
- [X] **T-013** Migración: tabla `servicios`
- [X] **T-014** Migración: tabla `horarios_laborales`
- [X] **T-015** Migración: tabla `excepciones_horario`
- [X] **T-016** Migración: tabla `reservas` + columna `periodo` + los dos `EXCLUDE CONSTRAINT` (`database.md` §5.6.1)
- [X] **T-017** Migración: tabla `pagos`
- [X] **T-018** Migración: tabla `configuracion` + seed inicial (`database.md` §5.8)
- [X] **T-019** Completar `apps/backend/src/database/schema.ts` con todos los tipos Kysely (`database.md` §7)

## Fase 1.5 — Seed del primer administrador (agregada tras detectar el problema de bootstrapping, `decisions.md` D-010)

> Numeración fuera de secuencia con el resto del backlog, mismo motivo que la Fase 2.5 más abajo: se agregó después de que la Fase 1 ya estaba cerrada (T-010 a T-019 ya comiteadas), y renumerar todo lo posterior hubiera roto las referencias cruzadas de los demás documentos. Lógicamente va justo después de T-019, aunque el número de tarea sea T-106.

- [x] **T-106** Migración `011_seed_admin_inicial.ts`: inserta el primer usuario `rol='ADMINISTRADOR'`, leyendo `ADMIN_INICIAL_EMAIL`/`ADMIN_INICIAL_TELEFONO`/`ADMIN_INICIAL_PASSWORD` del entorno y hasheando la contraseña con `argon2` al momento de migrar — la migración debe fallar con un error claro si alguna de esas 3 variables no está definida, nunca crear el admin con datos de relleno (`database.md` §8-bis, `decisions.md` D-010)

## Fase 2 — Autenticación y roles

- [X] **T-020** Configurar `AuthModule` de Nest: `@nestjs/jwt`, `argon2` para hash de contraseñas (`architecture.md` §1.5, `coding-standards.md` §3.1)
- [X] **T-021** `AuthGuard` + `RolesGuard` + decoradores `@Roles()`/`@CurrentUser()` (`api.md` §2)
- [X] **T-022** `POST /api/auth/registro`: `AuthController` + `AuthService.registrar()`, validación Zod compartida desde `packages/shared`, email/teléfono únicos (F-04, RN-10)
- [X] **T-023** `POST /api/auth/login` + `POST /api/auth/logout`: emite/limpia la cookie JWT (F-05)
- [X] **T-024** Rate limiting en `/api/auth/login` y `/api/auth/registro` (`coding-standards.md` §3.1)
- [X] **T-025** Vista `Registro.vue` + `Login.vue` (Vue Router, formularios con VeeValidate) consumiendo los endpoints de auth
- [X] **T-026** `GET/PATCH /api/perfil` + Vista `Perfil.vue` (cliente) (F-14)

## Fase 3 — Catálogo público

- [x] **T-027** `ServiciosRepository` + `ServiciosService` + `GET /api/servicios` (listar activos)
- [x] **T-028** Vista `Home.vue` (landing): hero, servicios destacados, equipo, horario (F-01, `ui.md` §4.1)
- [x] **T-029** Vista `Servicios.vue` con `ServicioCard` (F-02)
- [x] **T-030** `PeluquerosRepository` + `PeluquerosService` + `GET /api/peluqueros` (listar activos). **Esta es la única clase de Service/Repository para peluqueros en todo el proyecto** — T-059 (admin) agrega métodos a esta misma clase, no crea una `EmpleadosService` aparte (`decisions.md` D-008).
- [x] **T-031** Vista `Peluqueros.vue` con `PeluqueroCard` (F-03)

## Fase 4 — Horarios y disponibilidad

- [x] **T-032** `DisponibilidadService`: calcular bloques disponibles de un peluquero en una fecha (RN-02, RN-03, RN-04)
- [x] **T-033** `GET /api/disponibilidad` (`api.md` §4)
- [x] **T-034** Componente `CalendarioDisponibilidad.vue` (`ui.md` §5)

## Fase 5 — Reserva del cliente (sin pago todavía)

- [x] **T-035** `ReservasRepository` + `ReservasService.crear()` → estado `PENDIENTE_PAGO` (RN-01, RN-02, RN-03, RN-04, RN-06)
- [x] **T-036** `POST /api/reservas` (`ReservasController`) (F-10)
- [x] **T-037** Vista `Reservar.vue`, wizard paso 1-2: elegir servicio y peluquero (store de Pinia para el estado del wizard)
- [x] **T-038** Wizard paso 3: fecha/hora con `CalendarioDisponibilidad.vue`
- [x] **T-039** "Reserva en firme temporal" con contador regresivo (`ui.md` §4.2, RN-12)
- [x] **T-040** Manejo del error de solapamiento (`23P01`) → mensaje amigable (`database.md` §5.6.1, `api.md` §3, flujo alterno 6a de CU-01)

## Fase 6 — Pagos (Culqi)

- [x] **T-041** Cuenta y llaves de Culqi en variables de entorno + arquitectura modular de pasarelas (`architecture.md` §6, `decisions.md` D-015)
- [x] **T-042** `PagosRepository` + `PagosService` (crear, marcar aprobado/rechazado/reembolsado)
- [x] **T-043** `ConfiguracionService`: leer `porcentaje_abono` y calcular monto de abono/saldo (F-41, RN-13-bis)
- [x] **T-044** Componente `CulqiCheckout.vue` (wrapper del widget) — wizard paso 4, con estado "Procesando..." que deshabilita el botón al enviar (`ui.md` §6, previene doble clic)
- [x] **T-045** `POST /api/pagos` (`PagosController`): cargar el token con Culqi + actualizar estado, **idempotente por `reservaId`** — si ya existe un pago `APROBADO`/`PENDIENTE` para esa reserva, no se genera un cobro nuevo (`api.md` §8.2, `coding-standards.md` §3.8)
- [x] **T-046** `POST /api/webhooks/culqi` + `CulqiSignatureGuard`: validar firma + actualizar estado de forma idempotente (`api.md` §8.3, `coding-standards.md` §3.8)
- [x] **T-047** Rate limiting en `/api/pagos` y `/api/reservas` (`coding-standards.md` §3.9)
- [x] **T-048** Vista de confirmación final de reserva pagada (resumen: servicio, peluquero, fecha, abono, saldo)

## Fase 7 — Cliente: gestión de sus reservas

- [x] **T-049** `GET /api/reservas/mias` + Vista `MisReservas.vue` con `ReservaEstadoBadge` (F-11)
- [x] **T-050** `GET /api/reservas/:id` + Vista de detalle, incluyendo estado de pago (F-15, F-17)
- [x] **T-051** `POST /api/reservas/:id/cancelar` + reembolso automático dentro de plazo (F-12, RN-05, RN-14, CU-08)
- [x] **T-052** `POST /api/reservas/:id/reprogramar` (F-13, CU-07)

## Fase 8 — Peluquero

- [x] **T-053** `GET /api/panel/agenda` + Vista `Agenda.vue`: línea de tiempo del día (F-20, `ui.md` §4.4)
- [x] **T-054** `GET /api/panel/agenda/:id` + `POST .../completar` / `POST .../no-show` (F-21, F-22)
- [x] **T-055** `POST /api/panel/bloqueos` + Vista de bloqueo de horario (F-23)
- [x] **T-056** `GET/PATCH /api/panel/perfil` + Vista `PerfilPeluquero.vue` (F-24)

## Fase 9 — Administrador: catálogo y equipo

- [x] **T-057** `GET/POST /api/admin/servicios` + Vista `AdminServicios.vue` (F-30)
- [x] **T-058** `PATCH /api/admin/servicios/:id` + `POST .../desactivar` (F-30, RN-08)
- [x] **T-059** `GET/POST /api/admin/empleados` + Vista `AdminEmpleados.vue` (F-31). **Agrega métodos a `PeluqueroService`/`PeluqueroRepository` ya creados en T-030 — no crear `EmpleadoService`/`EmpleadoRepository` como clases separadas** (`decisions.md` D-008).
- [x] **T-060** `PATCH /api/admin/empleados/:id` + `POST .../desactivar` (F-31, RN-08)
- [x] **T-061** `GET/PUT /api/admin/empleados/:id/horario` + Vista de horario laboral (F-32)
- [x] **T-062** `GET/POST /api/admin/excepciones` + Vista de excepciones (F-33)

## Fase 10 — Administrador: reservas y calendario

- [x] **T-063** `GET /api/admin/calendario` + Vista `AdminCalendario.vue`: grilla semanal (columnas = peluqueros) (F-36)
- [x] **T-064** Vista mobile "un peluquero a la vez" del calendario (`ui.md` §4.5)
- [x] **T-065** `GET /api/admin/reservas` + Vista `AdminReservas.vue`: listado/búsqueda (F-34)
- [x] **T-066** `POST /api/admin/reservas` + Vista de reserva manual (respeta `permitir_pago_en_local_reserva_manual`, F-35, F-42, RN-17)
- [x] **T-067** `POST /api/admin/reservas/:id/reasignar` (F-34)
- [x] **T-068** `POST /api/admin/reservas/:id/cancelar` y `.../reembolsar` (F-40, RN-14)

## Fase 11 — Administrador: clientes, reportes, configuración

- [x] **T-069** `GET /api/admin/clientes` + `POST .../desactivar` + Vista `AdminClientes.vue` (F-38)
- [x] **T-070** `ReportesService`: citas por período, servicios más solicitados (F-37)
- [x] **T-071** `ReportesService`: tasa de no-show, ocupación por peluquero (F-37)
- [x] **T-072** `GET /api/admin/reportes` + Vista `AdminReportes.vue`: tablas + gráficos básicos
- [x] **T-073** `GET/PATCH /api/admin/configuracion` + Vista `AdminConfiguracion.vue` (F-41, F-42, RN-13-bis, RN-17)

## Fase 12 — Notificaciones (⚠️ ver nota al final del documento)

- [x] **T-074** Servicio de envío de email (proveedor a definir en `decisions.md`), como módulo de Nest
- [x] **T-075** Email de confirmación al pagar una reserva (CU-01)
- [x] **T-076** Email de confirmación de cancelación/reembolso (CU-02, CU-08)
- [x] **T-077** Notificación in-app (badge/lista) al peluquero cuando le entra una reserva nueva

## Fase 13 — Responsive y accesibilidad (pase transversal final)

- [x] **T-078** Navegación mobile: barra inferior (cliente) y drawer (admin), con Vue Router (`ui.md` §3)
- [x] **T-079** Auditoría de contraste y foco visible en todos los formularios (`ui.md` §7)
- [x] **T-080** `prefers-reduced-motion` en las transiciones del wizard (`ui.md` §7)
- [x] **T-081** Áreas táctiles ≥44px en agenda del peluquero y wizard (`ui.md` §7)

## Fase 14 — Seguridad (pase de hardening)

- [x] **T-082** Content-Security-Policy y headers de seguridad con `helmet` en Nest (`coding-standards.md` §3.5, §3.10)
- [x] **T-083** CORS restringido explícitamente a los orígenes del frontend (`coding-standards.md` §3.6)
- [x] **T-084** Usuario de base de datos con privilegios mínimos en producción (`coding-standards.md` §3.11)
- [x] **T-085** Revisión de logs: confirmar que no se registre información sensible (`coding-standards.md` §3.12)
- [x] **T-086** `pnpm audit` y resolución de vulnerabilidades encontradas (`coding-standards.md` §3.13)
- [x] **T-087** Aplicar el checklist de seguridad (`coding-standards.md` §3.15) retroactivamente a reservas y pagos

## Fase 15 — Testing (consolidación final)

- [x] **T-088** Unitarias: `ReservasService` (reglas RN-01 a RN-09), usando inyección de dependencias de Nest para mockear el Repository
- [x] **T-089** Unitarias: `PagosService` (reglas RN-12 a RN-17)
- [x] **T-090** Unitarias: `DisponibilidadService`
- [x] **T-091** E2E: flujo completo de reserva + pago (CU-01)
- [x] **T-092** E2E: cancelación y reembolso (CU-02, CU-08)
- [x] **T-093** E2E: gestión de agenda del peluquero (CU-03)
- [x] **T-094** E2E: administrador crea servicio y reasigna reserva (CU-04, CU-05)

## Fase 16 — Optimización y despliegue

- [ ] **T-095** Revisar índices reales de base de datos según queries usadas (`database.md` §5)
- [ ] **T-096** Configurar `@nestjs/serve-static` para que Nest sirva el build de `apps/frontend/dist/` en producción, y confirmar `pnpm --filter backend build` genera un `dist/main.js` corriendo standalone (`architecture.md` §8.2)
- [ ] **T-097** Escribir el `Dockerfile` multi-stage (build de frontend + build de backend) con usuario no-root (`USER node`, `architecture.md` §8.3) **y su `.dockerignore`** (excluye como mínimo `.env`, `.env.*`, `node_modules/`, `.git/` — §8.4), y `docker-compose.prod.yml` (Caddy + app + PostgreSQL) con **volumen nombrado para los datos de Postgres y `restart: unless-stopped` en los tres servicios** (§8.3)
- [ ] **T-098** Escribir el `Caddyfile` (dominio + `reverse_proxy` hacia el contenedor de la app + HTTPS automático) y probar todo local antes de tocar el VPS (`docker compose -f docker-compose.prod.yml up -d --build`)
- [ ] **T-099** Aprovisionar el VPS elegido (registrar la elección en `decisions.md`), configurar el firewall (`ufw allow 80,443/tcp`, todo lo demás cerrado) **y verificar con `sudo iptables -L -n` que Docker no lo esté saltando** (`architecture.md` §8.5), configurar variables de entorno de producción vía Docker Compose (nunca como build args, `coding-standards.md` §3.7), **correr las migraciones contra la base de datos del contenedor** (`architecture.md` §8.8) y hacer el primer despliegue
- [ ] **T-100** Configurar backups automáticos de PostgreSQL (`pg_dump` por cron, subidos a almacenamiento externo al VPS)
- [ ] **T-101** Smoke test manual completo en producción antes de anunciar el lanzamiento

---

## Fase 2.5 — Login con Google (agregada después de completar la Fase 2, F-43/D-009)

> Numeración fuera de secuencia con el resto del backlog a propósito — se agregó después de que la Fase 2 ya estaba cerrada, y renumerar todo lo posterior hubiera roto las referencias cruzadas de los demás documentos. Lógicamente va justo después de T-024 (Fase 2), aunque el número de tarea sea T-102 en adelante.

- [x] **T-102** Migración `010_cuentas_externas.ts`: tabla `cuentas_externas` completa + `ALTER TABLE usuarios ALTER COLUMN password_hash DROP NOT NULL` (`database.md` §5.9, §5.1)
- [x] **T-103** Configurar Passport + `GoogleStrategy` (`passport-google-oauth20`) en `AuthModule`, usando `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`/`GOOGLE_CALLBACK_URL` (`architecture.md` §1.8, §6)
- [x] **T-104** `GET /api/auth/google` + `GET /api/auth/google/callback`: `AuthService.loginConGoogle()` — crear/vincular usuario (`rol='CLIENTE'` fijo, vinculación solo con `email_verified`, RN-18) y emitir la misma cookie JWT del login normal (`api.md` §4.1, `coding-standards.md` §3.16)
- [x] **T-105** Frontend: botón "Continuar con Google" en las vistas de Login y Registro (Vue), que redirige a `/api/auth/google`

## Nota importante — Fase 12 (Notificaciones)

`spec.md` menciona notificaciones solo de forma indirecta, dentro de la lista de exclusiones ("Notificaciones push nativas de app móvil — **solo email/notificaciones in-app**; SMS o WhatsApp quedan para una fase futura"), pero nunca se llegó a escribir una funcionalidad `F-XX` formal para el envío de emails de confirmación. Se agregó la Fase 12 (T-074 a T-077) asumiendo que sí se quiere al menos un email de confirmación de reserva/cancelación, porque sin eso el cliente no tiene ningún respaldo fuera de la app de que su cita quedó agendada.

Si esto no es lo que se quería (por ejemplo, si se prefiere que v1 no envíe ningún email y todo se vea solo dentro de "Mis reservas"), avisar para ajustar tanto el backlog como `spec.md` (agregando o quitando el `F-XX` correspondiente, para que quede trazado igual que el resto).
