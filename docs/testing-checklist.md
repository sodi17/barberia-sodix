# TESTING CHECKLIST — Guía de prueba manual para José

> Este documento es para ti, no para la IA. Después de cada tanda de tareas que mandes (1-2 horas ≈ 1-4 tareas de `backlog.md`), buscas el **CP** cuyo rango de `T-XXX` ya completaste, y lo pruebas tú mismo antes de seguir.
> **v2 — renumerado para el backlog de Vue + NestJS (`decisions.md` D-006/D-007). Los rangos `T-XXX` cambiaron respecto a la versión SvelteKit.**
>
> Cada CP: **Qué debería pasar** (comportamiento esperado) · **Cómo lo pruebo** (pasos concretos) · **Qué NO debería pasar** (errores típicos de esa parte).
>
> Si algo falla: dile al agente exactamente qué paso falló y qué esperabas. Si es ambiguo, que lo registre en `proposals.md` antes de seguir tocando código.

---

## Fase 0-1 · Configuración y base de datos

### CP-1 — T-001 a T-002 (monorepo base)
**Qué debería pasar:** el monorepo arranca con pnpm workspaces, y `apps/frontend`, `apps/backend` y `packages/shared` existen como paquetes conectados entre sí.
**Cómo lo pruebo:** desde la raíz, `pnpm install` no da error; `pnpm --filter frontend dev` levanta Vite; `pnpm --filter backend start:dev` levanta Nest; en cualquiera de las dos apps, importar algo de `packages/shared` (ej. un tipo) no da error de módulo no encontrado.
**Qué NO debería pasar:** que `apps/frontend` o `apps/backend` tengan su propio `node_modules` con versiones distintas de una misma dependencia compartida (revisa que el workspace esté bien configurado).

### CP-2 — T-003 a T-004 (Tailwind + shadcn-vue + lint)
**Qué debería pasar:** el frontend tiene los tokens de `ui.md` aplicados y ambas apps respetan las convenciones de lint.
**Cómo lo pruebo:** crea una página de prueba con un botón de shadcn-vue y confirma visualmente que usa los colores de `ui.md` §1.2 (vino tinto `#7A1F2B` y dorado `#C9A24B`, no el azul/gris por defecto); corre `pnpm run lint` en la raíz (debe correr sobre ambas apps) sin errores.
**Qué NO debería pasar:** que el lint de `apps/backend` (reglas de NestJS/Node) esté copiado y pegado igual en `apps/frontend` sin adaptarse a Vue.

### CP-3 — T-005 a T-007 (Postgres + Kysely + migraciones)
**Qué debería pasar:** Postgres corre en Docker, `apps/backend` se conecta vía el provider de Kysely, y el sistema de migraciones funciona.
**Cómo lo pruebo:** `docker compose up -d` levanta el contenedor; te conectas con un cliente de Postgres sin error; corres la migración de prueba y ves el cambio reflejado en la base (`\dt` en psql).
**Qué NO debería pasar:** que la conexión dependa de que `apps/backend` y Docker estén en el mismo `docker-compose.yml` de producción (en desarrollo, solo Postgres va en Docker — `architecture.md` §8.7 — Nest corre nativo con `pnpm`).

### CP-4 — T-008 a T-009 (testing + estructura de módulos)
**Qué debería pasar:** Vitest y Playwright corren, y existe la estructura de módulos de Nest de `architecture.md` §2.
**Cómo lo pruebo:** `pnpm run test` y `pnpm run test:e2e` corren en verde (aunque sean pruebas dummy); revisas que existan las carpetas `auth/`, `database/`, `payments/`, y los módulos vacíos `reservas/`, `servicios/`, `empleados/`, `horarios/`, `reportes/`, `configuracion/` dentro de `apps/backend/src/`.
**Qué NO debería pasar:** que falte algún módulo y el agente lo haya improvisado en otro lugar (ej. lógica de reservas metida dentro de `auth/`).

