# CODING STANDARDS — Convenciones y Seguridad

> **Estado:** Aprobado — Fuente única de verdad sobre "cómo se escribe el código" y "cómo se protege el sistema".
> Aplica a **toda** tarea del backlog, sin excepción. Si una tarea no puede cumplir alguna regla de seguridad de este documento, no se da por terminada — se crea una entrada en `proposals.md` explicando el impedimento, no se hace un atajo silencioso.

---

## 1. Convenciones generales (ya esbozadas en `architecture.md`, aquí en detalle)

- TypeScript estricto (`strict: true` en `tsconfig.json`). **Cero** usos de `any` — si un tipo es genuinamente desconocido, se usa `unknown` y se angosta con un type guard o un `.parse()` de Zod.
- Todo dato que entra al sistema (formulario, query param, body de un endpoint, webhook) se valida con **Zod** antes de tocar cualquier lógica de negocio. Nunca se confía en que el frontend ya validó.
- Un **Service** por módulo de dominio (`reserva.service.ts`, `pago.service.ts`, `empleado.service.ts`, `servicio.service.ts`, `horario.service.ts`, `configuracion.service.ts`). El Service es el único lugar donde vive lógica de negocio (reglas `RN-XX` de `spec.md`).
- Un **Repository** por entidad de `database.md`, y es el único lugar donde se escriben queries de Kysely. Ningún Service ni Controller arma SQL/queries directamente.
- Un **Controller** por módulo de Nest (`architecture.md` §2) — solo recibe la petición, delega al Service, y devuelve la respuesta. Nunca contiene lógica de negocio.
- Nombres: español para conceptos de dominio (`Reserva`, `Peluquero`, `Servicio`, `Pago`, `Abono`), inglés para términos puramente técnicos (`Repository`, `Service`, `middleware`). No mezclar los dos criterios en un mismo nombre.
- Código limpio y sin duplicación — si una misma validación o transformación aparece en dos lugares, se extrae a `lib/utils/` o al validador Zod compartido correspondiente.
- Un commit por tarea del backlog (~1 hora de trabajo), con mensaje que referencia la tarea (ej. `feat(reservas): validar solapamiento de horario — backlog#12`).

---

## 2. Testing

- **Vitest**: cada Service nuevo lleva pruebas unitarias que cubran, como mínimo, sus reglas de negocio (`RN-XX`) asociadas — no hace falta perseguir 100% de cobertura, pero toda regla de `spec.md` sección 4 debe tener al menos una prueba (criterio de aceptación de `spec.md`, sección 9).
- **Playwright**: un flujo e2e por caso de uso principal de `spec.md` sección 5 (reservar, cancelar, pagar, marcar completada, crear servicio, etc.), no uno por cada variante mínima.
- Ninguna tarea se marca terminada sin correr `pnpm run test` y `pnpm run test:e2e` en verde (regla ya definida en la sección 8 original del flujo del proyecto: "ejecuta pruebas y corrige errores antes de finalizar").

---

## 3. Seguridad

Esta sección es la que responde a "cómo evitamos los bugs/ataques comunes". Se organiza por tipo de riesgo, con lo mínimo necesario y aplicable a un proyecto de este tamaño — no es una certificación PCI-DSS completa (eso lo cubre Culqi por nosotros, ver 3.8), pero sí cubre los errores más comunes y más costosos.

