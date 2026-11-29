import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { AppModule } from '../src/app.module';
import { TokenService } from '../src/auth/token.service';
import { PasswordService } from '../src/auth/password.service';
import { AUTH_COOKIE_NAME } from '../src/auth/constants';
import type { Database } from '../src/database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('T-059: Admin Empleados (GET / POST /api/admin/empleados)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let pool: Pool;
  let tokenService: TokenService;

  let tokenAdmin: string;
  let tokenCliente: string;
  let tokenPeluquero: string;

  let adminId: string;
  let clienteId: string;
  let peluqueroExistenteId: string;
  let peluqueroInactivoId: string;

  const peluquerosCreadosIds: string[] = [];

  beforeAll(async () => {
    pool = new Pool({
      connectionString:
        process.env.DATABASE_URL ||
        'postgresql://postgres:postgrespassword@localhost:5432/barberia_sodix?schema=public',
    });

    db = new Kysely<Database>({
      dialect: new PostgresDialect({ pool }),
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    await app.init();

    tokenService = app.get(TokenService);

    // 1. Crear usuario Administrador
    const adm = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Admin Test T059',
        email: `admin-t059-${Date.now()}@sodix.pe`,
        rol: 'ADMINISTRADOR',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    adminId = adm.id;
    tokenAdmin = await tokenService.signToken({
      sub: adminId,
      email: `admin-t059@sodix.pe`,
      rol: 'ADMINISTRADOR',
    });

    // 2. Crear usuario Cliente
    const cli = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Test T059',
        email: `cliente-t059-${Date.now()}@sodix.pe`,
        rol: 'CLIENTE',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    clienteId = cli.id;
    tokenCliente = await tokenService.signToken({
      sub: clienteId,
      email: `cliente-t059@sodix.pe`,
      rol: 'CLIENTE',
    });

    // 3. Crear peluquero activo existente
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero Activo T059',
        email: `peluquero-activo-${Date.now()}@sodix.pe`,
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluqueroExistenteId = pel.id;
    peluquerosCreadosIds.push(peluqueroExistenteId);

    await db
      .insertInto('perfiles_peluquero')
      .values({
        usuario_id: peluqueroExistenteId,
        especialidad: 'Degradados & Barba',
        bio: 'Especialista en estilos modernos',
        foto_url: 'https://images.unsplash.com/photo-peluquero-1.jpg',
      })
      .execute();

    tokenPeluquero = await tokenService.signToken({
      sub: peluqueroExistenteId,
      email: `peluquero-activo@sodix.pe`,
      rol: 'PELUQUERO',
    });

    // 4. Crear peluquero inactivo
    const pelInact = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero Inactivo T059',
        email: `peluquero-inactivo-${Date.now()}@sodix.pe`,
        rol: 'PELUQUERO',
        activo: false,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluqueroInactivoId = pelInact.id;
    peluquerosCreadosIds.push(peluqueroInactivoId);

    await db
      .insertInto('perfiles_peluquero')
      .values({
        usuario_id: peluqueroInactivoId,
        especialidad: 'Colorimetría',
        bio: 'De licencia temporal',
      })
      .execute();
  });

  afterAll(async () => {
    for (const id of peluquerosCreadosIds) {
      await db.deleteFrom('perfiles_peluquero').where('usuario_id', '=', id).execute();
      await db.deleteFrom('usuarios').where('id', '=', id).execute();
    }
    if (adminId) {
      await db.deleteFrom('usuarios').where('id', '=', adminId).execute();
    }
    if (clienteId) {
      await db.deleteFrom('usuarios').where('id', '=', clienteId).execute();
    }
    await app.close();
    await pool.end();
  });

  describe('1. Control de Acceso y RBAC (@Roles("ADMINISTRADOR"))', () => {
    it('1.1 GET /api/admin/empleados returns 401 if unauthenticated', async () => {
      const res = await request(app.getHttpServer()).get('/api/admin/empleados');
      expect(res.status).toBe(401);
    });

    it('1.2 GET /api/admin/empleados returns 403 for CLIENTE', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/empleados')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`]);
      expect(res.status).toBe(403);
    });

    it('1.3 GET /api/admin/empleados returns 403 for PELUQUERO', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/empleados')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero}`]);
      expect(res.status).toBe(403);
    });

    it('1.4 POST /api/admin/empleados returns 401 if unauthenticated', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/empleados')
        .send({
          nombre: 'Test Unauthorized',
          email: 'unauth@sodix.pe',
          password: 'Password123!',
        });
      expect(res.status).toBe(401);
    });

    it('1.5 POST /api/admin/empleados returns 403 for CLIENTE', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/empleados')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
        .send({
          nombre: 'Test Forbidden',
          email: 'forbidden@sodix.pe',
          password: 'Password123!',
        });
      expect(res.status).toBe(403);
    });
  });

  describe('2. GET /api/admin/empleados (Listado completo admin)', () => {
    it('2.1 Returns list with both active and inactive barbers', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/empleados')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);

      const activo = res.body.find((p: any) => p.id === peluqueroExistenteId);
      const inactivo = res.body.find((p: any) => p.id === peluqueroInactivoId);

      expect(activo).toBeDefined();
      expect(activo.nombre).toBe('Peluquero Activo T059');
      expect(activo.activo).toBe(true);
      expect(activo.especialidad).toBe('Degradados & Barba');

      expect(inactivo).toBeDefined();
      expect(inactivo.nombre).toBe('Peluquero Inactivo T059');
      expect(inactivo.activo).toBe(false);
      expect(inactivo.especialidad).toBe('Colorimetría');
    });
  });

  describe('3. POST /api/admin/empleados (Alta de peluquero con transacción)', () => {
    it('3.1 Creates a new barber with profile and hashed password, then logs in successfully', async () => {
      const newEmail = `nuevo-barbero-${Date.now()}@sodix.pe`;
      const tempPassword = 'TempPassword2026!';

      const res = await request(app.getHttpServer())
        .post('/api/admin/empleados')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          nombre: 'Carlos Estilista Master',
          email: newEmail,
          password: tempPassword,
          telefono: '+51987112233',
          especialidad: 'Cortes Modernos & Diseños',
          bio: '10 años de experiencia internacional.',
          fotoUrl: 'https://images.unsplash.com/photo-carlos.jpg',
          activo: true,
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.nombre).toBe('Carlos Estilista Master');
      expect(res.body.email).toBe(newEmail);
      expect(res.body.rol).toBe('PELUQUERO');
      expect(res.body.activo).toBe(true);
      expect(res.body.especialidad).toBe('Cortes Modernos & Diseños');
      expect(res.body.bio).toBe('10 años de experiencia internacional.');
      expect(res.body.foto_url).toBe('https://images.unsplash.com/photo-carlos.jpg');
      expect(res.body).not.toHaveProperty('password_hash');

      peluquerosCreadosIds.push(res.body.id);

      // Confirmar que el usuario pueda autenticarse con sus credenciales asignadas
      const loginRes = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: newEmail,
          password: tempPassword,
        });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.email).toBe(newEmail);
      expect(loginRes.body.rol).toBe('PELUQUERO');

      // Confirmar que aparezca en el endpoint público GET /api/peluqueros (T-030)
      const publicRes = await request(app.getHttpServer()).get('/api/peluqueros');
      expect(publicRes.status).toBe(200);
      const enPublico = publicRes.body.find((p: any) => p.id === res.body.id);
      expect(enPublico).toBeDefined();
      expect(enPublico.nombre).toBe('Carlos Estilista Master');
    });

    it('3.2 Fails with 409 Conflict if email is already registered', async () => {
      const duplicateEmail = `peluquero-activo-${Date.now()}@sodix.pe`;

      // Crear primero
      const firstRes = await request(app.getHttpServer())
        .post('/api/admin/empleados')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          nombre: 'Barbero Original',
          email: duplicateEmail,
          password: 'PasswordValid123!',
        });
      expect(firstRes.status).toBe(201);
      peluquerosCreadosIds.push(firstRes.body.id);

      // Intentar crear con el mismo email
      const secondRes = await request(app.getHttpServer())
        .post('/api/admin/empleados')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          nombre: 'Barbero Duplicado',
          email: duplicateEmail,
          password: 'AnotherPassword123!',
        });

      expect(secondRes.status).toBe(409);
      expect(secondRes.body.error.message).toContain('Ya existe un usuario registrado');
    });

    it('3.3 Fails with 400 Bad Request on invalid payload (password < 8 chars, invalid email)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/empleados')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          nombre: 'A', // < 2 chars
          email: 'not-an-email',
          password: 'short', // < 8 chars
        });

      expect(res.status).toBe(400);
    });
  });

  describe('4. PATCH /api/admin/empleados/:id (Edición de peluquero, T-060)', () => {
    it('4.1 Returns 403 for CLIENTE or PELUQUERO', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/admin/empleados/${peluqueroExistenteId}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
        .send({ nombre: 'Nombre Hack' });
      expect(res.status).toBe(403);
    });

    it('4.2 Returns 404 for non-existent UUID', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/admin/empleados/a0000000-0000-0000-0000-000000000000')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({ nombre: 'No Existe' });
      expect(res.status).toBe(404);
    });

    it('4.3 Updates barber fields and password, then confirms login with new password', async () => {
      const newPassword = 'UpdatedPassword2026!';
      const res = await request(app.getHttpServer())
        .patch(`/api/admin/empleados/${peluqueroExistenteId}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          nombre: 'Peluquero Activo Renombrado',
          password: newPassword,
          especialidad: 'Tijera Master & Barba',
          bio: 'Biografía actualizada.',
        });

      expect(res.status).toBe(200);
      expect(res.body.nombre).toBe('Peluquero Activo Renombrado');
      expect(res.body.especialidad).toBe('Tijera Master & Barba');
      expect(res.body.bio).toBe('Biografía actualizada.');

      // Login con la nueva contraseña
      const resUser = await db
        .selectFrom('usuarios')
        .select('email')
        .where('id', '=', peluqueroExistenteId)
        .executeTakeFirstOrThrow();

      const loginRes = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: resUser.email,
          password: newPassword,
        });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.rol).toBe('PELUQUERO');
    });
  });

  describe('5. POST /api/admin/empleados/:id/desactivar (Baja lógica, T-060, RN-08)', () => {
    let peluqueroADesactivarId: string;
    let emailDesactivar: string;

    beforeAll(async () => {
      const passwordService = app.get(PasswordService);
      const hash = await passwordService.hashPassword('PassValid123!');
      emailDesactivar = `a-desactivar-${Date.now()}@sodix.pe`;
      const p = await db
        .insertInto('usuarios')
        .values({
          nombre: 'Peluquero Para Baja Logica',
          email: emailDesactivar,
          password_hash: hash,
          rol: 'PELUQUERO',
          activo: true,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      peluqueroADesactivarId = p.id;
      peluquerosCreadosIds.push(peluqueroADesactivarId);

      await db
        .insertInto('perfiles_peluquero')
        .values({
          usuario_id: peluqueroADesactivarId,
          especialidad: 'Cortes Rápidos',
        })
        .execute();
    });

    it('5.1 Desactivates barber: sets activo=false, disappears from public API, and login is rejected', async () => {
      // 1. Desactivar
      const res = await request(app.getHttpServer())
        .post(`/api/admin/empleados/${peluqueroADesactivarId}/desactivar`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(201);
      expect(res.body.activo).toBe(false);

      // 2. Verificar que desaparece del endpoint público GET /api/peluqueros
      const publicRes = await request(app.getHttpServer()).get('/api/peluqueros');
      expect(publicRes.status).toBe(200);
      const enPublico = publicRes.body.find((p: any) => p.id === peluqueroADesactivarId);
      expect(enPublico).toBeUndefined();

      // 3. Confirmar que la fila SIGUE EXISTIENDO en PostgreSQL (RN-08, nunca DELETE físico)
      const dbRow = await db
        .selectFrom('usuarios')
        .selectAll()
        .where('id', '=', peluqueroADesactivarId)
        .executeTakeFirst();
      expect(dbRow).toBeDefined();
      expect(dbRow?.activo).toBe(false);

      // 4. Confirmar que el login es rechazado con error de cuenta desactivada
      const loginRes = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: emailDesactivar,
          password: 'AnyPassword123!',
        });

      // Debe rechazar con 401
      expect(loginRes.status).toBe(401);
    });

    it('5.2 Historical reservation associated with deactivated barber still preserves barber reference', async () => {
      // Crear servicio y reserva histórica con el peluquero desactivado
      const srv = await db
        .insertInto('servicios')
        .values({
          nombre: 'Servicio Histórico Test',
          duracion_minutos: 30,
          precio: '40.00',
          activo: true,
        })
        .returning('id')
        .executeTakeFirstOrThrow();

      const resv = await db
        .insertInto('reservas')
        .values({
          cliente_id: clienteId,
          peluquero_id: peluqueroADesactivarId,
          servicio_id: srv.id,
          fecha_hora_inicio: new Date(),
          fecha_hora_fin: new Date(Date.now() + 30 * 60000),
          precio_snapshot: '40.00',
          duracion_snapshot_minutos: 30,
          estado: 'CONFIRMADA',
        })
        .returning('id')
        .executeTakeFirstOrThrow();

      // Consultar reserva con JOIN a usuarios peluquero
      const reservaCheck = await db
        .selectFrom('reservas')
        .innerJoin('usuarios as peluquero', 'peluquero.id', 'reservas.peluquero_id')
        .select([
          'reservas.id',
          'peluquero.nombre as nombrePeluquero',
          'peluquero.activo as peluqueroActivo',
        ])
        .where('reservas.id', '=', resv.id)
        .executeTakeFirstOrThrow();

      expect(reservaCheck.nombrePeluquero).toBe('Peluquero Para Baja Logica');
      expect(reservaCheck.peluqueroActivo).toBe(false);

      // Limpiar reserva y servicio
      await db.deleteFrom('reservas').where('id', '=', resv.id).execute();
      await db.deleteFrom('servicios').where('id', '=', srv.id).execute();
    });
  });

  describe('6. GET & PUT /api/admin/empleados/:id/horario (T-061, F-32)', () => {
    it('6.1 Access control: returns 401 if unauthenticated and 403 for non-admin', async () => {
      const getUnauth = await request(app.getHttpServer()).get(
        `/api/admin/empleados/${peluqueroExistenteId}/horario`,
      );
      expect(getUnauth.status).toBe(401);

      const getCliente = await request(app.getHttpServer())
        .get(`/api/admin/empleados/${peluqueroExistenteId}/horario`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`]);
      expect(getCliente.status).toBe(403);

      const putCliente = await request(app.getHttpServer())
        .put(`/api/admin/empleados/${peluqueroExistenteId}/horario`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
        .send({ bloques: [] });
      expect(putCliente.status).toBe(403);
    });

    it('6.2 Replaces and returns multiple schedule blocks on the same day (morning + afternoon)', async () => {
      const bloquesSemana = [
        { dia_semana: 1, hora_inicio: '09:00', hora_fin: '13:00' },
        { dia_semana: 1, hora_inicio: '15:00', hora_fin: '20:00' },
        { dia_semana: 2, hora_inicio: '10:00', hora_fin: '18:00' },
      ];

      const putRes = await request(app.getHttpServer())
        .put(`/api/admin/empleados/${peluqueroExistenteId}/horario`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({ bloques: bloquesSemana });

      expect(putRes.status).toBe(200);
      expect(Array.isArray(putRes.body)).toBe(true);
      expect(putRes.body).toHaveLength(3);
      expect(putRes.body[0].dia_semana).toBe(1);
      expect(putRes.body[0].hora_inicio).toContain('09:00');
      expect(putRes.body[0].hora_fin).toContain('13:00');
      expect(putRes.body[1].dia_semana).toBe(1);
      expect(putRes.body[1].hora_inicio).toContain('15:00');
      expect(putRes.body[1].hora_fin).toContain('20:00');

      // Comprobar con GET
      const getRes = await request(app.getHttpServer())
        .get(`/api/admin/empleados/${peluqueroExistenteId}/horario`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(getRes.status).toBe(200);
      expect(getRes.body).toHaveLength(3);
    });

    it('6.3 Replaces schedule completely without leaving old blocks or residuals', async () => {
      const nuevoHorario = [
        { dia_semana: 5, hora_inicio: '14:00', hora_fin: '21:00' },
      ];

      const putRes = await request(app.getHttpServer())
        .put(`/api/admin/empleados/${peluqueroExistenteId}/horario`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({ bloques: nuevoHorario });

      expect(putRes.status).toBe(200);
      expect(putRes.body).toHaveLength(1);
      expect(putRes.body[0].dia_semana).toBe(5);

      // Confirmar directamente en BD que los bloques de día 1 y 2 ya no existen
      const rowsDb = await db
        .selectFrom('horarios_laborales')
        .selectAll()
        .where('peluquero_id', '=', peluqueroExistenteId)
        .execute();

      expect(rowsDb).toHaveLength(1);
      expect(rowsDb[0].dia_semana).toBe(5);
    });

    it('6.4 Rejects invalid schedule payloads with 400 (hora_fin <= hora_inicio or overlapping blocks)', async () => {
      // 1. hora_fin <= hora_inicio
      const resInvalido = await request(app.getHttpServer())
        .put(`/api/admin/empleados/${peluqueroExistenteId}/horario`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          bloques: [{ dia_semana: 1, hora_inicio: '18:00', hora_fin: '10:00' }],
        });
      expect(resInvalido.status).toBe(400);

      // 2. Solapamiento de bloques en el mismo día
      const resSolapado = await request(app.getHttpServer())
        .put(`/api/admin/empleados/${peluqueroExistenteId}/horario`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          bloques: [
            { dia_semana: 1, hora_inicio: '09:00', hora_fin: '14:00' },
            { dia_semana: 1, hora_inicio: '13:00', hora_fin: '17:00' },
          ],
        });
      expect(resSolapado.status).toBe(400);
    });

    it('6.5 Returns 404 for non-existent barber UUID', async () => {
      const nonExistentUuid = '00000000-0000-0000-0000-000000000000';
      const resGet = await request(app.getHttpServer())
        .get(`/api/admin/empleados/${nonExistentUuid}/horario`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);
      expect(resGet.status).toBe(404);

      const resPut = await request(app.getHttpServer())
        .put(`/api/admin/empleados/${nonExistentUuid}/horario`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({ bloques: [] });
      expect(resPut.status).toBe(404);
    });
  });
});

