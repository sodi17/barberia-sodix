# DATABASE — Esquema de base de datos (PostgreSQL puro, sin ORM)

> **Estado:** Aprobado — Fuente única de verdad sobre el esquema de datos.
> Este SQL es literal: es lo que se ejecuta como migraciones (`apps/backend/src/database/migrations/`). No hay `schema.prisma` de por medio — este documento **es** el schema.
> Cada tabla referencia las reglas de negocio (`RN-XX`) y funcionalidades (`F-XX`) de `spec.md` que la originan, para que quede trazado el porqué de cada columna.

---

## 1. Entidades (resumen)

```
usuarios ──┬── perfiles_peluquero (1:1, solo si rol = PELUQUERO)
           ├── horarios_laborales (1:N, solo peluqueros)
           ├── excepciones_horario (1:N, solo peluqueros; NULL = todo el local)
           ├── cuentas_externas (1:N por proveedor, solo si rol = CLIENTE; F-43)
           └── reservas (como cliente_id o peluquero_id)

servicios ── reservas (N:1)

reservas ──── pagos (1:1)
reservas ──── reservas (self-FK: reserva_origen_id, para reprogramaciones)

configuracion (tabla de parámetros globales, key-value)
```

No hay tabla `clientes` ni `peluqueros` ni `administradores` separadas: los tres roles viven en **una sola tabla `usuarios`** con una columna `rol`, porque comparten los mismos campos base (nombre, email, teléfono, password). El peluquero solo agrega datos propios en `perfiles_peluquero`. Esto evita duplicar lógica de autenticación por rol — coherente con "no construir de más" de `architecture.md`.

---

## 2. Extensión requerida

```sql
-- Necesaria para el constraint anti-solapamiento de horarios (sección 6).
-- gen_random_uuid() ya viene en el núcleo de PostgreSQL desde la v13, no requiere extensión.
CREATE EXTENSION IF NOT EXISTS btree_gist;
```

---

## 3. Tipos ENUM

```sql
CREATE TYPE rol_usuario     AS ENUM ('CLIENTE', 'PELUQUERO', 'ADMINISTRADOR');
CREATE TYPE tipo_excepcion  AS ENUM ('CIERRE', 'HORARIO_ESPECIAL');
CREATE TYPE estado_reserva  AS ENUM ('PENDIENTE_PAGO', 'CONFIRMADA', 'COMPLETADA', 'CANCELADA', 'NO_SHOW'); -- RN-07
CREATE TYPE medio_pago      AS ENUM ('TARJETA', 'YAPE'); -- RN-13
CREATE TYPE estado_pago     AS ENUM ('PENDIENTE', 'APROBADO', 'RECHAZADO', 'REEMBOLSADO');
```

---

## 4. Función utilitaria (updated_at automático)

Para no repetir lógica de "actualizar `updated_at`" en cada Service, se resuelve una sola vez a nivel de base de datos:

```sql
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

(Se engancha con un `CREATE TRIGGER ... BEFORE UPDATE` en cada tabla que tenga `updated_at`, ver más abajo.)

---

## 5. Tablas

### 5.1 `usuarios`
Base de los tres roles (cliente, peluquero, administrador — sección 2 de `spec.md`).

```sql
CREATE TABLE usuarios (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre         VARCHAR(150) NOT NULL,
  email          VARCHAR(255) NOT NULL UNIQUE,     -- RN-10
  telefono       VARCHAR(20)  NOT NULL UNIQUE,      -- RN-10
  password_hash  TEXT,                              -- nullable: NULL si el usuario solo entra vía Google (F-43, ver §5.9)
  rol            rol_usuario NOT NULL DEFAULT 'CLIENTE',
  activo         BOOLEAN NOT NULL DEFAULT TRUE,      -- F-08/F-31: baja lógica, nunca borrado físico
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_usuarios_updated_at
  BEFORE UPDATE ON usuarios
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

### 5.2 `perfiles_peluquero`
Datos adicionales, solo para usuarios con `rol = 'PELUQUERO'` (F-24). La validación de que el `usuario_id` referenciado tenga ese rol se hace en el `PeluqueroService`, no en un `CHECK` (Postgres no permite un `CHECK` que consulte otra tabla).

```sql
CREATE TABLE perfiles_peluquero (
  usuario_id     UUID PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  especialidad   VARCHAR(150),
  bio            TEXT,
  foto_url       TEXT
);
```

### 5.3 `servicios`
Catálogo de servicios (F-30).

```sql
CREATE TABLE servicios (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre            VARCHAR(150) NOT NULL,
  descripcion       TEXT,
  duracion_minutos  INTEGER NOT NULL CHECK (duracion_minutos > 0),
  precio            NUMERIC(10,2) NOT NULL CHECK (precio >= 0),
  activo            BOOLEAN NOT NULL DEFAULT TRUE,   -- RN-08
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_servicios_updated_at
  BEFORE UPDATE ON servicios
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

### 5.4 `horarios_laborales`
Horario semanal recurrente de cada peluquero (F-32, RN-02).

```sql
CREATE TABLE horarios_laborales (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  peluquero_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  dia_semana    SMALLINT NOT NULL CHECK (dia_semana BETWEEN 0 AND 6), -- 0 = domingo ... 6 = sábado
  hora_inicio   TIME NOT NULL,
  hora_fin      TIME NOT NULL,
  CHECK (hora_fin > hora_inicio)
);

CREATE INDEX idx_horarios_peluquero ON horarios_laborales(peluquero_id);
```

Un peluquero puede tener varias filas para el mismo día (ej. bloque mañana + bloque tarde con corte de almuerzo).

### 5.5 `excepciones_horario`
Feriados, cierres o horarios especiales puntuales (F-33). `peluquero_id = NULL` significa que aplica a todo el local.

```sql
CREATE TABLE excepciones_horario (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  peluquero_id  UUID REFERENCES usuarios(id) ON DELETE CASCADE, -- NULL = local completo
  fecha         DATE NOT NULL,
  tipo          tipo_excepcion NOT NULL,
  hora_inicio   TIME, -- solo si tipo = HORARIO_ESPECIAL
  hora_fin      TIME, -- solo si tipo = HORARIO_ESPECIAL
  motivo        VARCHAR(255)
);

CREATE INDEX idx_excepciones_fecha ON excepciones_horario(fecha);
```

### 5.6 `reservas`
El núcleo del sistema (F-10 a F-15, RN-01 a RN-09).

```sql
CREATE TABLE reservas (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id                  UUID NOT NULL REFERENCES usuarios(id),
  peluquero_id                UUID NOT NULL REFERENCES usuarios(id),
  servicio_id                 UUID NOT NULL REFERENCES servicios(id),
  fecha_hora_inicio           TIMESTAMPTZ NOT NULL,
  fecha_hora_fin              TIMESTAMPTZ NOT NULL,
  precio_snapshot             NUMERIC(10,2) NOT NULL,   -- RN-09: copia del precio al reservar
  duracion_snapshot_minutos   INTEGER NOT NULL,          -- RN-09: copia de la duración al reservar
  estado                      estado_reserva NOT NULL DEFAULT 'PENDIENTE_PAGO',
  reserva_origen_id           UUID REFERENCES reservas(id), -- trazabilidad de reprogramaciones (CU-07)
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (fecha_hora_fin > fecha_hora_inicio)
);

CREATE TRIGGER trg_reservas_updated_at
  BEFORE UPDATE ON reservas
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_reservas_peluquero_fecha ON reservas(peluquero_id, fecha_hora_inicio);
CREATE INDEX idx_reservas_cliente ON reservas(cliente_id);
```

#### 5.6.1 Anti-solapamiento a nivel de base de datos (RN-01, RN-06)

Esta es la única pieza "no trivial" de todo el schema, y existe por una razón concreta: el Service ya valida que no haya solapamiento antes de crear una reserva, pero bajo concurrencia (dos personas reservando el mismo horario al mismo milisegundo) esa validación en código puede fallar por condición de carrera. Un `EXCLUDE CONSTRAINT` de PostgreSQL cierra esa puerta de forma garantizada, sin necesidad de locks manuales ni colas:

```sql
-- Columna generada: convierte inicio/fin en un rango de tiempo, para poder comparar solapamientos
ALTER TABLE reservas ADD COLUMN periodo tstzrange
  GENERATED ALWAYS AS (tstzrange(fecha_hora_inicio, fecha_hora_fin, '[)')) STORED;

-- Un mismo peluquero no puede tener dos reservas activas que se crucen en el tiempo (RN-01)
ALTER TABLE reservas ADD CONSTRAINT no_solapamiento_peluquero
  EXCLUDE USING gist (peluquero_id WITH =, periodo WITH &&)
  WHERE (estado IN ('PENDIENTE_PAGO', 'CONFIRMADA'));

-- Un mismo cliente no puede tener dos reservas activas que se crucen, aunque sean con distintos peluqueros (RN-06)
ALTER TABLE reservas ADD CONSTRAINT no_solapamiento_cliente
  EXCLUDE USING gist (cliente_id WITH =, periodo WITH &&)
  WHERE (estado IN ('PENDIENTE_PAGO', 'CONFIRMADA'));
```

Si el `INSERT`/`UPDATE` viola alguna de estas dos reglas, PostgreSQL rechaza la operación con un error — el `ReservaService` debe capturar ese error (código `23P01`, `exclusion_violation`) y traducirlo al mensaje de "horario no disponible" que ve el cliente (flujo alternativo 6a de CU-01 en `spec.md`).

### 5.7 `pagos`
Un pago por reserva (F-16, F-17, RN-12 a RN-16).

```sql
CREATE TABLE pagos (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reserva_id        UUID NOT NULL UNIQUE REFERENCES reservas(id) ON DELETE CASCADE,
  monto_abono       NUMERIC(10,2) NOT NULL CHECK (monto_abono >= 0),   -- lo pagado online
  saldo_pendiente   NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (saldo_pendiente >= 0), -- a pagar en el local
  medio_pago        medio_pago NOT NULL,
  estado            estado_pago NOT NULL DEFAULT 'PENDIENTE',
  culqi_charge_id   VARCHAR(100),  -- id de cargo devuelto por Culqi
  culqi_refund_id   VARCHAR(100),  -- id de reembolso, si aplica (RN-14)
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_pagos_updated_at
  BEFORE UPDATE ON pagos
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

`reserva_id` es `UNIQUE` porque es una relación 1:1 — cada reserva tiene, a lo más, un pago asociado (no hay pagos parciales múltiples en v1; si el abono es menor al 100%, el resto se cobra en efectivo/POS físico en el local, fuera del sistema).

### 5.8 `configuracion`
Parámetros globales editables por el administrador, sin hardcodear (F-41, sección 8 de `spec.md`).

```sql
CREATE TABLE configuracion (
  clave       VARCHAR(100) PRIMARY KEY,
  valor       TEXT NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_configuracion_updated_at
  BEFORE UPDATE ON configuracion
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Valores iniciales (seed), tomados de la sección 8 de spec.md
INSERT INTO configuracion (clave, valor) VALUES
  ('porcentaje_abono', '100'),                          -- F-41, RN-13-bis (0-100)
  ('anticipacion_minima_horas', '1'),                    -- RN-03
  ('horizonte_maximo_dias', '60'),                       -- RN-04
  ('limite_cancelacion_horas', '2'),                     -- RN-05
  ('ventana_reserva_temporal_minutos', '10'),            -- RN-12
  ('permitir_pago_en_local_reserva_manual', 'true');     -- F-42, RN-17
```

Se usa una tabla clave-valor simple en vez de columnas sueltas en alguna tabla de "settings", porque es trivial agregar un parámetro nuevo (una fila más) sin migración. El `ConfiguracionService` es el único punto que lee/escribe esta tabla, y expone valores ya tipados (número, no texto) al resto de la app.

### 5.9 `cuentas_externas`
Vincula un `usuario` con su identidad en un proveedor OAuth externo (hoy solo Google, F-43). Tabla separada en vez de columnas sueltas en `usuarios`, para no ensuciar esa tabla con campos que no aplican a la mayoría de los usuarios (los que entran con contraseña), y para poder soportar otro proveedor en el futuro sin otra migración de columnas.

```sql
CREATE TABLE cuentas_externas (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id   UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  proveedor    VARCHAR(50) NOT NULL,   -- 'GOOGLE' por ahora; VARCHAR y no ENUM, para no requerir una migración de tipo si se agrega otro proveedor más adelante
  id_externo   VARCHAR(255) NOT NULL,  -- el "sub" (subject) que devuelve Google — identificador estable, no el email
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (proveedor, id_externo),      -- una cuenta de Google no puede vincularse a dos usuarios distintos
  UNIQUE (usuario_id, proveedor)       -- un usuario no puede vincular dos cuentas de Google distintas
);

CREATE INDEX idx_cuentas_externas_usuario ON cuentas_externas(usuario_id);
```

No lleva `updated_at` ni trigger — un vínculo de cuenta no se edita, solo se crea o se borra (si el usuario desvincula Google, lo cual no está en el alcance de v1 según `spec.md`).

---

## 6. Autenticación (JWT propio + login social opcional) — solo una tabla extra, y es mínima

El backend (NestJS) emite y valida el JWT con `@nestjs/jwt`, validando contra `usuarios.password_hash` (hasheado con `argon2` desde el `AuthService`, `architecture.md` §1.5) — sin librería de autenticación de terceros para el flujo de contraseña (Auth.js/Passport descartados para eso, `decisions.md` D-006/D-007). El JWT es autocontenido (viaja en una cookie `httpOnly`) y no requiere consultar la base en cada petición para validar la sesión, solo para las operaciones que sí tocan datos.

**Login con Google (F-43, `decisions.md` D-009):** acá sí se usa `@nestjs/passport` + `passport-google-oauth20` — es la excepción puntual a "sin Passport", justificada porque implementar el flujo OAuth 2.0 a mano (validación de `state`, intercambio de código por token) es más riesgoso que usar la librería estándar del ecosistema. Esto sí necesitó la tabla extra que ya se anticipaba acá: ver §5.9 `cuentas_externas`. La columna `usuarios.password_hash` pasó a ser **nullable** (§5.1) porque un usuario que solo entra por Google no tiene contraseña propia.

---

## 7. Tipos Kysely (`db/schema.ts`)

Este archivo es el que le da tipado a cada `.selectFrom(...)` / `.insertInto(...)` en los repositories. Es un espejo 1:1 de las tablas SQL de arriba — si cambia una columna, cambia aquí también.

```typescript
import type { ColumnType, Generated } from 'kysely';

export type RolUsuario = 'CLIENTE' | 'PELUQUERO' | 'ADMINISTRADOR';
export type EstadoReserva = 'PENDIENTE_PAGO' | 'CONFIRMADA' | 'COMPLETADA' | 'CANCELADA' | 'NO_SHOW';
export type MedioPago = 'TARJETA' | 'YAPE';
export type EstadoPago = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'REEMBOLSADO';
export type TipoExcepcion = 'CIERRE' | 'HORARIO_ESPECIAL';

export interface UsuariosTable {
  id: Generated<string>;
  nombre: string;
  email: string;
  telefono: string;
  password_hash: string | null;
  rol: RolUsuario;
  activo: Generated<boolean>;
  created_at: Generated<ColumnType<Date, string | undefined, never>>;
  updated_at: Generated<ColumnType<Date, string | undefined, never>>;
}

export interface PerfilesPeluqueroTable {
  usuario_id: string;
  especialidad: string | null;
  bio: string | null;
  foto_url: string | null;
}

export interface ServiciosTable {
  id: Generated<string>;
  nombre: string;
  descripcion: string | null;
  duracion_minutos: number;
  precio: string; // NUMERIC llega como string desde pg; se castea en el Service
  activo: Generated<boolean>;
  created_at: Generated<ColumnType<Date, string | undefined, never>>;
  updated_at: Generated<ColumnType<Date, string | undefined, never>>;
}

export interface HorariosLaboralesTable {
  id: Generated<string>;
  peluquero_id: string;
  dia_semana: number;
  hora_inicio: string; // TIME llega como string 'HH:MM:SS'
  hora_fin: string;
}

export interface ExcepcionesHorarioTable {
  id: Generated<string>;
  peluquero_id: string | null;
  fecha: ColumnType<Date, string, string>;
  tipo: TipoExcepcion;
  hora_inicio: string | null;
  hora_fin: string | null;
  motivo: string | null;
}

export interface ReservasTable {
  id: Generated<string>;
  cliente_id: string;
  peluquero_id: string;
  servicio_id: string;
  fecha_hora_inicio: ColumnType<Date, string, string>;
  fecha_hora_fin: ColumnType<Date, string, string>;
  precio_snapshot: string;
  duracion_snapshot_minutos: number;
  estado: Generated<EstadoReserva>;
  reserva_origen_id: string | null;
  created_at: Generated<ColumnType<Date, string | undefined, never>>;
  updated_at: Generated<ColumnType<Date, string | undefined, never>>;
}

export interface PagosTable {
  id: Generated<string>;
  reserva_id: string;
  monto_abono: string;
  saldo_pendiente: Generated<string>;
  medio_pago: MedioPago;
  estado: Generated<EstadoPago>;
  culqi_charge_id: string | null;
  culqi_refund_id: string | null;
  created_at: Generated<ColumnType<Date, string | undefined, never>>;
  updated_at: Generated<ColumnType<Date, string | undefined, never>>;
}

export interface ConfiguracionTable {
  clave: string;
  valor: string;
  updated_at: Generated<ColumnType<Date, string | undefined, never>>;
}

export interface CuentasExternasTable {
  id: Generated<string>;
  usuario_id: string;
  proveedor: string;
  id_externo: string;
  created_at: Generated<ColumnType<Date, string | undefined, never>>;
}

export interface Database {
  usuarios: UsuariosTable;
  perfiles_peluquero: PerfilesPeluqueroTable;
  servicios: ServiciosTable;
  horarios_laborales: HorariosLaboralesTable;
  excepciones_horario: ExcepcionesHorarioTable;
  reservas: ReservasTable;
  pagos: PagosTable;
  configuracion: ConfiguracionTable;
  cuentas_externas: CuentasExternasTable;
}
```

```typescript
// db/client.ts
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import type { Database } from './schema';

export const db = new Kysely<Database>({
  dialect: new PostgresDialect({
    pool: new Pool({ connectionString: process.env.DATABASE_URL }),
  }),
});
```

## 8-bis. Bootstrapping del primer administrador (`decisions.md` D-010)

Crear un `PELUQUERO` o `ADMINISTRADOR` requiere el endpoint `/api/admin/empleados` (F-31), que exige `@Roles('ADMINISTRADOR')` — es decir, hace falta que ya exista un administrador para crear al siguiente. Sin nada más, el sistema quedaría con **cero administradores para siempre**, porque nadie podría crear al primero.

**Solución:** una migración semilla (`011_seed_admin_inicial.ts`) que inserta un único usuario `rol = 'ADMINISTRADOR'`, leyendo el email, teléfono y contraseña desde variables de entorno (`ADMIN_INICIAL_EMAIL`, `ADMIN_INICIAL_TELEFONO`, `ADMIN_INICIAL_PASSWORD`) y hasheando la contraseña con `argon2` **en el momento de correr la migración** — nunca se guarda una contraseña fija ni en texto plano en el código ni en el historial de git, mismo principio que ya aplicamos a todos los demás secretos (`coding-standards.md` §3.7). Si esas variables no están definidas al momento de migrar, la migración falla con un error claro en vez de crear un admin con datos de relleno.

Estas tres variables solo se necesitan **una vez**, en el momento de correr esta migración — después se pueden quitar del `.env` sin que nada se rompa (el usuario ya quedó creado en la base).

### 7.1 Connection pooling — cómo evitar el anti-patrón de abrir una conexión por query

`pg.Pool` ya es, por diseño, un grupo de conexiones reutilizables — nunca abre/cierra una conexión TCP nueva en cada query, siempre que se cumplan estas condiciones:

- **El `Pool` se crea UNA sola vez** para toda la vida de la aplicación, nunca dentro de un método que se ejecute por cada request. En NestJS, esto se logra registrando el cliente de Kysely como un **provider singleton** (el comportamiento por defecto de Nest — no marcarlo nunca con `scope: Scope.REQUEST`, porque eso obliga a Nest a crear una instancia nueva del provider, y por lo tanto un `Pool` nuevo, en cada petición HTTP — exactamente el anti-patrón que se quiere evitar).
- **Tamaño máximo del pool explícito**, no dejarlo en el default silencioso: `new Pool({ connectionString: ..., max: 10 })`. El default de `pg` es 10 si no se especifica — se recomienda fijarlo explícitamente en el código para que quede documentado ahí mismo, no como un comportamiento implícito que nadie recuerda.
- **Cierre ordenado del pool al apagar la app** (`onModuleDestroy` en el provider de Nest, llamando a `pool.end()`) — sin esto, un reinicio del proceso (deploy, `docker compose restart`) puede dejar conexiones abiertas del lado de Postgres hasta que el propio Postgres las expire por timeout, desperdiciando conexiones del límite total (`max_connections` de Postgres, default 100) mientras tanto.

---

## 8. Migraciones

Se manejan con el sistema de migraciones de Kysely (ya definido en `architecture.md`, sección 1.2): cada archivo en `apps/backend/src/database/migrations/` exporta `up()` y `down()`, escritos con el query builder o con `sql\`...\`` para el SQL literal de arriba (tipos ENUM, `EXCLUDE CONSTRAINT`, triggers). El orden de migraciones sigue exactamente el orden de las tablas en la sección 5, porque respeta las dependencias de llaves foráneas:

```
001_extension_btree_gist.ts
002_usuarios.ts
003_perfiles_peluquero.ts
004_servicios.ts
005_horarios_laborales.ts
006_excepciones_horario.ts
007_reservas.ts              (incluye periodo + exclusion constraints)
008_pagos.ts
009_configuracion.ts         (incluye seed de valores iniciales)
010_cuentas_externas.ts      (agregada después de completar Fase 2 — F-43, D-009; incluye el ALTER TABLE usuarios para volver password_hash nullable)
011_seed_admin_inicial.ts    (agregada tras detectar el problema de bootstrapping — D-010; lee ADMIN_INICIAL_EMAIL/TELEFONO/PASSWORD del entorno, hashea con argon2, inserta el primer ADMINISTRADOR)
```

Cada tarea del backlog que toque una tabla nueva (ver `backlog.md`) debe venir acompañada de su archivo de migración correspondiente — nunca se modifica una tabla directamente en la base de datos de desarrollo sin su migración.
