import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { AppModule } from '../src/app.module';
import type { Database } from '../src/database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('T-034: CalendarioDisponibilidad Real Integration Test against PostgreSQL', () => {
  let app: INestApplication;
  let db: Kysely<Database>;

  let servicioId: string;
  let peluqueroId: string;
  let clienteId: string;
  let lunesFuturo: string;
  let martesFuturo: string;

  beforeAll(async () => {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL no está configurada');
    }

    db = new Kysely<Database>({
      dialect: new PostgresDialect({
        pool: new Pool({ connectionString }),
      }),
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();

    // Calcular próximo lunes y martes
    const formatLocalDate = (date: Date) => {
      const yr = date.getFullYear();
      const mo = String(date.getMonth() + 1).padStart(2, '0');
      const da = String(date.getDate()).padStart(2, '0');
      return `${yr}-${mo}-${da}`;
    };

    const d = new Date();
    const diasHastaLunes = (1 + 7 - d.getDay()) % 7 || 7;
    d.setDate(d.getDate() + diasHastaLunes);
    lunesFuturo = formatLocalDate(d);

    const dMartes = new Date(d);
    dMartes.setDate(dMartes.getDate() + 1);
    martesFuturo = formatLocalDate(dMartes);

    // 1. Crear Servicio de prueba (30 min)
    const srv = await db
      .insertInto('servicios')
      .values({
        nombre: 'Corte Calendario UI Integration',
        duracion_minutos: 30,
        precio: '50.00',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    servicioId = srv.id;

    // 2. Crear Peluquero de prueba
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Barbero UI Integration',
        email: 'barbero_ui_int@test.com',
        telefono: '977777777',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluqueroId = pel.id;

    // 3. Crear Cliente de prueba
    const cli = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente UI Integration',
        email: 'cliente_ui_int@test.com',
        telefono: '988888888',
        rol: 'CLIENTE',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    clienteId = cli.id;

    // 4. Horarios Lunes: 09:00 - 13:00 y 14:00 - 18:00
    // Horarios Martes: 10:00 - 14:00
    await db
      .insertInto('horarios_laborales')
      .values([
        {
          peluquero_id: peluqueroId,
          dia_semana: 1, // Lunes
          hora_inicio: '09:00:00',
          hora_fin: '13:00:00',
        },
        {
          peluquero_id: peluqueroId,
          dia_semana: 1, // Lunes
          hora_inicio: '14:00:00',
          hora_fin: '18:00:00',
        },
        {
          peluquero_id: peluqueroId,
          dia_semana: 2, // Martes
          hora_inicio: '10:00:00',
          hora_fin: '14:00:00',
        },
      ])
      .execute();

    // 5. Reserva CONFIRMADA a las 10:00-10:30 el lunes
    const [y, m, day] = lunesFuturo.split('-').map(Number);
    await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: new Date(y, m - 1, day, 10, 0, 0),
        fecha_hora_fin: new Date(y, m - 1, day, 10, 30, 0),
        precio_snapshot: '50.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .execute();
  });

  afterAll(async () => {
    // 6. Limpieza total de los datos de prueba
    if (peluqueroId) {
      await db.deleteFrom('horarios_laborales').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('reservas').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('usuarios').where('id', '=', peluqueroId).execute();
    }
    if (clienteId) {
      await db.deleteFrom('reservas').where('cliente_id', '=', clienteId).execute();
      await db.deleteFrom('usuarios').where('id', '=', clienteId).execute();
    }
    if (servicioId) {
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
    }

    await db.destroy();
    await app.close();
  });

  it('1. Consulta disponibilidad del lunes: comprueba que los horarios coincidan uno a uno con la BD real', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/disponibilidad')
      .query({
        servicioId,
        fecha: lunesFuturo,
        peluqueroId,
      });

    expect(res.status).toBe(200);
    const { bloques } = res.body;

    // Horarios esperados mañana (excluyendo 09:45, 10:00, 10:15 por la reserva de 10:00-10:30)
    expect(bloques.some((b: any) => b.horaInicio === '09:00')).toBe(true);
    expect(bloques.some((b: any) => b.horaInicio === '09:15')).toBe(true);
    expect(bloques.some((b: any) => b.horaInicio === '09:30')).toBe(true);
    
    // Solapamiento descartado
    expect(bloques.some((b: any) => b.horaInicio === '09:45')).toBe(false);
    expect(bloques.some((b: any) => b.horaInicio === '10:00')).toBe(false);
    expect(bloques.some((b: any) => b.horaInicio === '10:15')).toBe(false);

    // Reanudación post-reserva
    expect(bloques.some((b: any) => b.horaInicio === '10:30')).toBe(true);
    expect(bloques.some((b: any) => b.horaInicio === '12:30')).toBe(true);

    // Almuerzo 13:00 - 14:00 descartado
    expect(bloques.some((b: any) => b.horaInicio === '12:45')).toBe(false);
    expect(bloques.some((b: any) => b.horaInicio === '13:00')).toBe(false);
    expect(bloques.some((b: any) => b.horaInicio === '13:30')).toBe(false);

    // Turno tarde
    expect(bloques.some((b: any) => b.horaInicio === '14:00')).toBe(true);
    expect(bloques.some((b: any) => b.horaInicio === '17:30')).toBe(true);
  });

  it('2. Consulta disponibilidad del martes: comprueba que cambiar de fecha consulte y devuelva el nuevo horario', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/disponibilidad')
      .query({
        servicioId,
        fecha: martesFuturo,
        peluqueroId,
      });

    expect(res.status).toBe(200);
    const { bloques } = res.body;

    // Martes horario es 10:00 a 14:00
    expect(bloques.some((b: any) => b.horaInicio === '09:00')).toBe(false);
    expect(bloques.some((b: any) => b.horaInicio === '10:00')).toBe(true);
    expect(bloques.some((b: any) => b.horaInicio === '13:30')).toBe(true);
    expect(bloques.some((b: any) => b.horaInicio === '14:00')).toBe(false); // Último servicio termina 14:00
  });
});
