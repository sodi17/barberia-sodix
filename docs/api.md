# API — Endpoints REST (NestJS)

> **Estado:** Aprobado — Fuente única de verdad sobre "qué endpoints existen y qué hacen". **v2 — reemplaza la versión basada en SvelteKit Actions.**
> A diferencia de la versión anterior, ahora **todo** es un endpoint REST explícito — no hay Form Actions ni renderizado en servidor. El frontend Vue (SPA) llama a cada uno de estos vía `fetch`/`axios` desde `apps/frontend/src/lib/api/`.

---

## 1. Convención general de cada endpoint (NestJS)

Cada endpoint sigue el mismo patrón, sin excepciones:

```typescript
@Controller('reservas')
export class ReservasController {
  constructor(private readonly reservasService: ReservasService) {}

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('CLIENTE')
  crear(@Body(new ZodValidationPipe(crearReservaSchema)) dto: CrearReservaDto, @CurrentUser() user: Usuario) {
    return this.reservasService.crear(dto, user.id);
  }
}
```

- **`@UseGuards(AuthGuard, RolesGuard)`**: primera barrera — sin sesión válida o sin el rol correcto, ni siquiera llega al Controller.
- **`@Roles(...)`**: decorador propio que declara qué rol(es) puede llamar el endpoint. Ausente en los endpoints públicos.
- **Pipe de validación con Zod** (`nestjs-zod` o un `ZodValidationPipe` propio): valida `body`/`query`/`params` contra un schema de `packages/shared/src/schemas/` antes de que el Controller vea el dato.
- El Controller **nunca** tiene lógica de negocio — solo recibe la petición, llama al Service correspondiente, devuelve la respuesta. Toda regla de negocio (`RN-XX` de `spec.md`) vive en el Service.
- Dentro del Service, se vuelve a validar que el usuario sea dueño del recurso o tenga el rol correcto (`coding-standards.md` §3.2, sin cambios) — el Guard es la primera barrera, no la única.

---

## 2. Autenticación

- JWT propio (`architecture.md` §1.5), guardado en cookie `httpOnly`/`secure`/`SameSite=Lax`.
- `AuthGuard`: valida que el JWT exista y sea válido, adjunta el usuario decodificado a `request.user`.
- `RolesGuard`: lee el rol requerido del decorador `@Roles(...)` y lo compara con `request.user.rol`.
- `@CurrentUser()`: decorador de parámetro que extrae el usuario ya autenticado, para no repetir `request.user` en cada Controller.

---

## 3. Formato de errores

Todos los endpoints devuelven errores en el mismo formato, vía un `ExceptionFilter` global de Nest:

```json
{
  "error": {
    "code": "HORARIO_NO_DISPONIBLE",
    "message": "Ese horario ya no está disponible, elige otro."
  }
}
```

`code` es estable (para lógica en el frontend), `message` ya está en español listo para mostrar. Los errores de validación de Zod se mapean automáticamente a este mismo formato con `code: "VALIDATION_ERROR"`.

---

## 4. Endpoints públicos (sin autenticación)

| Endpoint | Método | Qué hace | Ref. spec.md |
|---|---|---|---|
| `/api/servicios` | GET | Catálogo de servicios activos | F-02 |
| `/api/peluqueros` | GET | Listado de peluqueros activos | F-03 |
| `/api/disponibilidad` | GET | Horarios disponibles (`?peluqueroId=&servicioId=&fecha=`) — descuenta horario laboral, excepciones y reservas existentes (RN-02, RN-03, RN-04) | F-10 (soporte) |
| `/api/auth/registro` | POST | Crea `usuario` con `rol = CLIENTE`, valida email/teléfono únicos (RN-10) | F-04 |
| `/api/auth/login` | POST | Verifica credenciales, emite el JWT en cookie | F-05 |
| `/api/auth/logout` | POST | Invalida la cookie de sesión | — |
| `/api/auth/google` | GET | Redirige a la pantalla de consentimiento de Google (inicia el flujo OAuth) | F-43 |
| `/api/auth/google/callback` | GET | Google redirige acá con el código de autorización — crea o vincula el usuario (`rol = CLIENTE` fijo, RN-18), emite la misma cookie JWT que el login normal, y redirige al frontend | F-43 |
| `/api/local` | GET | Info del local (horario de atención, contacto) — usado por la landing (`views/Landing.vue`) | F-01 |

