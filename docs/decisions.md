# DECISIONS — Registro de decisiones técnicas

> **Estado:** vivo — a diferencia de `spec.md`/`architecture.md`, este documento crece durante todo el desarrollo. Nunca se borra una entrada ya escrita (si una decisión se reemplaza por otra, se agrega una entrada nueva que referencia y reemplaza a la anterior, no se edita/elimina la vieja).
>
> **Cuándo agregar una entrada acá:**
> - Cuando el backlog o `architecture.md` dejan algo explícitamente "a definir" (ej. librería de calendario, proveedor de hosting, proveedor de email).
> - Cuando aparece una decisión técnica no trivial durante una tarea que no estaba prevista en `spec.md`/`architecture.md`, y que otra sesión/agente necesitaría conocer para no decidir distinto.
> - Cuando se aprueba una propuesta de `proposals.md` — la entrada correspondiente en `decisions.md` es la que deja constancia de que se aprobó (y qué cambió a partir de eso).
>
> **Cuándo NO agregar una entrada:** decisiones de estilo de código ya cubiertas por `coding-standards.md`, o detalles de implementación que no le importan a nadie fuera de la tarea puntual donde ocurrieron.

---

## Formato de cada entrada

```markdown
## D-0XX: [Título corto de la decisión]
**Fecha:** AAAA-MM-DD
**Estado:** Activa | Reemplazada por D-0YY
**Contexto:** Por qué hubo que decidir esto — qué pregunta quedó abierta y de dónde salió.
**Decisión:** Qué se decidió, en una o dos frases directas.
**Alternativas consideradas:** Qué otras opciones se evaluaron y por qué se descartaron (aunque sea en una línea cada una — el valor está en que quede el "por qué no", no solo el "por qué sí").
**Impacto:** Qué documentos o tareas del backlog quedan afectados por esta decisión (ej. "Actualiza `architecture.md` §1", "Habilita T-093").
```

Numeración: `D-001`, `D-002`, ... — consecutiva y estable, nunca se reutiliza un número aunque una decisión quede obsoleta.

---

## Pendientes conocidos (a resolver acá cuando se llegue a la tarea correspondiente)

Estos son los puntos que los demás documentos ya dejaron explícitamente abiertos — no son decisiones todavía, es la lista de qué falta decidir:

| Pendiente | Documento que lo menciona | Tarea del backlog que lo necesita |
|---|---|---|
| Proveedor de VPS concreto (Oracle Free Tier vs. uno pagado — la topología Docker/Caddy ya quedó resuelta en D-005) | `architecture.md` §8 | T-099 |
| Proveedor de envío de email | `backlog.md` Fase 12 | T-074 |
| Si se implementa o no la Fase 12 de notificaciones | `backlog.md` (nota final) | T-074 a T-077 |

---

## Entradas

### D-001: Runtime y gestor de paquetes
**Fecha:** 2026-07-19
**Estado:** Activa
**Contexto:** `architecture.md` definía el stack (SvelteKit, TypeScript, etc.) pero nunca fijó versión de Node.js ni gestor de paquetes — quedaba implícito por los comandos `npm run ...` usados en otros documentos.
**Decisión:** Node.js 24.x LTS ("Krypton") como runtime. **pnpm** como gestor de paquetes (no npm).
**Alternativas consideradas:** npm (descartado por decisión explícita de José: pnpm da instalaciones más rápidas, menos espacio en disco, y una estructura de `node_modules` más estricta que evita dependencias fantasma). Bun (no evaluado a fondo, sin necesidad concreta que lo justifique frente a pnpm).
**Impacto:** Actualiza `architecture.md` §1 y §1.3. Todos los comandos en `backlog.md`, `coding-standards.md` y `testing-checklist.md` pasan de `npm run ...` a `pnpm run ...` / `pnpm audit`. `setup.md` incluye la instalación de pnpm vía `corepack`.

