# SPEC — Sistema de Gestión de Peluquería

> **Estado:** Aprobado — Fuente única de verdad
> **Versión:** 1.0
> **Regla de oro:** Este documento no se modifica una vez aprobado. Cualquier cambio de alcance requiere una entrada en `decisions.md` y una nueva versión (1.1, 1.2, ...) con changelog explícito. Ningún agente (humano o IA) debe alterar este archivo directamente para "resolver" un problema de implementación: eso va en `proposals.md`.

---

## 1. Objetivo del sistema

Desarrollar una plataforma web para la gestión integral de una peluquería (o cadena de peluquerías con un único local en la v1), que permita:

- A los **clientes**, reservar citas online sin llamar por teléfono, ver el catálogo de servicios y precios, y gestionar su propio historial.
- A los **peluqueros/estilistas**, ver y gestionar su agenda diaria, marcar servicios como completados y consultar el detalle de cada cita.
- Al **administrador**, controlar el negocio de punta a punta: servicios, empleados, horarios, reservas, clientes y reportes básicos de operación.

El sistema reemplaza el agendamiento manual (papel, WhatsApp, llamadas) por un flujo digital confiable, reduciendo citas duplicadas, olvidos y tiempos muertos entre servicios.

### 1.1 Objetivos medibles (v1)
- Reducir el tiempo de creación de una reserva a menos de 2 minutos para el cliente.
- Eliminar el doble-booking de un mismo peluquero en el mismo horario (0 solapamientos).
- Permitir al administrador ver la ocupación del día en una sola pantalla (calendario).

### 1.2 Fuera de objetivos (ver también sección 7)
No es objetivo de la v1 gestionar pagos online, inventario de productos, ni múltiples locales/sedes.

---

## 2. Tipos de usuarios (roles)

| Rol | Descripción | Autenticación requerida |
|---|---|---|
| **Visitante** | Cualquier persona que navega el sitio sin cuenta. Puede ver servicios, peluqueros y disponibilidad general. | No |
| **Cliente** | Usuario registrado que reserva y gestiona sus propias citas. | Sí |
| **Peluquero / Estilista** | Empleado del local. Gestiona su propia agenda y el estado de sus citas. No gestiona citas de otros peluqueros. | Sí |
| **Administrador** | Dueño(a) o encargado(a) del local. Acceso total: servicios, empleados, horarios, reservas de todos, reportes. | Sí |

Un usuario tiene **un único rol** a la vez (no hay roles múltiples en v1). El rol se asigna en el registro (cliente por defecto) o es asignado manualmente por un administrador (peluquero/administrador).

---

## 3. Funcionalidades por rol

### 3.1 Visitante
- F-01: Ver landing page con información del local (dirección, horario de atención, contacto).
- F-02: Ver catálogo público de servicios (nombre, descripción, duración, precio).
- F-03: Ver listado público de peluqueros (nombre, foto, especialidad).
- F-04: Registrarse como cliente.
- F-05: Iniciar sesión.
- F-43: Registrarse e iniciar sesión con su cuenta de **Google**, como alternativa a email/contraseña — exclusivo para el rol `CLIENTE` (RN-18).

### 3.2 Cliente (incluye todo lo del Visitante, autenticado)
- F-10: Crear una reserva: elegir servicio → elegir peluquero (o "cualquiera disponible") → elegir fecha/hora disponible → confirmar.
- F-11: Ver el listado de sus propias reservas (próximas e historial).
- F-12: Cancelar una reserva propia, respetando el tiempo mínimo de cancelación (ver RN-05).
- F-13: Reprogramar una reserva propia (equivale a cancelar + crear nueva, respetando RN-05).
- F-14: Editar su perfil (nombre, teléfono, email, contraseña).
- F-15: Ver el detalle de una reserva (servicio, peluquero, fecha, hora, estado, precio).
- F-16: Pagar el **abono** de la reserva online al momento de crearla, con **Yape** o **tarjeta** (crédito/débito). El monto a abonar es un porcentaje configurable por el administrador (ver F-41), que puede ir desde una seña parcial hasta el 100% del servicio.
- F-17: Ver el comprobante/estado de pago de cada reserva (pagado, pendiente, reembolsado), incluyendo el monto abonado y el saldo pendiente a pagar en el local (si el abono fue parcial).