### CP-5 — T-010 a T-013 (usuarios, perfiles, servicios)
**Qué debería pasar:** existen las tablas `usuarios`, `perfiles_peluquero`, `servicios` con la extensión `btree_gist` instalada.
**Cómo lo pruebo:** `\dt` muestra las 3 tablas; `\d usuarios` muestra el enum `rol_usuario` y las columnas `UNIQUE` en `email`/`telefono`; insertas una fila de prueba a mano y confirmas que el trigger `updated_at` funciona.
**Qué NO debería pasar:** que falte el `UNIQUE` en email/teléfono, que el trigger no exista.

### CP-6 — T-014 a T-016 (horarios, excepciones, reservas + constraint)
**Qué debería pasar:** existe la tabla `reservas` con el `EXCLUDE CONSTRAINT` anti-solapamiento activo.
**Cómo lo pruebo:** `\d reservas` debe listar `no_solapamiento_peluquero` y `no_solapamiento_cliente`; inserta a mano (por SQL directo) dos reservas de prueba con el mismo `peluquero_id` y horarios que se crucen → la segunda inserción **debe fallar** con error de exclusión (`23P01`).
**Qué NO debería pasar:** que la segunda inserción se permita sin error — es la pieza más importante de todo el schema.

### CP-7 — T-017 a T-019 (pagos, configuración+seed, tipos Kysely)
**Qué debería pasar:** existe la tabla `pagos`, y `configuracion` tiene las 6 filas del seed con sus valores por defecto.
**Cómo lo pruebo:** `SELECT * FROM configuracion;` debe mostrar `porcentaje_abono=100`, `anticipacion_minima_horas=1`, `horizonte_maximo_dias=60`, `limite_cancelacion_horas=2`, `ventana_reserva_temporal_minutos=10`, `permitir_pago_en_local_reserva_manual=true`; revisa que `schema.ts` compile sin `any` y sin errores de TypeScript.
**Qué NO debería pasar:** que falte alguna fila del seed o tenga otro valor por defecto.

---

## Fase 2 · Autenticación y roles

### CP-8 — T-020 a T-022 (AuthModule + Guards + registro)
**Qué debería pasar:** puedes crear una cuenta de cliente y la contraseña se guarda hasheada, nunca en texto plano.
**Cómo lo pruebo:** llama `POST /api/auth/registro` (con Postman/Insomnia) con datos válidos; revisa la fila en `usuarios` — la columna `password_hash` debe verse como un hash (`$argon2...`), nunca la contraseña que escribiste; repite el registro con el mismo email → debe rechazarlo con un mensaje claro.
**Qué NO debería pasar:** contraseña en texto plano en la base, en logs de consola, o en la respuesta HTTP.