### 3.1 Autenticación y sesiones
- Contraseñas: hash con **argon2id** (preferido) o **bcrypt** con costo ≥ 12, nunca MD5/SHA1/SHA256 planos. Nunca se loguea ni se muestra la contraseña en texto plano en ningún punto, incluyendo logs de error.
- Requisito mínimo de contraseña: 8 caracteres. No se pide complejidad excesiva (mayúscula+símbolo+número obligatorio) — eso empuja a contraseñas predecibles tipo `Peluqueria1!`; en su lugar se prioriza longitud.
- Sesión vía JWT propio (`@nestjs/jwt`, `architecture.md` §1.5), cookie `httpOnly`, `secure` (solo HTTPS) y `SameSite=Lax`. Nunca se guarda el JWT en `localStorage`.
- **Algoritmo de firma fijado explícitamente a `HS256`** en la configuración de `@nestjs/jwt` (nunca dejar que la librería decida por defecto, y nunca aceptar `alg: none`) — sin esto, el token queda expuesto a ataques de "algorithm confusion", una vulnerabilidad real y documentada de JWT donde un atacante fuerza al servidor a validar con un algoritmo distinto al que se firmó.
- **`JWT_SECRET` con mínimo 32 caracteres aleatorios** (256 bits), generado con algo como `openssl rand -base64 32` — nunca una frase memorable ni una palabra corta; un secreto débil anula toda la protección del token sin importar qué tan bien esté implementado el resto.
- Tiempo de expiración de sesión razonable (ej. 7 días con renovación en cada visita), no sesiones eternas.
- **Limitación real de "cerrar sesión" con JWT** (a diferencia de sesiones de base de datos): el JWT es *stateless*, así que hacer logout solo borra la cookie del navegador — si alguien copió el token antes de ese momento (ej. robado por XSS, aunque ya mitigado en §3.5), **ese token sigue siendo válido hasta que expire por sí solo**, el logout no lo invalida del lado del servidor. Para este proyecto se acepta esta limitación dado el volumen (no se implementa una lista de tokens revocados/blacklist en v1, sería sobre-ingeniería) — pero el tiempo de expiración corto de arriba es la mitigación real, no cosmética, de este riesgo.
- **Nest/Express detrás de proxy (`architecture.md` §8):** corriendo detrás de Caddy — o de un túnel externo con un dominio que cambia, como el de `setup.md` §16 — hay que habilitar `app.set('trust proxy', 1)` (Express, por debajo de Nest) para que el servidor lea correctamente los headers `X-Forwarded-Proto`/`X-Forwarded-For` del proxy; sin esto, la cookie `secure` puede rechazarse por creer que la conexión no es HTTPS aunque sí lo sea, y el rate limiting por IP (§3.9) puede terminar contando todas las peticiones como si vinieran de una sola IP (la del proxy).
- Rate limiting en `/api/auth/login` y `/api/auth/registro`: máximo intentos razonable por IP/usuario en una ventana de tiempo (ej. 5 intentos / 10 minutos), para frenar fuerza bruta. Se implementa como Guard/middleware de Nest, sin necesidad de un servicio externo para este volumen — **supone que la app corre en un único contenedor** (`architecture.md` §8.1); si en el futuro se escala a varias réplicas, este contador en memoria deja de ser confiable y hay que moverlo a un almacén compartido (ej. Redis) antes de escalar, no después.

### 3.2 Autorización (control de acceso) — incluye prevención de IDOR
- `AuthGuard` + `RolesGuard` (`api.md` §2) son la **primera** barrera, no la única. Cada Service vuelve a validar que el usuario de la sesión sea dueño del recurso o tenga el rol correcto antes de ejecutar la operación (RN-11) — nunca se confía en que "si llegó hasta el Service, ya está autorizado".
- Esto es, específicamente, la prevención de **IDOR** (*Insecure Direct Object Reference*): el error de asumir que si alguien conoce el `id` de una reserva/pago/usuario (visible en la URL, ej. `/api/reservas/abc-123`), tiene derecho a verlo o modificarlo. Cambiar un ID en la URL nunca debe alcanzar para acceder al recurso de otra persona.
- Ejemplo concreto: `ReservasService.cancelar(reservaId, usuarioId)` siempre revisa que `reserva.cliente_id === usuarioId` (o que el llamador sea administrador) **dentro del Service**, aunque el Controller ya esté protegido por `@Roles()`.
- Nunca se decide qué mostrar/ocultar en la UI de Vue como única medida de seguridad (ej. ocultar un botón de admin con `v-if` no reemplaza la validación en el Service — cualquiera puede llamar al endpoint directamente con el token correcto).

### 3.3 Validación de entradas — incluye prevención de mass assignment
- Todo Controller valida su `body`/`params`/`query` con un Pipe + schema Zod de `packages/shared` antes de que el Service reciba el dato. Ningún dato "crudo" del request llega al Service.
- Los schemas Zod se definen con `.strict()` (rechaza campos no declarados en vez de ignorarlos en silencio) — esto previene **mass assignment**: que alguien mande, por ejemplo, `{ nombre: "...", rol: "ADMINISTRADOR" }` en el body de un registro de cliente, intentando colar un campo que no debería poder setear. Con `.strict()`, esa petición se rechaza en vez de crear silenciosamente un usuario con permisos que nunca debió tener.
- Los mismos schemas Zod se reutilizan en el frontend con VeeValidate para validación instantánea — pero la validación del backend es la que realmente protege, la del cliente es solo UX. Al compartir el schema desde `packages/shared`, no hay forma de que ambos lados queden desincronizados.

