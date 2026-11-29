import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { ReservasRepository } from '../src/reservas/reservas.repository';
import { ReservasService } from '../src/reservas/reservas.service';
import { DisponibilidadService } from '../src/horarios/disponibilidad.service';
import { PagosRepository } from '../src/payments/pagos.repository';
import { ConfiguracionRepository } from '../src/configuracion/configuracion.repository';
import { ConfiguracionService } from '../src/configuracion/configuracion.service';
import type { Database } from '../src/database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('T-035: ReservasService & Repository Real PostgreSQL Integration Tests', () => {
  let db: Kysely<Database>;
  let reservasRepo: ReservasRepository;
  let disponibilidadService: DisponibilidadService;
  let reservasService: ReservasService;

  let servicioId: string;
  let peluqueroId: string;
  let peluquero2Id: string;
  let clienteId: string;
  let cliente2Id: string;
  let lunesFuturo: string;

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

    reservasRepo = new ReservasRepository(db);
    disponibilidadService = new DisponibilidadService(db);
    const pagosRepo = new PagosRepository(db);
    const configRepo = new ConfiguracionRepository(db);
    const configService = new ConfiguracionService(configRepo);
    const paymentGatewayMock: any = { crearReembolso: vi.fn() };
    reservasService = new ReservasService(
      reservasRepo,
      disponibilidadService,
      configService,
      pagosRepo,
      paymentGatewayMock,
      { enviar: vi.fn().mockResolvedValue({ success: true }) } as any,
    );

    // Calcular próximo lunes
    const d = new Date();
    const diasHastaLunes = (1 + 7 - d.getDay()) % 7 || 7;
    d.setDate(d.getDate() + diasHastaLunes);
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const da = String(d.getDate()).padStart(2, '0');
    lunesFuturo = `${yr}-${mo}-${da}`;

    // 1. Crear Servicio de prueba (30 min, S/ 45.00)
    const srv = await db
      .insertInto('servicios')
      .values({
        nombre: 'Corte Reservas Test T-035',
        duracion_minutos: 30,
        precio: '45.00',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    servicioId = srv.id;

    // 2. Crear Peluquero 1
    const p1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero Test T-035 A',
        email: 'peluquero_t035_a@test.com',
        telefono: '966666601',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluqueroId = p1.id;

    // 3. Crear Peluquero 2
    const p2 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero Test T-035 B',
        email: 'peluquero_t035_b@test.com',
        telefono: '966666602',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluquero2Id = p2.id;

    // 4. Crear Cliente 1 y Cliente 2
    const c1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Test T-035 A',
        email: 'cliente_t035_a@test.com',
        telefono: '966666603',
        rol: 'CLIENTE',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    clienteId = c1.id;

    const c2 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Test T-035 B',
        email: 'cliente_t035_b@test.com',
        telefono: '966666604',
        rol: 'CLIENTE',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    cliente2Id = c2.id;

    // 5. Horarios Lunes
    // Peluquero 1: 09:00 a 14:00
    // Peluquero 2: 10:00 a 15:00
    await db
      .insertInto('horarios_laborales')
      .values([
        {
          peluquero_id: peluqueroId,
          dia_semana: 1,
          hora_inicio: '09:00:00',
          hora_fin: '14:00:00',
        },
        {
          peluquero_id: peluquero2Id,
          dia_semana: 1,
          hora_inicio: '10:00:00',
          hora_fin: '15:00:00',
        },
      ])
      .execute();
  });

  afterAll(async () => {
    // 6. Limpieza total de los datos de prueba
    if (peluqueroId) {
      await db.deleteFrom('horarios_laborales').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('reservas').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('usuarios').where('id', '=', peluqueroId).execute();
    }
    if (peluquero2Id) {
      await db.deleteFrom('horarios_laborales').where('peluquero_id', '=', peluquero2Id).execute();
      await db.deleteFrom('reservas').where('peluquero_id', '=', peluquero2Id).execute();
      await db.deleteFrom('usuarios').where('id', '=', peluquero2Id).execute();
    }
    if (clienteId) {
      await db.deleteFrom('reservas').where('cliente_id', '=', clienteId).execute();
      await db.deleteFrom('usuarios').where('id', '=', clienteId).execute();
    }
    if (cliente2Id) {
      await db.deleteFrom('reservas').where('cliente_id', '=', cliente2Id).execute();
      await db.deleteFrom('usuarios').where('id', '=', cliente2Id).execute();
    }
    if (servicioId) {
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
    }

    await db.destroy();
  });

  it('1. Reserva válida con peluqueroId específico -> PENDIENTE_PAGO creada con snapshots correctos', async () => {
    const [y, m, d] = lunesFuturo.split('-').map(Number);
    const fechaHoraInicio = new Date(y, m - 1, d, 9, 0, 0);

    const reserva = await reservasService.crear(clienteId, {
      servicioId,
      peluqueroId,
      fechaHoraInicio,
    });

    expect(reserva.id).toBeDefined();
    expect(reserva.clienteId).toBe(clienteId);
    expect(reserva.peluqueroId).toBe(peluqueroId);
    expect(reserva.servicioId).toBe(servicioId);
    expect(reserva.estado).toBe('PENDIENTE_PAGO');
    expect(Number(reserva.precioSnapshot)).toBe(45.0);
    expect(reserva.duracionSnapshotMinutos).toBe(30);
    expect(reserva.expiraEn).toBeDefined();

    // fecha_hora_fin debe ser 09:30
    const finEsperado = new Date(y, m - 1, d, 9, 30, 0);
    expect(new Date(reserva.fechaHoraFin).getTime()).toBe(finEsperado.getTime());

    // Limpiar esta reserva
    await db.deleteFrom('reservas').where('id', '=', reserva.id).execute();
  });

  it('2. Reserva válida SIN peluqueroId -> asigna un peluquero disponible de verdad', async () => {
    const [y, m, d] = lunesFuturo.split('-').map(Number);
    // A las 09:00 solo peluquero 1 trabaja
    const fechaHoraInicio = new Date(y, m - 1, d, 9, 0, 0);

    const reserva = await reservasService.crear(clienteId, {
      servicioId,
      fechaHoraInicio,
    });

    expect(reserva.id).toBeDefined();
    expect(reserva.peluqueroId).toBeTruthy();
    expect(reserva.estado).toBe('PENDIENTE_PAGO');

    // Limpiar esta reserva
    await db.deleteFrom('reservas').where('id', '=', reserva.id).execute();
  });

  it('3. Reserva PENDIENTE_PAGO vencida (más vieja que ventana) -> la cancela y reintenta exitosamente', async () => {
    const [y, m, d] = lunesFuturo.split('-').map(Number);
    const fechaHoraInicio = new Date(y, m - 1, d, 11, 0, 0);
    const fechaHoraFin = new Date(y, m - 1, d, 11, 30, 0);

    // Crear reserva temporal vieja (creada hace 30 minutos, superando la ventana de 10 min)
    const fechaCreacionVieja = new Date(Date.now() - 30 * 60 * 1000);

    const reservaVieja = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente2Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: fechaHoraInicio,
        fecha_hora_fin: fechaHoraFin,
        precio_snapshot: '45.00',
        duracion_snapshot_minutos: 30,
        estado: 'PENDIENTE_PAGO',
        created_at: fechaCreacionVieja,
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    // Intentar crear una nueva reserva para Cliente 1 en el mismo horario
    const nuevaReserva = await reservasService.crear(clienteId, {
      servicioId,
      peluqueroId,
      fechaHoraInicio,
    });

    expect(nuevaReserva.id).toBeDefined();
    expect(nuevaReserva.id).not.toBe(reservaVieja.id);
    expect(nuevaReserva.clienteId).toBe(clienteId);

    // Confirmar que la reserva vieja fue actualizada a CANCELADA en la base de datos
    const reservaViejaDb = await db
      .selectFrom('reservas')
      .select('estado')
      .where('id', '=', reservaVieja.id)
      .executeTakeFirst();

    expect(reservaViejaDb?.estado).toBe('CANCELADA');

    // Limpieza
    await db.deleteFrom('reservas').where('id', 'in', [reservaVieja.id, nuevaReserva.id]).execute();
  });

  it('4. Reserva PENDIENTE_PAGO reciente (activa dentro de la ventana) -> debe fallar y NO cancelar', async () => {
    const [y, m, d] = lunesFuturo.split('-').map(Number);
    const fechaHoraInicio = new Date(y, m - 1, d, 11, 0, 0);
    const fechaHoraFin = new Date(y, m - 1, d, 11, 30, 0);

    // Crear reserva temporal reciente (creada hace 1 minuto)
    const fechaCreacionReciente = new Date(Date.now() - 1 * 60 * 1000);

    const reservaReciente = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente2Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: fechaHoraInicio,
        fecha_hora_fin: fechaHoraFin,
        precio_snapshot: '45.00',
        duracion_snapshot_minutos: 30,
        estado: 'PENDIENTE_PAGO',
        created_at: fechaCreacionReciente,
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    // Intentar crear otra reserva que colisione
    await expect(
      reservasService.crear(clienteId, {
        servicioId,
        peluqueroId,
        fechaHoraInicio,
      }),
    ).rejects.toThrow();

    // Confirmar que la reserva reciente sigue PENDIENTE_PAGO
    const reservaRecienteDb = await db
      .selectFrom('reservas')
      .select('estado')
      .where('id', '=', reservaReciente.id)
      .executeTakeFirst();

    expect(reservaRecienteDb?.estado).toBe('PENDIENTE_PAGO');

    // Limpieza
    await db.deleteFrom('reservas').where('id', '=', reservaReciente.id).execute();
  });

  it('5. Doble reserva del mismo cliente en horario solapado con OTRO peluquero (RN-06) -> debe fallar por EXCLUDE CONSTRAINT', async () => {
    const [y, m, d] = lunesFuturo.split('-').map(Number);
    const inicio1 = new Date(y, m - 1, d, 10, 0, 0);
    const fin1 = new Date(y, m - 1, d, 10, 30, 0);

    // Cliente 1 reserva con Peluquero 1 a las 10:00-10:30
    const reserva1 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicio1,
        fecha_hora_fin: fin1,
        precio_snapshot: '45.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    // Mismo Cliente 1 intenta reservar con Peluquero 2 a las 10:15 (solapa con 10:00-10:30)
    const inicio2 = new Date(y, m - 1, d, 10, 15, 0);

    await expect(
      reservasService.crear(clienteId, {
        servicioId,
        peluqueroId: peluquero2Id,
        fechaHoraInicio: inicio2,
      }),
    ).rejects.toThrow();

    // Limpieza
    await db.deleteFrom('reservas').where('id', '=', reserva1.id).execute();
  });
});
