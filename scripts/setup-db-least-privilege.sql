-- ==============================================================================
-- BARBERÍA SODIX: Script de Configuración de Menor Privilegio en PostgreSQL
-- Tarea: T-084 / coding-standards.md §3.11
-- ==============================================================================
-- Este script configura la separación de responsabilidades entre el usuario de
-- migraciones (DDL) y el usuario de ejecución de la aplicación (DML únicamente).
--
-- Uso en producción:
--   psql -U postgres -d barberia_sodix -f scripts/setup-db-least-privilege.sql
-- ==============================================================================

\set ON_ERROR_STOP on

BEGIN;

-- 1. Crear rol para migraciones DDL (si no existe)
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'sodix_migrator') THEN
    CREATE ROLE sodix_migrator WITH LOGIN PASSWORD 'CAMBIAR_PASSWORD_MIGRATOR_PROD';
  END IF;
END
$$;

-- 2. Crear rol para ejecución de la aplicación en caliente (DML únicamente)
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'sodix_app') THEN
    CREATE ROLE sodix_app WITH LOGIN PASSWORD 'CAMBIAR_PASSWORD_APP_PROD';
  END IF;
END
$$;

-- 3. Revocar privilegios inseguros por defecto del rol público en schema public
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO sodix_migrator;
GRANT USAGE ON SCHEMA public TO sodix_app;

-- 4. Asignar permisos al usuario de migraciones (DDL completo sobre public)
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO sodix_migrator;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO sodix_migrator;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO sodix_migrator;

ALTER DEFAULT PRIVILEGES FOR ROLE sodix_migrator IN SCHEMA public
  GRANT ALL PRIVILEGES ON TABLES TO sodix_migrator;
ALTER DEFAULT PRIVILEGES FOR ROLE sodix_migrator IN SCHEMA public
  GRANT ALL PRIVILEGES ON SEQUENCES TO sodix_migrator;

-- 5. Asignar permisos mínimos de solo datos al usuario de aplicación (DML únicamente)
-- Permite SELECT, INSERT, UPDATE, DELETE sobre tablas existentes
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO sodix_app;

-- Permite uso y avance de secuencias (IDs autoincrementales/UUIDs)
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO sodix_app;

-- Asegurar que futuras tablas creadas por sodix_migrator tengan automáticamente DML para sodix_app
ALTER DEFAULT PRIVILEGES FOR ROLE sodix_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO sodix_app;

ALTER DEFAULT PRIVILEGES FOR ROLE sodix_migrator IN SCHEMA public
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO sodix_app;

-- 6. Garantizar que sodix_app NUNCA pueda crear, alterar o borrar tablas en caliente
REVOKE CREATE ON SCHEMA public FROM sodix_app;

COMMIT;

-- ==============================================================================
-- Verificación recomendada post-ejecución:
-- SELECT table_name, privilege_type
-- FROM information_schema.role_table_grants
-- WHERE grantee = 'sodix_app';
-- ==============================================================================