### CP-9 — T-023 a T-024 (login + rate limiting)
**Qué debería pasar:** puedes iniciar sesión, la cookie JWT se setea con las propiedades correctas, y el login se bloquea temporalmente tras varios intentos fallidos.
**Cómo lo pruebo:** `POST /api/auth/login` con la cuenta creada — revisa que la respuesta incluya la cookie `httpOnly`; sin esa cookie, `GET /api/reservas/mias` debe responder `401`; decodifica el JWT en [jwt.io](https://jwt.io) (pegando el valor de la cookie) y confirma que el header diga `"alg": "HS256"` (nunca `"none"`) y que el `exp` corresponda al tiempo de expiración que configuraste, no a una fecha absurdamente lejana; intenta 6-7 logins seguidos con contraseña incorrecta → debe bloquear o mostrar "demasiados intentos".
**Qué NO debería pasar:** que el JWT viaje en el body de la respuesta en vez de en una cookie `httpOnly` (si viaja en el body, es fácil que termine guardado en `localStorage`, lo cual `coding-standards.md` §3.1 prohíbe); `"alg": "none"` en el header del token; un `JWT_SECRET` corto o adivinable en tu `.env` (revísalo tú mismo, no algo que puedas ver "desde afuera").

### CP-10 — T-025 a T-026 (vistas de auth + perfil)
**Qué debería pasar:** el frontend Vue puede registrarse, loguearse y editar el perfil sin errores de CORS.
**Cómo lo pruebo:** con `apps/frontend` y `apps/backend` corriendo en paralelo (dos terminales), completa el formulario de `Registro.vue` y `Login.vue` desde el navegador — revisa la consola del navegador, no debe haber ningún error de CORS (confirma que el proxy de Vite, `architecture.md` §3.3, está funcionando); edita el perfil y confirma que se guardó.
**Qué NO debería pasar:** errores de CORS en consola (si aparecen, el proxy de `vite.config.ts` no está bien configurado).

---

## Fase 3 · Catálogo público

### CP-11 — T-027 a T-029 (servicios: endpoint + landing + vista)
**Qué debería pasar:** cualquier visitante, sin sesión, ve la landing y el catálogo de servicios.
**Cómo lo pruebo:** en incógnito, entra a la vista `Home.vue` y a `Servicios.vue` → deben verse los servicios de prueba que cargaste con nombre, duración y precio, obtenidos de `GET /api/servicios`.
**Qué NO debería pasar:** que pida login para ver estas vistas.

### CP-12 — T-030 a T-031 (peluqueros: endpoint + vista)
**Qué debería pasar:** la vista de peluqueros lista solo a los activos.
**Cómo lo pruebo:** desactiva uno a mano en la base (`activo = false`) → debe desaparecer de la vista sin recargar el servidor.
**Qué NO debería pasar:** que aparezca un peluquero desactivado.

---

## Fase 4 · Disponibilidad de horarios

### CP-13 — T-032 a T-034 (cálculo + endpoint + componente)
**Qué debería pasar:** el sistema calcula bien qué horarios están libres.
**Cómo lo pruebo:** define un horario de prueba (ej. lunes 9:00-13:00) para un peluquero; consulta `GET /api/disponibilidad` para ese lunes → deben devolver solo horarios dentro de ese rango; consulta un domingo (sin horario) → debe devolver una lista vacía; en el navegador, abre el wizard y confirma que `CalendarioDisponibilidad.vue` muestra lo mismo que devuelve el endpoint.
**Qué NO debería pasar:** horarios fuera del rango laboral, horarios ya pasados de hoy.

---

## Fase 5 · Reserva sin pago

### CP-14 — T-035 a T-038 (crear reserva + wizard pasos 1-3)
**Qué debería pasar:** completar el wizard hasta elegir horario crea una reserva `PENDIENTE_PAGO`.
**Cómo lo pruebo:** completa `Reservar.vue` hasta el paso 3 (sin pagar); revisa la tabla `reservas` — debe existir la fila con `estado = PENDIENTE_PAGO` y los snapshots de precio/duración ya copiados; confirma en las DevTools del navegador que el estado del wizard vive en el store de Pinia, no en variables sueltas de un componente.
**Qué NO debería pasar:** que la fila no tenga `precio_snapshot`/`duracion_snapshot_minutos`.

### CP-15 — T-039 a T-040 (bloqueo temporal + manejo de conflicto)
**Qué debería pasar:** el horario elegido se bloquea temporalmente para otros, y se libera solo si no se paga a tiempo.
**Cómo lo pruebo:** con la reserva de CP-14 sin pagar, intenta reservar el mismo horario desde otra cuenta → debe rechazarlo; espera el tiempo de `ventana_reserva_temporal_minutos` → el horario debe volver a estar libre.
**Qué NO debería pasar:** que el horario quede bloqueado para siempre si nunca se paga.

---

## Fase 6 · Pagos con Culqi (usa tarjetas de prueba, nunca reales en esta etapa)

### CP-16 — T-041 a T-043 (llaves + PagosService + cálculo de abono)
**Qué debería pasar:** el sistema calcula bien el monto de abono según `porcentaje_abono`.
**Cómo lo pruebo:** con `porcentaje_abono = 100`, el wizard debe pedir el precio completo del servicio; cámbialo a 50 en `configuracion` y crea una reserva nueva → debe pedir la mitad, mostrando el resto como "saldo a pagar en el local".
**Qué NO debería pasar:** que el cálculo se equivoque con decimales (revisa que uses `NUMERIC`, no `float`).

### CP-17 — T-044 a T-045 (widget Culqi + endpoint de cobro)
**Qué debería pasar:** pagar con una tarjeta de prueba aprobada confirma la reserva, y un doble clic en "Pagar" nunca genera un cobro duplicado.
**Cómo lo pruebo:** paga con una tarjeta de prueba **aprobada** de Culqi → la reserva pasa a `CONFIRMADA`; revisa la tabla `pagos` — debe tener `estado = APROBADO` y `culqi_charge_id`, **sin ningún dato de tarjeta guardado**; haz doble clic rápido en el botón "Pagar" (o, más confiable, usa las DevTools para mandar `POST /api/pagos` dos veces seguidas con el mismo `reservaId`) — revisa que solo exista **una fila** en `pagos` para esa reserva, no dos.
**Qué NO debería pasar:** número de tarjeta, CVV o fecha de expiración en cualquier columna de tu base de datos; dos cargos en el panel de Culqi para la misma reserva; el botón "Pagar" quedando clickeable mientras la petición está en curso.

### CP-18 — T-046 a T-048 (webhook + rate limiting + confirmación) — el más crítico de todos
**Qué debería pasar:** el webhook es la fuente de verdad final, y es idempotente.
**Cómo lo pruebo:** paga con una tarjeta de prueba **rechazada** → la reserva no debe confirmarse y el horario debe liberarse; verifica que `POST /api/webhooks/culqi` sin la firma correcta (revisada por `CulqiSignatureGuard`) responda `401` sin procesar nada; mándalo dos veces con la misma firma válida → no debe duplicar el pago.
**Qué NO debería pasar:** una reserva `CONFIRMADA` sin pago `APROBADO`, un webhook duplicado que rompa el estado.

---

## Fase 7 · Gestión de reservas del cliente

### CP-19 — T-049 a T-050 (mis reservas: listado + detalle)
**Qué debería pasar:** el cliente ve solo sus propias reservas.
**Cómo lo pruebo:** con dos cuentas de cliente distintas, cada una debe ver solo las suyas en `MisReservas.vue`; llama `GET /api/reservas/:id` con el ID de una reserva ajena → debe responder `403` o `404`, nunca los datos.
**Qué NO debería pasar:** que una cuenta vea reservas de otra cambiando el ID en la URL o en la llamada al endpoint.

### CP-20 — T-051 a T-052 (cancelar + reprogramar)
**Qué debería pasar:** cancelar dentro de plazo reembolsa; fuera de plazo, lo bloquea.
**Cómo lo pruebo:** cancela una reserva con fecha lejana → debe reembolsar automáticamente (revisa `pagos.estado = REEMBOLSADO`); crea una reserva dentro de las próximas 2 horas e intenta cancelarla → la UI debe impedirlo; reprograma una reserva → debe crear una nueva vinculada por `reserva_origen_id`.
**Qué NO debería pasar:** reembolso sobre el precio total cuando el abono fue parcial.

---

## Fase 8 · Panel del peluquero

### CP-21 — T-053 a T-054 (agenda + detalle/acciones)
**Qué debería pasar:** cada peluquero ve solo su propia agenda.
**Cómo lo pruebo:** con dos peluqueros de prueba, el Peluquero A no debe poder ver ni acceder por el endpoint a una cita del Peluquero B; marca una cita como completada → el cambio debe reflejarse también en el panel de administrador.
**Qué NO debería pasar:** acceso cruzado entre agendas de distintos peluqueros.

### CP-22 — T-055 a T-056 (bloqueos de horario + perfil)
**Qué debería pasar:** un bloqueo de horario hace que ese bloque no aparezca disponible.
**Cómo lo pruebo:** crea un bloqueo de 13:00-14:00 → consulta `GET /api/disponibilidad` ese día → ese rango no debe aparecer.
**Qué NO debería pasar:** que el bloqueo no se refleje en el endpoint de disponibilidad.

---

## Fase 9 · Administrador — catálogo y equipo

### CP-23 — T-057 a T-059 (servicios crear/editar + empleados crear)
**Qué debería pasar:** el CRUD de servicios y el alta de empleados funcionan de punta a punta.
**Cómo lo pruebo:** crea un servicio nuevo → debe aparecer en `Servicios.vue` y en el wizard; crea un peluquero nuevo → debe poder iniciar sesión con rol `PELUQUERO`.
**Qué NO debería pasar:** que un servicio nuevo no aparezca en el catálogo público de inmediato.

### CP-24 — T-060 a T-062 (baja lógica + horario + excepciones)
**Qué debería pasar:** desactivar nunca borra el historial, y el horario/excepciones se reflejan en disponibilidad.
**Cómo lo pruebo:** desactiva un servicio usado en una reserva ya existente → la reserva debe seguir mostrando ese servicio con su nombre/precio (snapshot, RN-09); crea una excepción de "cierre" para una fecha → ese día no debe tener horarios disponibles.
**Qué NO debería pasar:** una reserva histórica que pierda el nombre del servicio al desactivarlo.

---

## Fase 10 · Administrador — reservas y calendario

### CP-25 — T-063 a T-065 (calendario + vista mobile + listado)
**Qué debería pasar:** el administrador ve todas las reservas de todos los peluqueros.
**Cómo lo pruebo:** `AdminCalendario.vue` debe mostrar reservas de distintos peluqueros a la vez; pruébalo también desde el celular → debe verse el selector "un peluquero a la vez".
**Qué NO debería pasar:** una grilla multi-columna ilegible en pantalla angosta.

### CP-26 — T-066 a T-068 (reserva manual + reasignar + cancelar/reembolsar)
**Qué debería pasar:** la reserva manual respeta el parámetro configurable de pago en el local.
**Cómo lo pruebo:** con `permitir_pago_en_local_reserva_manual = true`, crea una reserva manual y márcala pagada en el local sin pasar por Culqi → debe quedar `CONFIRMADA`; cambia el parámetro a `false` y repite → ahora debe exigir el pago vía Culqi; reasigna una reserva a un peluquero que ya tiene algo en ese horario → debe rechazarlo (mismo `EXCLUDE CONSTRAINT` de CP-6).
**Qué NO debería pasar:** que el parámetro no tenga ningún efecto real en el flujo.

---

## Fase 11 · Clientes, reportes y configuración

### CP-27 — T-069 a T-071 (clientes + reportes: servicios)
**Qué debería pasar:** los números de los reportes coinciden con la realidad, y desactivar un cliente le impide loguearse.
**Cómo lo pruebo:** cuenta a mano cuántas reservas `COMPLETADA` hay en la base para un período → debe coincidir con lo que calcula `ReportesService`; desactiva un cliente → esa cuenta no debe poder loguearse más.
**Qué NO debería pasar:** números de reporte que no coincidan con un conteo manual simple.

### CP-28 — T-072 a T-073 (vista de reportes + configuración)
**Qué debería pasar:** cambiar un parámetro global no afecta lo ya confirmado.
**Cómo lo pruebo:** cambia `porcentaje_abono` en `AdminConfiguracion.vue` → una reserva nueva debe usar el valor nuevo; una reserva ya `CONFIRMADA` antes del cambio no debe alterarse.
**Qué NO debería pasar:** que cambiar la configuración global reescriba reservas pasadas.

---

## Fase 12 · Notificaciones (solo si se implementa)

### CP-29 — T-074 a T-077
**Qué debería pasar:** llega un email al confirmar y al cancelar una reserva.
**Cómo lo pruebo:** paga una reserva de prueba con tu correo real → debe llegar un email de confirmación con los datos correctos; cancélala → debe llegar el de cancelación/reembolso.
**Qué NO debería pasar:** que falte la fecha/hora en el correo, o que tarde varios minutos en llegar.

---

## Fase 13 · Responsive y accesibilidad

### CP-30 — T-078 a T-081
**Qué debería pasar:** todo se usa bien desde un celular real y navegando solo con teclado.
**Cómo lo pruebo:** haz el flujo completo de reserva + pago desde tu propio celular; navega el sitio en desktop usando solo Tab/Enter → el foco debe verse siempre claramente.
**Qué NO debería pasar:** elementos cortados o inalcanzables en pantalla angosta, foco invisible.

---

## Fase 14 · Seguridad (hardening)

### CP-31 — T-082 a T-084 (headers + CORS + privilegios DB)
**Qué debería pasar:** las protecciones básicas están activas de verdad, no solo en el documento.
**Cómo lo pruebo:** en DevTools → Network, revisa los *Response Headers* de cualquier respuesta de la API → deben aparecer `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options` (via `helmet`); intenta llamar a la API desde un origen distinto al del frontend (ej. con `fetch` desde la consola del navegador en otra pestaña de otro dominio) → debe rechazarlo por CORS; revisa que el usuario de Postgres en producción no sea el superusuario.
**Qué NO debería pasar:** headers ausentes, CORS abierto a cualquier origen (`*`).

### CP-32 — T-085 a T-087 (logs + audit + checklist retroactivo)
**Qué debería pasar:** no quedan vulnerabilidades críticas conocidas ni datos sensibles en logs.
**Cómo lo pruebo:** revisa logs tras un login y un pago → sin contraseñas ni tokens completos; corre `pnpm audit` → sin críticas/altas sin resolver; repasa el checklist de `coding-standards.md` §3.15 sobre las tareas de reservas y pagos ya hechas.
**Qué NO debería pasar:** vulnerabilidades altas ignoradas "para después".

---

## Fase 15 · Pruebas automatizadas

### CP-33 — T-088 a T-090 (unitarias)
**Qué debería pasar:** las pruebas unitarias realmente verifican las reglas de negocio, usando inyección de dependencias para mockear Repositories.
**Cómo lo pruebo:** corre `pnpm run test` → deben aparecer nombres de prueba que mencionen `RN-01`, `RN-12`, etc.; comenta a propósito la validación de solapamiento en el Service → la prueba correspondiente debe **fallar**.
**Qué NO debería pasar:** pruebas que pasan sin importar qué tan roto esté el código.

### CP-34 — T-091 a T-094 (e2e)
**Qué debería pasar:** los flujos completos funcionan de principio a fin, con frontend y backend corriendo juntos.
**Cómo lo pruebo:** corre `pnpm run test:e2e` (Playwright levantando ambas apps) → debe completar reserva+pago, cancelación+reembolso, gestión de agenda, y creación/reasignación de administrador, todo automatizado.
**Qué NO debería pasar:** pruebas e2e que se salten pasos reales (ej. que inserten el estado final directo en la base en vez de pasar por la UI).

---

## Fase 16 · Optimización y despliegue

### CP-35 — T-095 a T-098 (índices + build + Dockerfile + docker-compose.prod.yml + Caddy, probado local)
**Qué debería pasar (T-095):** las queries más frecuentes usan índices, no *sequential scan*.
**Cómo lo pruebo (T-095):** con datos de prueba suficientes, corre `EXPLAIN ANALYZE` sobre la query real de la agenda de un peluquero — debe aparecer `Index Scan`.

**Qué debería pasar (T-096 a T-098):** el stack completo de producción (Caddy + app + Postgres) levanta con un solo comando, con Nest sirviendo el build de Vue.
**Cómo lo pruebo:** corre `pnpm --filter frontend build` y `pnpm --filter backend build`, luego `docker compose -f docker-compose.prod.yml up -d --build`; entra a `http://localhost` y confirma que la app responde a través de Caddy; confirma que la misma respuesta incluye tanto el HTML/JS del build de Vue como que `/api/*` responde correctamente desde el mismo origen; corre `docker history <imagen-de-la-app>` y revisa que no aparezca ningún secreto; corre `docker exec <contenedor-app> whoami` — debe responder `node`; crea una reserva de prueba, reinicia el stack (`down && up`) — la reserva debe seguir existiendo.
**Qué NO debería pasar:** que la app responda si le pegas directo al puerto interno saltándote Caddy; cualquier secreto visible en `docker history`; `whoami` devolviendo `root`; datos perdidos tras el reinicio.

### CP-36 — T-099 a T-101 (despliegue real, firewall, backups, smoke test)
**Qué debería pasar:** producción en el VPS real se comporta igual que la prueba local del CP-35, con datos y llaves reales, HTTPS válido, firewall real, y backups funcionando.
**Cómo lo pruebo:** entra al dominio real por HTTPS y confirma que el candado del navegador sea válido; repite el flujo de pago (CP-17/18) ya en producción; corre `sudo iptables -L -n` en el VPS y confirma que Docker no haya abierto puertos extra que `ufw` no refleje; reinicia el VPS completo (`sudo reboot`) y confirma que los tres contenedores vuelven a levantar solos; confirma que existe un backup reciente de la base **fuera del VPS** y que sabes restaurarlo; revisa que las variables de entorno de producción tengan las llaves **reales** de Culqi, no las de sandbox.
**Qué NO debería pasar:** llaves de prueba olvidadas en producción, backups que solo existen en el mismo VPS, certificado HTTPS inválido, cualquier puerto abierto en `iptables` que no esperabas, el sistema caído después de un reinicio del VPS.

---

## Fase 2.5 · Login con Google (agregada después de completar la Fase 2)

### CP-37 — T-102 a T-105 (login social)
**Qué debería pasar:** un cliente puede registrarse/iniciar sesión con su cuenta de Google, y el sistema nunca crea ni vincula cuentas de `PELUQUERO`/`ADMINISTRADOR` por esta vía.
**Cómo lo pruebo:**
1. Entra a `/api/auth/google` desde el navegador (no con Postman, tiene que ser navegador real para completar el consentimiento de Google) con una cuenta de Gmail que **nunca** hayas usado en el sistema → debe crear un usuario nuevo con `rol='CLIENTE'`, redirigirte ya logueado, y en la base debe existir la fila en `cuentas_externas` vinculada a ese usuario.
2. Revisa en la base que ese usuario nuevo tenga `password_hash = NULL`.
3. Cierra sesión y repite el login con Google con la misma cuenta → debe reconocerla (no crear un usuario duplicado), usando el registro existente en `cuentas_externas`.
4. Regístrate manualmente primero con email/contraseña normal usando un email real de Gmail que controles, luego cierra sesión e intenta "Continuar con Google" con esa misma cuenta de Gmail → debe **vincular** la cuenta de Google a ese usuario ya existente (mismo `usuario_id`), no crear uno nuevo.
5. Confirma en la base que después del paso 4 exista una sola fila en `usuarios` con ese email, y una fila en `cuentas_externas` apuntando a ella.
6. Limpia los usuarios de prueba creados en esta verificación.

**Qué NO debería pasar:** que el login con Google alguna vez cree un usuario con `rol` distinto de `CLIENTE`; que se creen dos usuarios distintos para la misma persona (uno manual, uno de Google) en vez de vincularse; que el `GOOGLE_CLIENT_SECRET` aparezca en algún log o en el bundle del frontend (revísalo en las DevTools del navegador, pestaña Network/Sources).