### 3.3 Peluquero
- F-20: Ver su agenda del día / semana en formato calendario.
- F-21: Ver el detalle de cada cita asignada (cliente, servicio, hora, notas).
- F-22: Marcar una cita como **completada** o **no-show** (cliente no se presentó).
- F-23: Bloquear horarios propios como no disponibles (ej. almuerzo, permiso, vacaciones), dentro de las reglas que define el administrador.
- F-24: Editar su propio perfil (foto, especialidad, bio corta).

No puede: crear/eliminar servicios, ver o modificar la agenda de otros peluqueros, gestionar empleados ni ver reportes globales.

### 3.4 Administrador (incluye todo lo del Peluquero sobre su propia agenda si también atiende)
- F-30: CRUD de servicios (nombre, descripción, duración, precio, activo/inactivo).
- F-31: CRUD de empleados/peluqueros (alta, edición, baja lógica — no borrado físico).
- F-32: Definir horario laboral por peluquero (días y franjas horarias) y horario general del local.
- F-33: Definir excepciones de horario (feriados, cierres puntuales).
- F-34: Ver y gestionar **todas** las reservas del local (crear, editar, cancelar, reasignar peluquero).
- F-35: Crear una reserva manualmente en nombre de un cliente (ej. cliente que llama por teléfono).
- F-36: Ver el calendario general del local (todas las citas, todos los peluqueros).
- F-37: Ver reportes básicos: citas por día/semana/mes, servicios más solicitados, tasa de no-show, ocupación por peluquero.
- F-38: Gestionar cuentas de clientes (ver, desactivar en caso de abuso).
- F-39: Ver el estado de pago de cada reserva del local (pagado, pendiente, reembolsado).
- F-40: Registrar un reembolso manual sobre una reserva ya pagada, en casos excepcionales fuera del flujo automático (RN-14).
- F-41: Configurar el **porcentaje de abono** que el cliente debe pagar online al reservar (de 0% a 100%). Es un único valor global para todo el local (ver sección 6, fuera de alcance por-servicio en v1).
- F-42: Activar o desactivar si las reservas manuales (F-35, creadas por el administrador) pueden marcarse como **"pagado en el local"** sin pasar por la pasarela, o si deben pagar siempre en línea igual que una reserva hecha por el propio cliente. Es un parámetro global (RN-17).

---

## 4. Reglas de negocio