### 4.1 Flujo de login con Google (F-43, RN-18)

```
1. El frontend redirige (link normal, no fetch) a
   GET /api/auth/google
        ↓
2. GoogleStrategy (Passport) redirige al navegador a la pantalla
   de consentimiento real de Google
        ↓
3. El usuario acepta en Google → Google redirige de vuelta a
   GET /api/auth/google/callback con un código de autorización
        ↓
4. GoogleStrategy intercambia el código por el perfil del usuario
   (email, email_verified, nombre, "sub" = id_externo estable)
        ↓
5. AuthService busca en cuentas_externas por (proveedor='GOOGLE',
   id_externo) — si ya existe, es un login de alguien que ya usó
   Google antes: listo, sigue al paso 7
        ↓
6a. No existe la cuenta_externa, y el email NO coincide con           6b. No existe la cuenta_externa, pero el email SÍ coincide
    ningún usuario existente                                              con un usuario ya registrado (manual o de otra sesión)
    → crea un usuario nuevo (rol='CLIENTE' fijo, RN-18,                   → SOLO si Google confirma email_verified=true (RN-18):
      password_hash=NULL) + una fila en cuentas_externas                    vincula la cuenta_externa nueva a ese usuario existente.
                                                                            Si email_verified=false, se rechaza la vinculación
                                                                            automática y se responde un error explicando el problema.
        ↓                                                                          ↓
7. Se emite la MISMA cookie JWT que usa el login normal (mismo AUTH_COOKIE_NAME, mismas opciones, T-023)
        ↓
8. Redirige al frontend (no responde JSON — es una redirección de navegador, no una llamada fetch)
```

**Por qué `rol = 'CLIENTE'` está fijo y no viene de ningún dato de Google:** aunque Google nunca mandaría un campo "rol", esto se deja explícito porque es la protección real contra que este flujo se use alguna vez para crear o escalar a `PELUQUERO`/`ADMINISTRADOR` — esos roles solo existen por creación manual desde `/api/admin/empleados` (RN-18).

---

## 5. Endpoints cliente (`@Roles('CLIENTE')`)

| Endpoint | Método | Qué hace | Ref. spec.md |
|---|---|---|---|
| `/api/reservas` | POST | Crea la reserva en estado `PENDIENTE_PAGO` (bloqueo temporal, RN-12), valida disponibilidad (RN-01, RN-02, RN-03, RN-04, RN-06) | F-10 |
| `/api/reservas/mias` | GET | Reservas propias (próximas + historial) | F-11 |
| `/api/reservas/:id` | GET | Detalle de una reserva propia, incluye estado de pago (Guard valida que `cliente_id` sea el del usuario) | F-15, F-17 |
| `/api/reservas/:id/cancelar` | PATCH | Cancela si está dentro de plazo (RN-05); dispara reembolso automático (RN-14, CU-08) | F-12 |
| `/api/reservas/:id/reprogramar` | POST | Cancela la actual y crea una nueva, vinculadas por `reserva_origen_id` | F-13, CU-07 |
| `/api/perfil` | GET / PATCH | Ver/editar nombre, teléfono, email, contraseña | F-14 |
| `/api/pagos` | POST | Procesa el pago del abono (ver §7.2) | F-16 |

---

## 6. Endpoints peluquero (`@Roles('PELUQUERO')`)

| Endpoint | Método | Qué hace | Ref. spec.md |
|---|---|---|---|
| `/api/panel/agenda` | GET | Agenda del día/semana, solo reservas propias (`peluquero_id` = usuario actual) | F-20 |
| `/api/panel/agenda/:id` | GET | Detalle de una cita propia (Guard valida `peluquero_id`) | F-21 |
| `/api/panel/agenda/:id/completar` | PATCH | Marca `COMPLETADA` | F-22 |
| `/api/panel/agenda/:id/no-show` | PATCH | Marca `NO_SHOW` | F-22 |
| `/api/panel/bloqueos` | POST | Crea un bloqueo propio en `excepciones_horario` (ej. almuerzo) | F-23 |
| `/api/panel/perfil` | GET / PATCH | Foto, especialidad, bio | F-24 |

---

## 7. Endpoints administrador (`@Roles('ADMINISTRADOR')`)