### 3.4 Inyección SQL
- Kysely parametriza automáticamente todos los valores — nunca se concatenan strings para armar SQL (`sql\`...\`` solo se usa para fragmentos fijos del schema en migraciones, nunca con interpolación de datos de usuario).
- Ningún Repository arma queries con template strings que incluyan variables del usuario directamente; todo pasa por los métodos tipados de Kysely (`.where('columna', '=', valor)`), que ya escapan correctamente.

### 3.5 XSS (Cross-Site Scripting)
- Vue escapa el contenido por defecto (`{{ variable }}`); la directiva `v-html` está **prohibida** salvo un único caso justificado y documentado (por ahora, ninguno identificado en `spec.md`) — si aparece la necesidad, pasa primero por `proposals.md`.
- Content-Security-Policy configurado a nivel de Nest (middleware, ej. `helmet`) o del `Caddyfile` (`architecture.md` §8), restringiendo scripts a los orígenes necesarios (el propio dominio + Culqi).

### 3.6 CSRF
A diferencia de un framework full-stack, acá el frontend (Vue) y el backend (Nest) son dos aplicaciones genuinamente distintas — no hay protección automática de origen incluida "gratis" como la que daba SvelteKit para sus Form Actions. Dos medidas, ninguna opcional:
- **CORS restringido explícitamente** en Nest (`enableCors({ origin: [...] })`) a los orígenes reales del frontend — nunca `origin: '*'` ni `origin: true` sin lista. En desarrollo, el proxy de Vite (`architecture.md` §3.3) hace que esto casi ni se note; en producción, mismo origen (Nest sirve el build de Vue), así que la lista de orígenes permitidos es mínima.
- **`SameSite=Lax` en la cookie del JWT** ya bloquea el envío de la cookie en peticiones `POST`/`PATCH`/`DELETE` iniciadas desde otro sitio (no solo en teoría — es el comportamiento estándar del navegador para cookies `Lax`), que es el vector clásico de CSRF. Con esto + CORS restringido, no se necesita un token CSRF manual adicional para el tamaño de este proyecto.

### 3.7 Secretos y variables de entorno
- `.env` nunca se commitea (`.gitignore` desde la tarea de configuración inicial). Se mantiene un `.env.example` con las claves sin valores, como referencia.
- `CULQI_SECRET_KEY`, `CULQI_WEBHOOK_SECRET`, `DATABASE_URL` y `JWT_SECRET` solo existen como variables de entorno de `apps/backend` — **nunca** se exponen al bundle del frontend (en el monorepo, esto significa que nunca se importan en código de `apps/frontend`; solo en `apps/backend/src/`, nunca con el prefijo `VITE_` que sí expone una variable al navegador).
- Solo `CULQI_PUBLIC_KEY` es segura de exponer en el frontend (está diseñada para eso).
- **Específico de Docker (producción, `architecture.md` §8):** ningún secreto se pasa como `ARG`/`ENV` del `Dockerfile` en tiempo de build — queda grabado en el historial de capas de la imagen (`docker history` lo revela) aunque no esté en el contenedor final corriendo. Todos los secretos se inyectan como variables de entorno de Docker Compose en tiempo de ejecución (`environment:` / `env_file`).
- **`.dockerignore` obligatorio** desde la misma tarea en que se escribe el `Dockerfile` (T-094): debe excluir al menos `.env`, `.env.*`, `node_modules/`, `.git/`. Sin esto, un `COPY . .` en el `Dockerfile` copia tu `.env` local (con secretos reales de las pruebas) directo dentro de la imagen, sin pasar por ningún build arg — el mismo problema por otra puerta.