| ID | Regla |
|---|---|
| RN-01 | Una reserva ocupa un bloque de tiempo = duración del servicio elegido. No se permite iniciar un servicio nuevo si se solapa con otra reserva del mismo peluquero. |
| RN-02 | No se puede reservar en un horario en que el peluquero no está laboralmente disponible (fuera de su horario definido, en día bloqueado, o en horario ya ocupado). |
| RN-03 | No se puede reservar en el pasado. La hora mínima de reserva es "ahora + margen de anticipación mínima" (parametrizable, default 1 hora). |
| RN-04 | Existe un horizonte máximo de reserva a futuro (parametrizable, default 60 días). |
| RN-05 | Una reserva solo puede cancelarse o reprogramarse por el cliente hasta X horas antes de la cita (parametrizable, default 2 horas). Pasado ese límite, solo el administrador puede modificarla. |
| RN-06 | Un cliente no puede tener dos reservas activas que se solapen en el tiempo, aunque sean con distintos peluqueros. |
| RN-07 | El estado de una reserva sigue el flujo: `PENDIENTE` → `CONFIRMADA` → `COMPLETADA`, o bien → `CANCELADA` / `NO_SHOW`. Una reserva `COMPLETADA` o `CANCELADA` es inmutable (no se puede reabrir). |
| RN-08 | Solo el administrador puede desactivar un servicio o un peluquero; al desactivarse, deja de aparecer como opción para nuevas reservas, pero las reservas históricas conservan su referencia. |
| RN-09 | El precio y la duración de una reserva se fijan al momento de crearla (snapshot), de modo que un cambio posterior en el servicio no altera reservas ya creadas. |
| RN-10 | Todo email/teléfono de cliente debe ser único en el sistema. |
| RN-11 | Un peluquero solo puede ver/editar su propia agenda; un cliente solo puede ver/editar sus propias reservas; el administrador tiene visibilidad y control total. |
| RN-12 | Toda reserva requiere el pago aprobado del **monto de abono vigente** en el momento de crearla (RN-13-bis). Una reserva no pasa a estado `CONFIRMADA` (ni bloquea el horario en firme) hasta que ese pago es aprobado por la pasarela. Si el porcentaje configurado es 100%, equivale a pago completo; si es menor, el saldo restante se paga en el local. |
| RN-13 | Medios de pago soportados en v1: tarjeta (Visa/Mastercard, vía tokenización) y Yape. Ambos se procesan a través de **un único proveedor de pagos** (pasarela), para no duplicar integraciones. |
| RN-13-bis | El **porcentaje de abono** (0-100%) es un parámetro global configurable por el administrador (F-41), no hardcodeado. Un cambio en este porcentaje solo afecta a reservas nuevas; las reservas ya `CONFIRMADAS` conservan el monto abonado que tenían al momento de pagar (mismo principio de snapshot que RN-09). |
| RN-14 | Política de reembolso: si el cliente cancela dentro del plazo permitido (RN-05), se dispara un reembolso automático del 100% **del monto efectivamente abonado** (no del precio total del servicio si el abono fue parcial). Si cancela fuera de plazo, no hay reembolso automático; el administrador puede autorizar uno manual (F-40) como excepción. |
| RN-15 | Si el pago es rechazado, cancelado o no se completa, la reserva **no se crea** y el horario permanece disponible para otros clientes. |
| RN-16 | El sistema nunca almacena datos sensibles de tarjeta (número completo, CVV). Esa información es manejada exclusivamente por la pasarela de pagos; el sistema solo guarda un identificador de transacción y su estado. |
| RN-17 | Cuando el administrador crea una reserva manualmente (F-35), el sistema respeta el parámetro configurable de F-42: si está **activado**, la reserva puede registrarse como pagada en el local (sin pasar por la pasarela) y queda `CONFIRMADA` de inmediato; si está **desactivado**, toda reserva —manual o no— exige el pago del abono vía Culqi (mismo flujo que RN-12). |
| RN-18 | El login con Google (F-43) crea o vincula únicamente cuentas con `rol = 'CLIENTE'` — nunca crea ni vincula cuentas `PELUQUERO` o `ADMINISTRADOR` bajo ninguna circunstancia, sin excepción (esos roles solo se crean desde el panel de administrador, F-31). Si el email de la cuenta de Google coincide con un usuario ya registrado manualmente, la cuenta se vincula automáticamente **solo si** Google confirma que ese email está verificado (`email_verified: true` en la respuesta de Google) — nunca se vincula por coincidencia de email sin esa verificación. |

---

## 5. Casos de uso

### CU-01: Cliente reserva una cita
**Actor:** Cliente
**Flujo principal:**
1. El cliente inicia sesión (o se registra si no tiene cuenta).
2. Selecciona un servicio del catálogo.
3. Selecciona un peluquero específico o "cualquiera disponible".
4. El sistema muestra los horarios disponibles según la duración del servicio y el horario laboral del peluquero (RN-01, RN-02, RN-03, RN-04).
5. El cliente elige fecha y hora.
6. El sistema valida que no exista solapamiento (RN-06) y "reserva en firme temporal" el horario mientras se procesa el pago (ventana corta, ej. 5-10 minutos).
7. El cliente elige medio de pago (Yape o tarjeta) y paga el **monto de abono vigente** a través de la pasarela (RN-12, RN-13, RN-13-bis). Si el saldo restante es mayor a cero, el sistema lo muestra claramente como "a pagar en el local".
8. Si el pago es aprobado, la reserva pasa a `CONFIRMADA` y el horario queda bloqueado en firme.
9. El cliente ve la confirmación con el resumen (servicio, peluquero, fecha, hora, precio, estado de pago).