| Endpoint | Método | Qué hace | Ref. spec.md |
|---|---|---|---|
| `/api/admin/servicios` | POST | Alta de servicio | F-30 |
| `/api/admin/servicios/:id` | PATCH | Edición / baja lógica (RN-08) | F-30 |
| `/api/admin/empleados` | POST | Alta de peluquero (`usuario` rol `PELUQUERO` + `perfiles_peluquero`) | F-31 |
| `/api/admin/empleados/:id` | PATCH | Edición / baja lógica | F-31 |
| `/api/admin/empleados/:id/horario` | PUT | Define `horarios_laborales` | F-32 |
| `/api/admin/excepciones` | POST | Feriados/cierres del local o de un peluquero específico | F-33 |
| `/api/admin/calendario` | GET | Todas las reservas de todos los peluqueros | F-36 |
| `/api/admin/reservas` | GET | Listado/búsqueda de todas las reservas | F-34 |
| `/api/admin/reservas` | POST | Reserva manual a nombre de un cliente; respeta `permitir_pago_en_local_reserva_manual` (F-42, RN-17) | F-35 |
| `/api/admin/reservas/:id/reasignar` | PATCH | Cambia el peluquero asignado (valida disponibilidad, mismo `EXCLUDE CONSTRAINT` de `database.md`) | F-34 |
| `/api/admin/reservas/:id/cancelar` | PATCH | Cancelación por administrador | F-34 |
| `/api/admin/reservas/:id/reembolsar` | POST | Reembolso manual fuera de plazo (RN-14) | F-40 |
| `/api/admin/reportes` | GET | Citas por período, servicios más solicitados, tasa de no-show, ocupación (`?desde=&hasta=`) | F-37 |
| `/api/admin/clientes` | GET | Listado de clientes | F-38 |
| `/api/admin/clientes/:id/desactivar` | PATCH | Baja lógica de cliente | F-38 |
| `/api/admin/configuracion` | GET / PATCH | Porcentaje de abono, anticipación mínima, horizonte máximo, límite de cancelación, pago en local en reservas manuales | F-41, F-42 |

---

## 8. Endpoints de pagos y webhook (los más sensibles del sistema)

### 8.1 `GET /api/disponibilidad`
Ya listado en §4 — se repite acá el detalle porque es el que alimenta el paso 3 del wizard de reserva en el frontend. Sin Guard (un visitante puede ver disponibilidad antes de registrarse).

### 8.2 `POST /api/pagos`
- Requiere sesión (`@Roles('CLIENTE')`), y el Service valida que la reserva le pertenezca al usuario.
- **Body:** `{ reservaId, culqiToken, medioPago: "TARJETA" | "YAPE" }`.
- El `PaymentsService` invoca `IPaymentGateway` (`CulqiGatewayService`) que llama a la API de Culqi con `CULQI_SECRET_KEY` (variable de entorno del backend, nunca en el frontend) para cargar el monto de abono. Si aprueba: `pagos.estado = APROBADO`, `reservas.estado = CONFIRMADA`. Si rechaza: responde el error, la reserva queda `PENDIENTE_PAGO` y expira sola (RN-15).
- El token de pago nunca se guarda — solo el `culqi_charge_id` (RN-16).

### 8.3 `POST /api/webhooks/culqi`
- **Sin `AuthGuard`** — en su lugar, un Guard propio (`CulqiSignatureGuard`) valida la firma con `CULQI_WEBHOOK_SECRET` antes de dejar pasar la petición al Controller. Sin firma válida, responde `401` sin ejecutar nada.
- Fuente de verdad final del estado de un pago (por si `POST /api/pagos` se corta del lado del cliente). Procesamiento **idempotente**: reintentos del mismo evento no duplican el pago.
- También recibe eventos de reembolso, reflejando `pagos.estado = REEMBOLSADO` (CU-08).

---

## 9. Tabla resumen

| Prefijo | Rol requerido | Guard(s) |
|---|---|---|
| `/api/servicios`, `/api/peluqueros`, `/api/disponibilidad`, `/api/auth/*`, `/api/local` | Ninguno | — |
| `/api/reservas/*`, `/api/perfil`, `/api/pagos` | `CLIENTE` | `AuthGuard`, `RolesGuard` |
| `/api/panel/*` | `PELUQUERO` | `AuthGuard`, `RolesGuard` |
| `/api/admin/*` | `ADMINISTRADOR` | `AuthGuard`, `RolesGuard` |
| `/api/webhooks/culqi` | N/A (firma de Culqi) | `CulqiSignatureGuard` |
