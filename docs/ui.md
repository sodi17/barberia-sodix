# UI — Sistema de diseño y pantallas

> **Estado:** Aprobado — Fuente única de verdad sobre "cómo se ve y se comporta la interfaz".
> Base: sección 6 de `spec.md` (Responsive, Mobile First, Accesible, tema moderno, componentes reutilizables, diseño consistente) + Tailwind CSS + shadcn-vue + Lucide (`architecture.md`).
> **Principio guía (igual que en los demás docs):** consistente y con identidad propia, pero sin inventar un design system gigante para una peluquería de un solo local. Se usan los componentes de shadcn-vue tal cual vienen siempre que alcancen; solo se construye componente propio cuando no hay uno equivalente (el calendario de reservas, el wizard de reserva, el widget de pago).

---

## 1. Identidad visual

**v2 — reemplaza la paleta original (verde pino) del 2026-07-16.** Identidad inspirada en la estética de barbería vintage (referencia visual: Barbon's Barbershop, Austin — aproximada a partir de fotos del local, no de su CSS real, ya que no fue posible extraer sus colores exactos): negro carbón, vino tinto/oxblood y dorado, con tipografía condensada tipo cartel para los títulos de marketing. Este cambio de dirección quedó registrado en `decisions.md` como **D-003**.

### 1.1 Dos superficies: marketing (oscura) y operativa (clara)

No se aplica el negro carbón a **toda** la app. Se usan dos superficies distintas a propósito:

- **Superficie de marketing** (`/`, `/servicios`, `/peluqueros` — páginas públicas de presentación): fondo oscuro, la que lleva la personalidad de marca fuerte.
- **Superficie operativa** (wizard de reserva, `/mis-reservas`, `/panel/*`, `/admin/*` — todo lo que implica formularios, tablas, datos y dinero real): fondo claro. Esto es intencional y no es una inconsistencia: un fondo oscuro en formularios largos y paneles de datos es más difícil de leer y cansa la vista en sesiones largas (el peluquero mirando su agenda toda la jornada, el administrador revisando reportes) — la marca se mantiene ahí a través del acento (vino tinto/dorado), la tipografía y los íconos, no del fondo. Ambas superficies comparten los mismos colores de acento, así que se sienten del mismo sistema, no de dos sitios distintos.

### 1.2 Paleta (tokens Tailwind / CSS variables)

**Superficie de marketing (oscura):**

| Token | Hex | Uso |
|---|---|---|
| `--color-bg-marketing` | `#1B1918` | Fondo de landing y páginas públicas (negro carbón) |
| `--color-surface-marketing` | `#252220` | Tarjetas sobre fondo oscuro (servicios, equipo) |
| `--color-ink-marketing` | `#F2EAD8` | Texto principal sobre oscuro (crema/hueso) |
| `--color-muted-marketing` | `#8A8073` | Texto secundario sobre oscuro |
| `--color-border-marketing` | `#3A322C` | Bordes y divisores sobre oscuro |

**Superficie operativa (clara):**

| Token | Hex | Uso |
|---|---|---|
| `--color-bg` | `#F5F1E8` | Fondo general de la app operativa (crema cálido, coherente con la nueva identidad) |
| `--color-surface` | `#FFFFFF` | Tarjetas, modales, inputs |
| `--color-ink` | `#1B1918` | Texto principal (mismo carbón de la marca, ahora sobre fondo claro) |
| `--color-border` | `#E3DCCB` | Bordes sutiles, divisores |
| `--color-muted` | `#6B6153` | Texto secundario, metadatos (fechas, notas) |

**Acentos de marca (compartidos por ambas superficies):**

| Token | Hex | Uso |
|---|---|---|
| `--color-primary` | `#7A1F2B` | Marca / botones primarios / CTA principal (vino tinto, "oxblood") |
| `--color-primary-hover` | `#5E1620` | Hover de botones primarios |
| `--color-accent` | `#C9A24B` | Acentos puntuales, títulos de marketing, badges destacados (dorado) |
| `--color-success` | `#3F6B4A` | Confirmaciones, pagos aprobados, reservas `CONFIRMADA`/`COMPLETADA` (verde apagado, armoniza con la paleta cálida) |
| `--color-danger` | `#C1443B` | Errores, cancelaciones, `NO_SHOW`, pagos rechazados |

> ⚠️ `--color-primary` (vino tinto) y `--color-danger` (rojo) son colores cercanos en el círculo cromático — al implementar, verificar que se distingan claramente uno del otro en pantalla (no solo en el hex), especialmente en botones y badges, para no confundir "acción principal" con "error". Si en la práctica se ven demasiado parecidos, ajustar `--color-danger` hacia un tono más anaranjado antes de construir T-055 en adelante.

Estos valores van directo al `tailwind.config` como `theme.extend.colors`, y se referencian por nombre semántico (`bg-primary`, `text-danger`) en todo el código — nunca hex sueltos en componentes. Los componentes deben tomar `--color-bg-marketing`/`--color-ink-marketing` solo en las vistas de marketing, y `--color-bg`/`--color-ink` en todo lo demás — con Vue Router esto se resuelve con un layout distinto por grupo de rutas (`meta: { layout: 'marketing' }` vs. `meta: { layout: 'app' }` en la definición de cada ruta, `architecture.md` §2).

### 1.3 Tipografía

| Rol | Fuente | Uso |
|---|---|---|
| Display | **Bebas Neue** (condensada, tipo cartel/letrero de barbería) | Títulos grandes en la superficie de marketing: nombre del local, hero de `/`, encabezados de sección pública. En mayúsculas, con letter-spacing sutil. **Nunca** en la superficie operativa (formularios, tablas, agenda) — ahí sería ilegible en textos largos y rompería la accesibilidad. |
| Body / UI | **Inter** | Todo el texto de interfaz operativa: formularios, tablas, botones, navegación, y también el cuerpo de texto dentro de la superficie de marketing (subtítulos, descripciones). Domina el 90%+ de la app. |
| Números / horarios / precios | **Inter** con `font-variant-numeric: tabular-nums` | Para que precios y horas alineen en columnas (tabla de reservas, reportes). |

Escala tipográfica (Tailwind por defecto): `text-sm` (13-14px) para metadatos, `text-base` para cuerpo, `text-lg`/`text-xl` para subtítulos, `text-3xl`/`text-4xl` (Bebas Neue, superficie de marketing únicamente) para el hero de `/` y encabezados de página pública.

### 1.4 Iconografía
Lucide en todo el proyecto (ya definido en `architecture.md`), tamaño 20px en botones/inputs, 16px en badges/tablas. Nunca mezclar con otro set de íconos. Sobre la superficie de marketing (fondo oscuro), los íconos usan `--color-accent` (dorado) o `--color-ink-marketing` (crema) según contraste; nunca `--color-primary` (vino tinto) puro sobre el fondo oscuro, porque el contraste queda insuficiente.

### 1.5 Detalle de marca (con moderación)
Un único elemento distintivo, usado con moderación: un divisor delgado tipo "peine" (línea con pequeñas muescas verticales repetidas, en `--color-border-marketing`) para separar secciones clave de la landing pública (`/`) — no se usa dentro del panel operativo (agenda, admin), donde prima la claridad sobre la personalidad de marca.

---

## 2. Breakpoints y mobile-first

Se usan los breakpoints por defecto de Tailwind, sin agregar otros:

| Breakpoint | Ancho | Contexto principal |
|---|---|---|
| Base (sin prefijo) | < 640px | **Diseño de referencia.** Todo se construye primero para este tamaño — es donde reserva la mayoría de los clientes. |
| `sm:` | ≥ 640px | Teléfonos grandes / tablets en vertical. |
| `md:` | ≥ 768px | Tablets. Aquí el panel de peluquero/admin empieza a mostrar más columnas. |
| `lg:` | ≥ 1024px | Desktop. El panel de administrador usa layout con sidebar fija desde aquí. |

Regla práctica: si un componente nuevo no se diseñó primero en mobile, no está terminado — no se acepta un PR/tarea del backlog que solo se vea bien en desktop.

---

## 3. Navegación por rol

### 3.1 Visitante / Cliente (mobile-first, uso tipo "app")
- **Mobile:** barra de navegación inferior fija (5 accesos máximo): Inicio, Servicios, Reservar, Mis reservas, Perfil. Ícono + etiqueta corta.
- **Desktop (`md:` en adelante):** la barra inferior se reemplaza por un header horizontal con los mismos accesos.

### 3.2 Peluquero
- **Mobile:** vista de agenda del día como pantalla principal (es lo que va a mirar constantemente entre clientes); navegación superior simple (Agenda, Horario, Perfil).
- **Desktop:** igual, sin sidebar — el peluquero tiene pocas secciones, no necesita una navegación compleja.

### 3.3 Administrador
- **Mobile:** menú tipo *drawer* (hamburguesa) — el admin puede revisar algo desde el celular, pero la mayoría de la gestión seria ocurre en desktop.
- **Desktop (`lg:` en adelante):** sidebar fija a la izquierda con las secciones de `api.md` sección 7 (Calendario, Reservas, Servicios, Empleados, Reportes, Clientes, Configuración).

---

## 4. Pantallas clave (wireframes conceptuales)

### 4.1 Landing pública (`/`) — superficie de marketing (fondo oscuro `#1B1918`)
```
┌─────────────────────────────┐
│  [Logo dorado]  [Reservar →]│  ← header, fondo #1B1918
├─────────────────────────────┤
│                              │
│  TÍTULO (Bebas Neue, mayús.) │  ← hero: propuesta + CTA principal
│  Subtítulo breve (Inter)      │     (CTA en vino tinto #7A1F2B)
│  [Reservar una cita]          │
│                              │
├─────ˇˇˇˇˇˇˇˇˇˇˇˇˇˇˇˇˇˇˇ──────┤  ← divisor "peine"
│  Servicios destacados (3-4)   │  ← tarjetas #252220 sobre fondo #1B1918
│  [tarjeta] [tarjeta] [tarjeta]│
├─────────────────────────────┤
│  Nuestro equipo (peluqueros)  │
├─────────────────────────────┤
│  Horario · Dirección · Mapa   │
└─────────────────────────────┘
```
En mobile, las tarjetas de servicios/equipo pasan a scroll horizontal o columna única. Apenas el cliente entra al wizard de reserva (`/reservar`), cambia a la superficie operativa clara — ver §1.1.

### 4.2 Wizard de reserva (`/reservar`) — F-10, CU-01
Un flujo de 4 pasos, con indicador de progreso simple (no numerado tipo "01/02/03" salvo que ayude a orientarse — aquí sí aplica, porque es una secuencia real):

```
Paso 1: Servicio         Paso 2: Peluquero        Paso 3: Fecha y hora       Paso 4: Pago
[lista de servicios,     [tarjetas de peluquero    [calendario + horarios     [resumen: servicio,
 precio y duración        + opción "cualquiera      disponibles del día        peluquero, fecha,
 visibles]                 disponible"]              elegido — F-10]           monto de abono,
                                                                                saldo pendiente
                                                                                si aplica —
                                                                                widget Culqi]
```
- El monto de abono y el saldo pendiente (RN-12, RN-13-bis) se muestran **siempre visibles y desglosados** antes de pagar — nunca un solo número ambiguo.
- Mientras corre la "reserva en firme temporal" (RN-12), se muestra un contador regresivo discreto (ej. "Horario reservado por 8:32 min") para que el cliente entienda por qué tiene prisa, sin generar ansiedad artificial (nada de rojo parpadeante).

### 4.3 Mis reservas (`/mis-reservas`)
Lista de tarjetas, cada una con: servicio, peluquero, fecha/hora, badge de estado (color según `estado_reserva`: `CONFIRMADA` verde, `PENDIENTE_PAGO` ocre, `CANCELADA`/`NO_SHOW` rojo apagado, `COMPLETADA` gris-verde neutro). Acciones (`Cancelar`, `Reprogramar`) solo visibles si la reserva todavía está dentro del plazo (RN-05) — si no, se muestra el texto "Para cambios de último momento, contáctanos" en vez de un botón deshabilitado sin explicación.

### 4.4 Agenda del peluquero (`/panel/agenda`)
Vista de **línea de tiempo vertical** del día (no cuadrícula de calendario completa — el peluquero solo necesita ver su propio día). Cada bloque de cita muestra cliente, servicio y duración; un tap abre el detalle con las acciones `Completar` / `No se presentó`.

### 4.5 Calendario del administrador (`/admin/calendario`)
Vista de calendario semanal con columnas = peluqueros, filas = horas (grilla clásica de calendario de citas). En mobile se colapsa a una vista de "un peluquero a la vez" con selector, porque una grilla multi-columna no es usable en una pantalla angosta.

---

## 5. Componentes (shadcn-vue + propios)

| Componente | Origen | Notas |
|---|---|---|
| Button, Input, Select, Dialog, Dropdown, Toast, Tabs, Badge, Card | shadcn-vue | Tal cual, con los tokens de color de la sección 1.1 aplicados vía Tailwind config — no se reestilan a mano por pantalla. |
| `ServicioCard` | Propio | Nombre, duración, precio, ícono. Reutilizado en landing, wizard y admin. |
| `PeluqueroCard` | Propio | Foto, nombre, especialidad. Reutilizado en landing, wizard y admin. |
| `ReservaEstadoBadge` | Propio | Mapea `estado_reserva` → color + texto en español (sección 4.3). Un único componente, usado en las 3 vistas (cliente, peluquero, admin) para que el color de cada estado sea siempre el mismo en todo el sistema. |
| `CalendarioDisponibilidad` | Propio (consume `GET /api/disponibilidad`) | El único componente realmente complejo del proyecto — ver `architecture.md` para la librería base sugerida. |
| `CulqiCheckout` | Wrapper propio sobre el widget de Culqi | Aísla visualmente el paso de pago (ver 5.1) y emite un evento simple (`emit('token', ...)`, escuchado como `@token` en el componente padre) al resto de la app — el resto del código nunca toca la API de Culqi directamente. |

### 5.1 Widget de pago
Si Culqi permite estilizar su checkout con los tokens de la sección 1.1, se hace. Si no, se envuelve en un modal con encabezado propio ("Vas a pagar S/ XX.XX con Yape/Tarjeta") para que el cliente nunca sienta que salió de la app a un sitio ajeno sin aviso.

---

## 6. Estados de la interfaz (carga, vacío, error)

Se sigue una sola voz en toda la app: directa, en español neutro-peruano informal pero respetuoso, nunca con disculpas vacías ni mensajes técnicos.

| Estado | Ejemplo de texto | Regla |
|---|---|---|
| **Cargando** | Skeleton (placeholders grises con la misma forma del contenido final), no un spinner genérico centrado, salvo en acciones puntuales (botón de pago procesando). | Nunca dejar la pantalla en blanco mientras carga. |
| **Procesando pago** (previene doble cobro por doble clic o lag) | El botón "Pagar" cambia a "Procesando..." con un spinner pequeño adentro, y queda **deshabilitado** hasta recibir respuesta del backend (`POST /api/pagos`, ver `coding-standards.md` §3.8) — no se puede volver a pulsar mientras espera. | Esto es la primera línea de defensa contra el doble cobro; la protección real (que no depende de que el frontend funcione bien) es la idempotencia por `reservaId` del lado del backend, ya cubierta en `coding-standards.md` §3.8 — este estado de UI evita el intento, no reemplaza esa protección. |
| **Vacío** | "Todavía no tienes reservas. [Reservar una cita]" | El vacío es una invitación a actuar, con el botón correspondiente al lado — no solo un texto gris. |
| **Error de validación** | "El correo ya está registrado. ¿Ya tienes cuenta? [Iniciar sesión]" | Explica qué pasó y da el siguiente paso, sin "Ha ocurrido un error inesperado". |
| **Pago rechazado** | "El pago no pudo procesarse. Puedes intentar con otro medio de pago." | Nunca culpa al cliente ni expone detalles técnicos del error de Culqi. El botón vuelve a habilitarse acá, a diferencia del estado "Procesando". |
| **Horario ya no disponible** (condición de carrera, flujo 6a de CU-01) | "Ese horario se acaba de ocupar. Elige otro para continuar." | Inmediato, sin recargar toda la página. |

Los botones y los mensajes de confirmación usan siempre el mismo verbo: si el botón dice "Cancelar reserva", el toast de éxito dice "Reserva cancelada" — nunca "Cancelar" → "Operación completada".

---

## 7. Accesibilidad (checklist mínimo, aplicable a toda tarea del backlog)

- Contraste de texto ≥ 4.5:1 sobre cualquier fondo — verificar especialmente `--color-primary` (vino tinto) y `--color-accent` (dorado) sobre `--color-bg-marketing` (oscuro) y sobre `--color-bg`/`--color-surface` (claro) al definirlos en Tailwind; el dorado sobre oscuro suele pasar fácil, el vino tinto sobre oscuro es el que más riesgo tiene de quedar bajo 4.5:1 — probarlo antes de usarlo como texto (como fondo de botón sólido con texto claro encima no tiene este problema).
- Foco de teclado siempre visible (no se remueve el `outline` por defecto sin reemplazarlo por uno propio igual de visible).
- Todos los inputs de formulario con `<label>` asociado (VeeValidate + shadcn-vue ya lo facilita — no se debe romper con markup custom).
- Área táctil mínima de 44×44px en botones y acciones de mobile (agenda del peluquero, wizard de reserva).
- Calendario y wizard navegables por teclado, no solo con mouse/touch.
- `prefers-reduced-motion` respetado: cualquier transición o animación (ej. el paso entre pasos del wizard) se reduce a un cambio instantáneo si el usuario lo tiene activado en su sistema.
- Textos de estado (badges de color) nunca dependen solo del color — siempre van acompañados de texto ("Confirmada", "Cancelada"), por daltonismo.

---

## 8. Qué NO incluye este documento (a propósito)

- ❌ Modo oscuro togglable por el usuario — el fondo oscuro de la superficie de marketing (§1.1) es identidad de marca fija, no una preferencia que el cliente pueda activar/desactivar; la superficie operativa siempre es clara, sin opción de cambiarla. Un modo oscuro real y togglable para toda la app no está pedido en `spec.md`; se puede evaluar en `proposals.md` si se vuelve un requisito.
- ❌ Internacionalización de la UI (textos en otro idioma) — coherente con el alcance de `spec.md` (español único).
- ❌ Un design system documentado con Storybook u otra herramienta aparte — para este tamaño de proyecto, este `ui.md` + los componentes de shadcn-vue ya estilizados son suficiente documentación viva.