### D-002: Versión de PostgreSQL
**Fecha:** 2026-07-19
**Estado:** Activa
**Decisión:** PostgreSQL 16.x.
**Contexto:** `database.md` usa columnas generadas (`GENERATED ALWAYS AS ... STORED`) y `gen_random_uuid()` nativo, que técnicamente solo exigen Postgres 13+, pero nunca se fijó una versión estándar para desarrollo/producción.
**Alternativas consideradas:** PostgreSQL 18 (la más reciente en julio 2026, descartada por ser muy nueva para un proyecto que recién arranca); PostgreSQL 14 (el mínimo técnico, descartado por dejar menos margen de soporte a futuro).
**Impacto:** Actualiza `architecture.md` §1.3. La imagen de Docker en `docker-compose.yml` (backlog T-004) debe fijarse como `postgres:16`, nunca `postgres:latest`.

### D-003: Identidad visual — cambio de paleta a estética vintage de barbería
**Fecha:** 2026-07-19
**Estado:** Activa — reemplaza la paleta original de `ui.md` v1 (verde pino/ocre)
**Contexto:** José pidió reskinear el proyecto con la paleta de Barbon's Barbershop (Austin) como referencia. No fue posible extraer los colores exactos del sitio (`web_fetch` solo devuelve texto, no CSS), así que la paleta se aproximó a partir de fotos del local.
**Decisión:** Paleta vintage de barbería: negro carbón (`#1B1918`) + vino tinto/oxblood (`#7A1F2B`) + dorado (`#C9A24B`) + crema (`#F2EAD8`). Se aplica con dos superficies distintas: fondo oscuro solo en páginas de marketing (`/`, `/servicios`, `/peluqueros`), fondo claro en toda la superficie operativa (wizard, paneles), por legibilidad en formularios y tablas de uso prolongado. Tipografía display cambia de Fraunces a Bebas Neue.
**Alternativas consideradas:** Aplicar el fondo oscuro a toda la app (descartado por accesibilidad/legibilidad en formularios largos — ver `ui.md` §1.1); mantener la paleta verde original (descartada, José prefirió explícitamente la nueva dirección).
**Impacto:** Reemplaza `ui.md` §1 completo (identidad visual, paleta, tipografía). Afecta todas las tareas de UI del backlog desde T-002 en adelante. Corregido también en `testing-checklist.md` CP-1 (mencionaba "verde pino" desactualizado).

### D-004: CLI de creación de SvelteKit
**Fecha:** 2026-07-19
**Estado:** Activa
**Contexto:** El comando históricamente usado para crear proyectos SvelteKit (`npm create svelte@latest`, paquete `create-svelte`) está deprecado desde 2025; fue reemplazado por un CLI unificado llamado `sv`.
**Decisión:** Usar `pnpm dlx sv create` para el scaffolding inicial del proyecto (T-001).
**Alternativas consideradas:** `npm create svelte@latest` (descartado: deprecado, ya no recibe mantenimiento).
**Impacto:** Fija el comando exacto en `backlog.md` T-001 y en `setup.md` §15, para que ningún agente use el comando viejo por default.