**Flujos alternativos:**
- 4a. No hay horarios disponibles en la fecha elegida → el sistema sugiere las próximas fechas con disponibilidad.
- 6a. El horario se ocupó justo antes de confirmar (condición de carrera) → el sistema informa el conflicto y pide elegir otro horario.
- 7a. El pago es rechazado → el sistema informa el motivo y permite reintentar con otro medio de pago; la reserva no se crea (RN-15).
- 6b. La "reserva en firme temporal" expira sin completar el pago → el horario se libera automáticamente.

### CU-02: Cliente cancela una reserva
**Actor:** Cliente
1. El cliente entra a "Mis reservas" y selecciona una reserva próxima.
2. Si faltan más de X horas (RN-05), puede cancelarla; el sistema cambia el estado a `CANCELADA` y libera el horario.
3. Si faltan menos de X horas, el sistema informa que debe contactar al local directamente.

### CU-03: Peluquero gestiona su día
**Actor:** Peluquero
1. El peluquero inicia sesión y ve su calendario del día.
2. Al finalizar cada servicio, marca la cita como `COMPLETADA`.
3. Si el cliente no llegó, la marca como `NO_SHOW`.

### CU-04: Administrador crea un nuevo servicio
**Actor:** Administrador
1. Ingresa a "Servicios" → "Nuevo servicio".
2. Completa nombre, descripción, duración y precio.
3. Guarda; el servicio queda activo y disponible de inmediato para nuevas reservas.

### CU-05: Administrador reasigna una reserva
**Actor:** Administrador
1. Ve el calendario general y detecta un conflicto o una ausencia de peluquero.
2. Abre la reserva afectada y cambia el peluquero asignado.
3. El sistema valida disponibilidad del nuevo peluquero (RN-01, RN-02) antes de confirmar el cambio.

### CU-06: Administrador define horario laboral
**Actor:** Administrador
1. Ingresa al perfil de un peluquero → "Horario".
2. Define días de la semana y franjas horarias (ej. Lun-Vie 9:00-18:00, Sáb 9:00-13:00).
3. Opcionalmente define excepciones (ej. feriado 25/12, cierre por vacaciones).

### CU-08: Reembolso automático por cancelación dentro de plazo
**Actor:** Cliente / Sistema
1. El cliente cancela una reserva `CONFIRMADA` dentro del plazo permitido (RN-05).
2. El sistema notifica a la pasarela de pagos para revertir el cargo original (RN-14).
3. El estado de pago de la reserva cambia a `REEMBOLSADO` y el estado de la reserva a `CANCELADA`.
4. El cliente recibe confirmación del reembolso (el tiempo de acreditación depende del banco/Yape, fuera del control del sistema).

### CU-07: Cliente reprograma una reserva
**Actor:** Cliente
1. El cliente selecciona una reserva próxima (dentro del margen de RN-05).
2. Elige "Reprogramar": el sistema le muestra el mismo flujo de selección de horario (como CU-01) manteniendo el mismo servicio y peluquero (o permitiendo cambiarlo).
3. Al confirmar, la reserva original se cancela y se crea una nueva, vinculadas por referencia para trazabilidad.

---

## 6. Alcance — Qué NO hará el sistema (v1)

Explícitamente fuera de alcance, para evitar scope creep durante el desarrollo:

- ❌ Gestión de inventario de productos (shampoo, tintes, etc.).
- ❌ Múltiples locales / sedes / sucursales (v1 es un solo local).
- ❌ Notificaciones push nativas de app móvil (solo email/notificaciones in-app; SMS o WhatsApp quedan para una fase futura).
- ❌ Programa de fidelización, puntos o cupones de descuento.
- ❌ App móvil nativa (iOS/Android) — la v1 es web responsive.
- ❌ Chat en vivo o mensajería interna entre cliente y peluquero.
- ❌ Gestión de nómina, comisiones o sueldos de empleados.
- ❌ Facturación electrónica / integración contable.
- ❌ Soporte multi-idioma (v1 es español únicamente).
- ❌ Reseñas o calificaciones públicas de peluqueros.
- ❌ Pagos en cuotas, suscripciones o paquetes prepago de sesiones.
- ❌ Integración con más de un proveedor de pagos simultáneo (v1 usa uno solo, ver RN-13).
- ❌ Gestión avanzada de disputas/contracargos más allá de lo que la propia pasarela resuelva.
- ❌ Facturación electrónica (boleta/factura SUNAT) — el comprobante de pago es el que emite la pasarela; la boleta/factura formal queda para una fase futura.
- ❌ Configurar el porcentaje de abono por servicio individual o por peluquero — en v1 es **un único porcentaje global** para todo el local (F-41, RN-13-bis).

Cualquier funcionalidad de esta lista que se decida incorporar más adelante debe pasar primero por `decisions.md`, no implementarse directamente.

---

## 7. Glosario

- **Reserva / Cita:** Bloque de tiempo agendado entre un cliente, un peluquero y un servicio.
- **No-show:** Cliente que no se presenta a una cita confirmada.
- **Horario laboral:** Días y franjas horarias en que un peluquero está disponible para atender.
- **Excepción de horario:** Modificación puntual del horario laboral habitual (feriado, cierre, vacaciones).
- **Snapshot de precio/duración:** Copia de los valores del servicio al momento de crear la reserva, para no verse afectada por cambios futuros del catálogo.
- **Pasarela de pagos:** Servicio externo (en v1, Culqi) que procesa el cobro real (tarjeta o Yape) y devuelve al sistema si fue aprobado o rechazado. El sistema nunca maneja directamente los datos de la tarjeta.
- **Reserva en firme temporal:** Bloqueo transitorio de un horario mientras el cliente completa el pago, para evitar que dos personas paguen por el mismo horario a la vez.
- **Abono / seña:** Monto que el cliente paga online al momento de reservar, calculado como el porcentaje configurable (F-41) sobre el precio del servicio. Puede ser el 100% (pago completo) o un porcentaje menor, en cuyo caso el saldo restante se paga presencialmente en el local.

---

## 8. Parámetros configurables del sistema (v1)

| Parámetro | Valor por defecto |
|---|---|
| Anticipación mínima para reservar | 1 hora |
| Horizonte máximo de reserva a futuro | 60 días |
| Límite para cancelar/reprogramar sin contactar al local | 2 horas antes de la cita |
| Moneda | PEN (soles) |
| Proveedor de pagos | Culqi (soporta tarjeta y Yape con una sola integración) |
| Ventana de "reserva en firme temporal" mientras se paga | 10 minutos |
| **% de abono a pagar online al reservar** | **Configurable por el administrador (0-100%). Default sugerido: 100% (pago completo), ajustable a una seña parcial en cualquier momento.** |
| **Permitir "pagado en el local" en reservas manuales del administrador** | **Configurable (sí/no). Default sugerido: sí.** |

Estos valores se definen como configuración del sistema (no hardcodeados), gestionables por el administrador o, en v1, como variables de entorno/configuración si aún no hay pantalla dedicada.

---

## 9. Criterios de aceptación generales

El sistema se considera conforme al SPEC cuando:
- Un cliente puede completar el flujo de reserva (CU-01) de principio a fin sin intervención manual.
- No es posible crear, mediante la UI, dos reservas solapadas para un mismo peluquero (RN-01).
- Un peluquero nunca ve ni puede modificar la agenda de otro peluquero (RN-11).
- Todas las reglas de negocio (sección 4) están cubiertas por al menos una prueba automatizada.
- No es posible crear una reserva `CONFIRMADA` sin el pago del abono vigente aprobado (RN-12), y un pago rechazado nunca deja un horario bloqueado (RN-15).