### 3.8 Seguridad en pagos y Arquitectura Modular (refuerzo de RN-16 y D-015)
- **Arquitectura Desacoplada (Adapter Pattern):** El backend interactúa con pasarelas de pago a través de la interfaz `IPaymentGateway` (`PAYMENT_GATEWAY`). La lógica de reservas y pagos (`PagosService`) nunca se acopla a las SDKs ni endpoints de un proveedor específico, permitiendo cambiar o alternar entre Culqi y Mercado Pago sin modificar el dominio.
- El backend nunca recibe número de tarjeta completo, CVV ni fecha de expiración — solo el token que genera el propio Culqi en el navegador del cliente. Esto delega el cumplimiento PCI-DSS a Culqi.
- La firma del webhook de Culqi (`CULQI_WEBHOOK_SECRET`) se valida **siempre** antes de procesar el payload — un `POST` a `/api/webhooks/culqi` sin firma válida se rechaza con `401`, sin ejecutar ninguna lógica.
- El procesamiento del webhook es **idempotente**: si Culqi reintenta el mismo evento (les pasa cuando su primer intento no recibe `200 OK` a tiempo), procesarlo dos veces no debe duplicar ni corromper el estado de la reserva/pago.
- **`POST /api/pagos` también debe ser idempotente, no solo el webhook** — este es un caso distinto y falta cubrirlo: si el usuario hace doble clic en "Pagar", o su conexión falla y el navegador reintenta la petición solo, el frontend puede mandar la misma petición de cobro dos veces. Se usa el propio `reservaId` (ya único, con `UNIQUE` en `pagos.reserva_id` según `database.md` §5.7) como clave de idempotencia: antes de llamar a Culqi, el `PagosService` revisa si ya existe un pago `APROBADO` o `PENDIENTE` para esa reserva — si ya existe, responde con el resultado del intento anterior en vez de generar un cobro nuevo. Esta es la protección real del lado del servidor; la del frontend (ver `ui.md` §6, estado "procesando") es solo la primera línea de defensa, no la única.
- Nunca se loguea el token de pago completo ni datos de la respuesta de Culqi que puedan contener información sensible — como máximo, el `culqi_charge_id` y el estado.

### 3.9 Rate limiting en endpoints sensibles
Además de `/api/auth/login` (3.1), se limita:
- `/api/pagos`: máximo de intentos de pago por reserva (ej. 5), para evitar que alguien intente "adivinar" tokens o abuse del endpoint.
- `POST /api/reservas`: límite razonable por usuario/IP para evitar que un script bloquee horarios masivamente sin pagar (abuso de la "reserva en firme temporal", RN-12).