### D-005: Arquitectura de despliegue — Docker Compose completo (Caddy + app + PostgreSQL), PM2/Nginx nativos descartados
**Fecha:** 2026-07-19
**Estado:** Activa
**Contexto:** Se evaluaron tres topologías de despliegue para el VPS único (ver conversación en el chat del 2026-07-19): (A) híbrida — Nginx y PM2 nativos sobre el sistema operativo, solo PostgreSQL en Docker; (B) todo containerizado — Caddy, app y PostgreSQL, los tres en Docker Compose; (C) todo nativo, sin Docker en absoluto (systemd). El factor decisivo fue que la mayor parte del desarrollo la ejecuta un **modelo de IA local** (no en la nube), y la administración de sistema imperativa (comandos de `pm2 startup`, edición manual de archivos de configuración de Nginx fuera del repositorio) es un tipo de tarea donde un agente con menos capacidad de razonamiento comete más errores que con infraestructura declarativa versionada en archivos (`Dockerfile`, `docker-compose.yml`).
**Decisión:** Todo el stack de producción corre en contenedores Docker: **Caddy** (reverse proxy con HTTPS automático vía Let's Encrypt, reemplaza a Nginx) → **app** (Node/SvelteKit con `adapter-node`, construida con `Dockerfile` multi-stage) → **PostgreSQL**. Ningún puerto de la app ni de Postgres se publica al host; solo Caddy expone 80/443.
**Alternativas consideradas:**
- Opción A (Nginx + PM2 nativos, Postgres en Docker): más liviana en recursos y con clustering trivial vía PM2, pero descartada por depender de pasos de configuración manuales no versionados, más frágiles para un agente local.
- Nginx en vez de Caddy (dentro de la opción B): descartado porque Nginx no renueva certificados HTTPS solo — requeriría un contenedor aparte de Certbot, un punto de falla más.
- Opción C (todo nativo con systemd): descartada por perder el clustering sencillo y no aportar ninguna ventaja real sobre la opción B para este caso.
**Impacto:** Agrega `architecture.md` §8 completo (topología, adapter, Dockerfile, manejo de secretos, diferencia dev/prod, backups). Reescribe `backlog.md` Fase 16 (T-092 a T-098, antes T-092 a T-095). Agrega nota de secretos/Docker a `coding-standards.md` §3.7 y ajusta §3.10. Reescribe `testing-checklist.md` CP-34 y agrega CP-35. **Revisión posterior (mismo día):** se encontraron y corrigieron huecos críticos que la primera versión de §8 no cubría — volumen persistente para Postgres (§8.4, sin esto un reinicio del contenedor borraba la base de datos), `restart: unless-stopped` en los tres servicios (§8.4, equivalente a lo que antes daba `pm2 startup`), usuario no-root en el contenedor de la app (§8.4), `.dockerignore` (§8.5), y el problema conocido de Docker saltándose reglas de `ufw` (§8.6).

### D-006: Cambio de stack — de SvelteKit (full-stack integrado) a Vue + Express separados
**Fecha:** 2026-07-27
**Estado:** Activa — reemplaza `architecture.md` v1 (SvelteKit) casi por completo
**Contexto:** El stack original (SvelteKit haciendo de frontend y backend a la vez) se había elegido explícitamente para evitar CORS, doble deploy y la complejidad de mantener dos proyectos sincronizados. José pidió el cambio a Vue + Node por preferencia/comodidad personal con Vue, no por una limitación técnica de SvelteKit. Se le presentó la alternativa intermedia de Nuxt (que hubiera mantenido el modelo full-stack integrado con sintaxis Vue) y la descartó a favor de la separación completa.
**Decisión:** Frontend Vue 3 + Vite (SPA, sin SSR) en `apps/frontend`; backend Express + TypeScript en `apps/backend`; ambos en un monorepo con pnpm workspaces y un paquete `packages/shared` para tipos/schemas Zod compartidos. Autenticación con JWT propio (`jsonwebtoken` + `argon2`) en vez de Auth.js. Componentes UI con `shadcn-vue`. En producción, Express sirve el build estático de Vue **y** la API desde el mismo proceso, evitando CORS y manteniendo un solo contenedor "app" — la topología de despliegue de D-005 (Caddy + app + PostgreSQL en Docker Compose) no cambia.
**Alternativas consideradas:**
- Mantener SvelteKit (recomendado inicialmente por Claude, dado que ya había una arquitectura y documentación completas construidas sobre esa base) — descartado, preferencia explícita de José.
- Nuxt (Vue con backend integrado, equivalente a lo que SvelteKit era para Svelte) — descartado por José a favor de la separación completa Vue+Express.
- Fastify o NestJS en vez de Express — descartados por Claude a favor de Express, por ser el framework de Node con más representación en datos de entrenamiento de modelos de IA (menor tasa de error esperada del agente local que construye el proyecto).
- Auth.js/Passport.js para autenticación — descartados a favor de JWT propio, por integrarse peor (Auth.js) o traer complejidad innecesaria (Passport, orientado a múltiples estrategias/sesiones que este proyecto no usa) fuera de un framework full-stack.
**Impacto:** Reescribe `architecture.md` casi por completo (v2). Requiere reescritura de `api.md` (las rutas pasan de Actions/`+server.ts` de SvelteKit a endpoints REST de Express), `ui.md` (referencias a shadcn-svelte → shadcn-vue, y estructura de componentes), `coding-standards.md` (convenciones específicas de SvelteKit ya no aplican), `backlog.md` (tareas de scaffolding y estructura de carpetas), y `testing-checklist.md` (comandos y rutas de prueba). `database.md` y `spec.md` no se ven afectados — la capa de datos (Kysely/PostgreSQL) y las reglas de negocio son independientes del framework de frontend/backend.

### D-007: Reconsideración — NestJS en vez de Express (reemplaza esa parte puntual de D-006)
**Fecha:** 2026-07-27 (mismo día que D-006)
**Estado:** Activa — reemplaza la elección de Express de D-006; el resto de D-006 (Vue SPA, monorepo, JWT propio, shadcn-vue) sigue vigente sin cambios.
**Contexto:** José preguntó por qué no NestJS inmediatamente después de cerrar D-006. Al revisar el proyecto real (8 Services de dominio, RBAC por rol y por dueño del recurso en cada ruta, pruebas unitarias por Service ya exigidas en `coding-standards.md`), Claude reconsideró su propia recomendación anterior: el argumento original a favor de Express (mayor representación en datos de entrenamiento) pesa menos frente a NestJS de lo que se había estimado — Nest también está ampliamente documentado, y además su estructura (Guards, Pipes, inyección de dependencias) encaja directo con patrones que el proyecto ya exigía construir a mano sobre Express.
**Decisión:** Backend con **NestJS** (sobre `@nestjs/platform-express` por debajo). Autenticación como Guards propios (`AuthGuard` + `RolesGuard`) usando `@nestjs/jwt`, sin Passport. Validación con Pipes + Zod (`nestjs-zod`). Un módulo de Nest por dominio (`reservas/`, `pagos/`, `servicios/`, etc.), cada uno con su Controller/Service/Repository.
**Alternativas consideradas:**
- Mantener Express (la elección original de D-006) — descartada tras revalorar el encaje de Guards/DI/Pipes con los requisitos ya existentes de autorización y testing.
- Passport.js dentro de Nest (soportado oficialmente vía `@nestjs/passport`) — descartado, mismo argumento que en D-006: complejidad innecesaria para un solo método de login.
- TypeORM o Prisma (los ORMs oficiales de Nest) — descartados, se mantiene Kysely (`architecture.md` §1.2), decisión independiente del framework de backend.
**Impacto:** Reescribe `architecture.md` §1, §2, §3, §7 y §8.2 (estructura de carpetas de Nest, flujo con Guards/Pipes, exclusiones actualizadas). El resto de reescrituras pendientes de D-006 (`api.md`, `ui.md`, `coding-standards.md`, `backlog.md`, `testing-checklist.md`) ahora se hacen directamente con NestJS como base, no con Express — evita reescribir esos documentos dos veces.

### D-008: Un solo `PeluqueroService`/`PeluqueroRepository` para vista pública y administrador (no `EmpleadoService` aparte)
**Fecha:** 2026-08-04
**Estado:** Activa
**Contexto:** Al planificar T-009 (estructura de módulos de Nest) se detectó que `api.md` usa dos nombres distintos para la misma entidad de dominio dentro del mismo módulo `empleados/`: `GET /api/peluqueros` (F-03, vista pública) y `/api/admin/empleados` (F-31, CRUD de administrador) — ambos operan sobre la misma tabla `usuarios` (`rol = PELUQUERO`) + `perfiles_peluquero` de `database.md`. Sin una decisión explícita, T-030 y T-059 podrían terminar creando dos clases separadas (`PeluqueroService` y `EmpleadoService`) para la misma tabla, duplicando acceso a datos sin necesidad.
**Decisión:** Una única clase `PeluqueroService` + `PeluqueroRepository` dentro del módulo `empleados/`, con todos los métodos —públicos (`listarActivos`) y de administrador (`crear`, `editar`, `desactivar`, `actualizarHorario`)— en la misma clase. T-059 agrega métodos a la clase que crea T-030, no crea una clase nueva.
**Alternativas consideradas:** Dos clases separadas (`PeluqueroService` para lo público, `EmpleadoService` para lo administrativo) — descartada por duplicar el Repository de la misma tabla sin ningún beneficio real a este tamaño de proyecto; sí tendría sentido si en el futuro "empleado" y "peluquero" dejaran de ser la misma entidad (ej. si se agregan empleados que no son peluqueros), pero eso no está en el alcance de `spec.md`.
**Impacto:** Actualiza `backlog.md` T-030 y T-059 con la aclaración explícita.

### D-009: Login social con Google (F-43) — nueva tabla `cuentas_externas`, Passport reintroducido solo para OAuth
**Fecha:** 2026-08-19
**Estado:** Activa
**Contexto:** José pidió agregar login con Google después de completar la Fase 2 (autenticación con contraseña), para reducir la fricción de registro. Esto ya estaba anticipado como posibilidad futura desde `database.md` §6 original, que decía explícitamente que si se agregaba login social se necesitaría una tabla de cuentas vinculadas por proveedor externo.
**Decisión:** 
- Nueva tabla `cuentas_externas` (`database.md` §5.9) en vez de columnas sueltas en `usuarios` — vincula `usuario_id` con `(proveedor, id_externo)`, con `UNIQUE` en ambas direcciones (una cuenta de Google no se puede vincular a dos usuarios; un usuario no puede vincular dos cuentas de Google).
- `usuarios.password_hash` pasa a ser nullable — un usuario que solo entra por Google no tiene contraseña propia.
- Se reintroduce `@nestjs/passport` + `passport-google-oauth20`, como excepción puntual y acotada a este flujo — el resto de la autenticación (JWT propio, Guards, cookie) no cambia en absoluto.
- El login social **solo aplica al rol `CLIENTE`** (RN-18) — nunca crea ni vincula cuentas `PELUQUERO`/`ADMINISTRADOR`, esos siguen siendo exclusivamente de creación manual por un administrador.
- Vinculación automática de una cuenta de Google a un usuario ya registrado manualmente, solo si Google confirma `email_verified: true` — nunca por coincidencia de email sin esa verificación.
**Alternativas consideradas:**
- Hacer `password_hash` nullable sin tabla nueva, guardando el `id_externo` de Google directo en `usuarios` — descartado porque ensuciaría esa tabla con columnas que no aplican a la mayoría de usuarios, y no escalaría bien si se agrega otro proveedor (Facebook, Apple) más adelante.
- Implementar el flujo OAuth 2.0 a mano, sin Passport, para mantener la decisión original de D-006/D-007 sin excepciones — descartado por ser más riesgoso en seguridad (validación de `state`, intercambio de tokens) que usar la librería estándar del ecosistema para esto específicamente.
- Vincular cuentas por coincidencia de email sin verificar `email_verified` — descartado explícitamente por ser un vector de apropiación de cuenta.
**Impacto:** Agrega `database.md` §5.9 (tabla nueva), modifica §5.1 (`password_hash` nullable), agrega migración `010_cuentas_externas.ts`. Agrega `architecture.md` §1.8 (excepción de Passport) y variables de entorno `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`/`GOOGLE_CALLBACK_URL`. Agrega `api.md` §4.1 (flujo completo) y dos endpoints nuevos. Agrega `coding-standards.md` §3.16 (seguridad específica de este flujo) y un punto nuevo al checklist de §3.15. Agrega `spec.md` F-43 y RN-18. Agrega tareas nuevas al final de `backlog.md` (T-102 en adelante, no se renumeran las tareas existentes) y un checkpoint nuevo a `testing-checklist.md`.

### D-010: Bootstrapping del primer administrador — migración semilla, contraseña nunca hardcodeada
**Fecha:** 2026-08-25
**Estado:** Activa
**Contexto:** José preguntó cómo se logean el peluquero y el administrador, y al responder esa pregunta se detectó un problema real no cubierto por ningún documento: `POST /api/admin/empleados` (el único lugar donde se crean cuentas `PELUQUERO`/`ADMINISTRADOR`, F-31) exige `@Roles('ADMINISTRADOR')` — así que no existía ninguna forma de crear el primer administrador del sistema. Sin resolver esto, el proyecto quedaría sin ningún administrador posible desde el día uno.
**Decisión:** Migración semilla `011_seed_admin_inicial.ts` que inserta un único usuario `rol = 'ADMINISTRADOR'`, leyendo `ADMIN_INICIAL_EMAIL`, `ADMIN_INICIAL_TELEFONO` y `ADMIN_INICIAL_PASSWORD` de variables de entorno y hasheando la contraseña con `argon2` en el momento de correr la migración (nunca un hash ni una contraseña fija grabada en el archivo de migración ni en el historial de git). Si las variables no están definidas, la migración falla con un error explícito en vez de crear datos de relleno.
**Alternativas consideradas:**
- Contraseña fija hardcodeada en la migración (ej. `admin@peluqueria.com` / `Admin123!`) — descartada de inmediato: quedaría grabada para siempre en el historial de git, exactamente el mismo problema que ya evitamos con build args de Docker (`coding-standards.md` §3.7) y con el `JWT_SECRET`.
- Un script/comando de CLI aparte (fuera del sistema de migraciones) para crear el primer admin — descartado por agregar una herramienta más que aprender/mantener, cuando el propio sistema de migraciones ya resuelve esto con una migración más.
- Un flag `debe_cambiar_password` que fuerce el cambio de contraseña en el primer login — evaluado pero no incluido en v1, para no sumar una columna nueva y un flujo de UI extra a algo que, con una contraseña generada aleatoriamente vía variable de entorno, ya reduce bastante el riesgo real. José puede pedirlo como mejora futura si lo considera necesario.
**Impacto:** Agrega `database.md` §8-bis (explicación) y la migración `011_seed_admin_inicial.ts` a la lista de §8. Agrega `architecture.md` §6 (3 variables de entorno nuevas, de uso único). Agrega `backlog.md` Fase 1.5 (T-106). No afecta `spec.md` — es un detalle operativo de despliegue, no una regla de negocio ni una funcionalidad de cara al usuario.

### D-011: Disponibilidad por peluquero específico y agregada ("Cualquiera disponible")
**Fecha:** 2026-08-30
**Estado:** Activa
**Contexto:** `spec.md` F-10 establece que el cliente puede elegir un peluquero específico O "cualquiera disponible", pero la especificación técnica no aclaraba cómo resolver la disponibilidad cuando no se especifica `peluqueroId`.
**Decisión:** `DisponibilidadService` acepta `peluqueroId?: string`. Si se provee, calcula los bloques disponibles exclusivamente para ese peluquero. Si no se provee (o viene `null`/`undefined`), calcula la disponibilidad para todos los peluqueros activos (`rol = 'PELUQUERO'` y `activo = true`) y retorna los bloques de tiempo libres agregados, incluyendo en cada bloque los IDs de los peluqueros disponibles.
**Alternativas consideradas:**
- Exigir siempre `peluqueroId` en el Service y dejar que el frontend o un endpoint haga N peticiones — descartado por ineficiencia de red y sobrecarga innecesaria.
- Asignar aleatoriamente un peluquero antes de calcular disponibilidad — descartado porque ocultaría horarios disponibles que otros peluqueros sí tienen libres.
**Impacto:** Implementado en `DisponibilidadService` (T-032) y consumido por el endpoint `GET /api/disponibilidad` (T-033).

### D-012: Granularidad de 15 minutos para la generación de bloques candidatos
**Fecha:** 2026-08-30
**Estado:** Activa
**Contexto:** La duración de los servicios es variable (15, 30, 45, 60 minutos), pero no se definía el intervalo (step) para generar los horarios de inicio candidatos dentro de la franja laboral del peluquero.
**Decisión:** Se utiliza una granularidad estándar de 15 minutos para los horarios de inicio candidatos (`09:00`, `09:15`, `09:30`, `09:45`, ...). Para cada horario de inicio, se evalúa si hay un bloque continuo de `duracion_minutos` libre dentro del turno laboral y sin solapamiento con reservas existentes.
**Alternativas consideradas:**
- Granularidad fija de 30 minutos — descartada porque generaría huecos muertos tras servicios de 45 minutos (ej. 09:00-09:45 obligaría a esperar hasta las 10:00).
- Granularidad igual a la duración de cada servicio — descartada porque fragmentaría la agenda y no permitiría solapar servicios de diferente duración en el mismo día.
**Impacto:** Permite máxima flexibilidad en el catálogo de servicios y aprovecha al 100% las horas disponibles de los peluqueros.

### D-013: Componente propio para la selección de fecha y bloques de disponibilidad en Vue 3
**Fecha:** 2026-08-30
**Estado:** Activa
**Contexto:** `architecture.md` §1 y `decisions.md` (pendientes conocidos) dejaron abierta la elección de la librería de calendario para Vue hasta llegar a T-034.
**Decisión:** Se implementa un componente propio en Vue 3 (`CalendarioDisponibilidad.vue`) utilizando Composition API y clases de Tailwind CSS, sin librerías externas pesadas.
**Alternativas consideradas:**
- `v-calendar@next` — descartada por añadir ~60KB al bundle, requerir dependencias peer (`@popperjs/core`) y obligar a sobrescribir estilos por defecto para coincidir con la paleta de `ui.md`.
- Primitivos de `Radix Vue Calendar` — evaluada, pero requería conversiones con `@internationalized/date` y de todas formas no resolvía la cuadrícula de bloques de turnos.
**Impacto:** Implementa `CalendarioDisponibilidad.vue` (T-034), consumido en el paso 3 del wizard de reserva (`Reservar.vue`). Cero dependencias añadidas a `package.json`.

### D-014: Adopción temporal de Mercado Pago
**Fecha:** 2026-08-31
**Estado:** Superada por D-015.
**Contexto:** El usuario evaluó temporalmente Mercado Pago para el procesamiento de pagos.
**Impacto:** Superada por D-015 tras obtener credenciales de Culqi y definir una arquitectura desacoplada.

### D-015: Retorno a Culqi y Arquitectura Modular Desacoplada de Pasarelas de Pago (`IPaymentGateway`)
**Fecha:** 2026-09-01
**Estado:** Activa — define el estándar de pagos para el proyecto.
**Contexto:** El usuario obtuvo sus credenciales de Culqi y solicitó volver a Culqi como pasarela principal, con el requerimiento explícito de estructurar el proyecto mediante una arquitectura desacoplada para que en el futuro sea trivial alternar o regresar a Mercado Pago (u otra pasarela) sin rehacer la lógica de negocio ni las reservas.
**Decisión:** 
1. Se adopta **Culqi** como pasarela de pagos activa:
   - Frontend: `CulqiCheckout.vue` (tokenización en navegador sin tocar datos de tarjeta).
   - Backend: `CulqiGatewayService` y `CulqiConfigProvider` consumiendo la API v2 de Culqi (`/v2/charges`, `/v2/refunds`).
   - Webhooks: `POST /api/webhooks/culqi` con validación de firma mediante `CulqiSignatureGuard`.
   - Variables de entorno: `CULQI_PUBLIC_KEY`, `CULQI_SECRET_KEY`, `CULQI_WEBHOOK_SECRET`.
   - Base de datos: `culqi_charge_id` y `culqi_refund_id` en la tabla `pagos`.
2. **Patrón Adapter / Port & Adapter (`IPaymentGateway`):**
   - Se crea el contrato genérico `IPaymentGateway` (`crearCargo`, `crearReembolso`, `validarFirmaWebhook`) con el token de inyección `PAYMENT_GATEWAY`.
   - `PagosService` y los controladores dependen exclusivamente de `IPaymentGateway`, nunca de las APIs directas de una pasarela.
   - Para cambiar o soportar otra pasarela en el futuro (ej. Mercado Pago), únicamente se implementa un nuevo `MercadoPagoGatewayService` y se cambia el provider en `PaymentsModule`, con **cero cambios** en la lógica de negocio, reservas o controladores.
**Alternativas consideradas:**
- Acoplamiento directo a SDKs específicas — descartado porque cada cambio de pasarela obligaría a reescribir `PagosService`, pruebas y lógica de dominio.
**Impacto:** Máxima flexibilidad, desacoplamiento limpio según Domain-Driven Design y preparación para cambios futuros de pasarela con mínimo esfuerzo.

### D-016: Adopción de Nodemailer con Gmail SMTP y Arquitectura Desacoplada (`IEmailGateway`) para Notificaciones Transaccionales (T-074)
**Fecha:** 2026-09-19
**Estado:** Activa — define el estándar de envío de emails para el proyecto.
**Contexto:** Se requiere un módulo de email transaccional para el backend de NestJS (Fase 12, T-074 a T-076). Los proveedores de API modernos como Resend, MailerSend o Brevo exigen tener un dominio propio verificado con registros DNS (DKIM/SPF) para poder despachar correos a destinatarios externos en producción. El negocio se encuentra en etapa de desarrollo/lanzamiento inicial y no dispone aún de un dominio web adquirido.
**Decisión:**
1. Se adopta **Nodemailer** junto con **Gmail SMTP** (autenticación segura mediante Contraseña de Aplicación de 16 caracteres de Google) para los envíos transaccionales en entorno local y de lanzamiento inicial (permite hasta 500 correos/día sin costo y sin requerir dominio web verificado).
2. **Patrón Adapter / Desacoplamiento (`IEmailGateway`):**
   - Se crea el contrato genérico `IEmailGateway` con su token de inyección `EMAIL_GATEWAY` en `apps/backend/src/email/email.interface.ts`.
   - `EmailService` depende exclusivamente de `IEmailGateway`, ofreciendo una API limpia `enviar(destinatario, asunto, contenido, contenidoHtml?)`.
   - `SmtpGateway` implementa `IEmailGateway` encapsulando la lógica de transporte de Nodemailer.
   - Cuando se adquiera el dominio oficial de la barbería, la migración a un proveedor como Resend o Brevo consistirá únicamente en crear un `ResendGateway` y actualizar el binding en `EmailModule`, con **cero impacto** en el resto de la aplicación.
**Alternativas consideradas:**
- Resend / MailerSend / Brevo en fase inicial — descartados temporalmente por la restricción de validación obligatoria de dominio propio en DNS para enviar a clientes reales.
- Acoplar directamente `nodemailer` en servicios de reservas — descartado por violar el principio de inversión de dependencias y dificultar el reemplazo futuro.
**Impacto:** Implementado en `EmailModule`, `EmailService`, `SmtpGateway` (T-074) y listo para ser consumido en T-075 y T-076.