### 3.10 Headers de seguridad HTTP
Configurados una sola vez, aplican a toda la app — se pueden fijar como middleware de Nest (ej. con `helmet`, portable, funciona igual sin importar el proxy) o en el `Caddyfile` (`architecture.md` §8.1); no hace falta duplicarlos en ambos lados, basta con elegir uno y ser consistente:
- `Strict-Transport-Security` (fuerza HTTPS — con Caddy, HTTPS automático ya lo cubre en gran parte)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY` (o `frame-ancestors 'none'` en el CSP) — evita que el sitio se cargue dentro de un iframe ajeno (clickjacking).
- `Referrer-Policy: strict-origin-when-cross-origin`

### 3.11 Principio de menor privilegio en la base de datos
- El usuario de PostgreSQL que usa la app en producción **no** es el superusuario/dueño de la base — tiene solo los permisos que necesita (`SELECT`/`INSERT`/`UPDATE`/`DELETE` sobre sus tablas), no permisos de `DROP`/`ALTER` fuera del proceso de migraciones.
- Las migraciones (que sí necesitan `CREATE`/`ALTER`) corren con un usuario aparte, usado solo en el momento de migrar, no en la conexión de la app en caliente.

### 3.12 Manejo de errores y logging
- Nunca se devuelve un stack trace ni un mensaje de error interno de PostgreSQL/Kysely al cliente — se traduce siempre a un mensaje de `code`/`message` como en `api.md` sección 3.
- Los logs de servidor no incluyen contraseñas, tokens de pago, ni el `password_hash` completo.
- Errores inesperados (no previstos por la lógica de negocio) se registran del lado del servidor para poder depurarlos, pero al cliente solo le llega un mensaje genérico y seguro ("Algo salió mal, intenta de nuevo").

### 3.13 Dependencias
- `pnpm audit` (o equivalente) se corre periódicamente, no solo al inicio del proyecto — se agrega como tarea recurrente del backlog, no como algo que se hace una vez y se olvida.
- No se agregan dependencias nuevas sin autorización (regla ya definida en la sección 8 original de reglas del agente) — esto también es una medida de seguridad: cada paquete nuevo es superficie de ataque potencial (supply chain).

### 3.14 Subida de archivos (foto de perfil de peluquero, F-24)
- Se valida tipo MIME real (no solo la extensión del archivo) y tamaño máximo (ej. 5MB) antes de aceptar la subida.
- Las imágenes subidas se sirven desde un dominio/ruta que no ejecuta código (nunca se interpretan como script), y se re-procesan (resize) del lado del servidor en vez de servir el archivo tal cual llegó, para eliminar metadata y posibles payloads ocultos.

### 3.15 Checklist de seguridad antes de cerrar una tarea del backlog
Toda tarea que toque autenticación, pagos, datos de otro usuario, o un endpoint nuevo, pasa por esta lista antes de darse por terminada:

- [ ] ¿Este endpoint/action valida el rol y la propiedad del recurso en el Service, no solo en la ruta?
- [ ] ¿Todo input pasa por un schema Zod?
- [ ] ¿Alguna query se armó con un string interpolado en vez de Kysely tipado?
- [ ] ¿Se expuso alguna variable de entorno sensible al bundle del cliente?
- [ ] ¿Los mensajes de error que ve el usuario evitan detalles internos del sistema?
- [ ] Si toca pagos: ¿se validó la firma del webhook? ¿el flujo del webhook es idempotente? ¿`POST /api/pagos` también es idempotente por `reservaId` (§3.8), no solo el webhook?
- [ ] ¿El schema Zod de este endpoint usa `.strict()` para evitar mass assignment (§3.3)?
- [ ] Si el endpoint recibe un `id` en la URL o el body: ¿el Service confirma que el usuario sea dueño del recurso, no solo que el `id` exista (IDOR, §3.2)?
- [ ] Si toca login social: ¿el rol quedó forzado a `CLIENTE` en el código, sin depender de ningún dato que venga de Google (§3.16)? ¿la vinculación automática de cuenta revisa `email_verified`?

### 3.16 Seguridad del login social (Google, F-43)
- **El rol siempre es `CLIENTE`, fijado en el código del `AuthService`, nunca leído de la respuesta de Google ni de ningún dato de entrada** (RN-18). Aunque Google no manda un campo "rol", esto se deja como regla explícita para que nadie, en ninguna refactorización futura, conecte este flujo a la creación de `PELUQUERO`/`ADMINISTRADOR`.
- **Vinculación automática de cuenta solo con `email_verified: true`** de la respuesta de Google — nunca se vincula una cuenta de Google a un usuario ya existente basándose solo en que el email coincida como texto, sin esa confirmación (RN-18). Sin este chequeo, alguien podría registrar una cuenta de Google con un email que no controla realmente (en proveedores que no verifican) e intentar "reclamar" la cuenta de otra persona.
- El `state` parameter del flujo OAuth (protección CSRF propia del protocolo) lo maneja `passport-google-oauth20` automáticamente — no se desactiva ni se reemplaza por una implementación manual.
- `GOOGLE_CLIENT_SECRET` sigue la misma regla que el resto de secretos (§3.7): nunca en el bundle del frontend, nunca como build arg de Docker.
- El endpoint de callback (`GET /api/auth/google/callback`) no lleva `AuthGuard` (todavía no hay sesión en ese punto del flujo) — su única protección es que el código de autorización solo es válido si viene realmente de Google, verificado por la librería de Passport, no por el propio código de la app.

---

## 4. Qué NO incluye este documento (a propósito)

- ❌ Auditoría de seguridad externa / pentest formal — razonable para una fase posterior al lanzamiento, no para el desarrollo inicial de una peluquería.
- ❌ Cumplimiento PCI-DSS propio — se delega enteramente a Culqi al no tocar nunca datos de tarjeta (3.8).
- ❌ WAF (Web Application Firewall) dedicado o servicio anti-DDoS aparte — para este volumen, las protecciones de la plataforma de hosting elegida (a definir en `decisions.md`) más el rate limiting básico (3.9) alcanzan.
- ❌ Autenticación multifactor (2FA) — no es un requisito de `spec.md`; si se vuelve necesario (ej. para el rol administrador), se evalúa en `proposals.md`.
