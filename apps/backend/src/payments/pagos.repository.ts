import { Inject, Injectable } from '@nestjs/common';
import { Kysely, type Selectable } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import type { Database, PagosTable, MedioPago } from '../database/schema';

@Injectable()
export class PagosRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  /**
   * Crea un registro de pago en estado inicial PENDIENTE.
   */
  async crear(
    reservaId: string,
    montoAbono: string | number,
    saldoPendiente: string | number,
    medioPago: MedioPago,
  ): Promise<Selectable<PagosTable>> {
    return await this.db
      .insertInto('pagos')
      .values({
        reserva_id: reservaId,
        monto_abono: String(montoAbono),
        saldo_pendiente: String(saldoPendiente),
        medio_pago: medioPago,
        estado: 'PENDIENTE',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  /**
   * Marca el pago como APROBADO y guarda el ID de cargo de Culqi.
   */
  async marcarAprobado(
    pagoId: string,
    culqiChargeId: string,
  ): Promise<Selectable<PagosTable> | undefined> {
    return await this.db
      .updateTable('pagos')
      .set({
        estado: 'APROBADO',
        culqi_charge_id: culqiChargeId,
      })
      .where('id', '=', pagoId)
      .returningAll()
      .executeTakeFirst();
  }

  /**
   * Marca el pago como RECHAZADO.
   */
  async marcarRechazado(pagoId: string): Promise<Selectable<PagosTable> | undefined> {
    return await this.db
      .updateTable('pagos')
      .set({
        estado: 'RECHAZADO',
      })
      .where('id', '=', pagoId)
      .returningAll()
      .executeTakeFirst();
  }

  /**
   * Marca el pago como REEMBOLSADO y registra el ID de reembolso de Culqi.
   */
  async marcarReembolsado(
    pagoId: string,
    culqiRefundId: string,
  ): Promise<Selectable<PagosTable> | undefined> {
    return await this.db
      .updateTable('pagos')
      .set({
        estado: 'REEMBOLSADO',
        culqi_refund_id: culqiRefundId,
      })
      .where('id', '=', pagoId)
      .returningAll()
      .executeTakeFirst();
  }

  /**
   * Busca el pago asociado a una reserva (clave para idempotencia en T-045).
   */
  async buscarPorReservaId(reservaId: string): Promise<Selectable<PagosTable> | undefined> {
    return await this.db
      .selectFrom('pagos')
      .selectAll()
      .where('reserva_id', '=', reservaId)
      .executeTakeFirst();
  }

  /**
   * Reinicia un pago rechazado a PENDIENTE para un nuevo intento limpio (T-045).
   */
  async reiniciarIntento(
    pagoId: string,
    medioPago: MedioPago,
    montoAbono: string | number,
    saldoPendiente: string | number,
  ): Promise<Selectable<PagosTable>> {
    return await this.db
      .updateTable('pagos')
      .set({
        estado: 'PENDIENTE',
        medio_pago: medioPago,
        monto_abono: String(montoAbono),
        saldo_pendiente: String(saldoPendiente),
        culqi_charge_id: null,
      })
      .where('id', '=', pagoId)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  /**
   * Busca el pago por el ID de cargo de Culqi (T-046).
   */
  async buscarPorCulqiChargeId(culqiChargeId: string): Promise<Selectable<PagosTable> | undefined> {
    return await this.db
      .selectFrom('pagos')
      .selectAll()
      .where('culqi_charge_id', '=', culqiChargeId)
      .executeTakeFirst();
  }

  /**
   * Actualiza el pago a APROBADO y la reserva a CONFIRMADA de forma atómica en una transacción.
   */
  async marcarAprobadoConReserva(
    pagoId: string,
    reservaId: string,
    culqiChargeId: string,
  ): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      await trx
        .updateTable('pagos')
        .set({
          estado: 'APROBADO',
          culqi_charge_id: culqiChargeId,
        })
        .where('id', '=', pagoId)
        .execute();

      await trx
        .updateTable('reservas')
        .set({
          estado: 'CONFIRMADA',
        })
        .where('id', '=', reservaId)
        .execute();
    });
  }

  /**
   * Actualiza el pago a REEMBOLSADO o ANULADO y la reserva a CANCELADA de forma atómica en una transacción.
   */
  async marcarReembolsadoConReserva(
    pagoId: string,
    reservaId: string,
    culqiRefundId: string,
    estadoPago: 'ANULADO' | 'REEMBOLSADO' = 'REEMBOLSADO',
    montoReembolsado?: number | string,
    montoRetenido?: number | string,
  ): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      const updateData: any = {
        estado: estadoPago,
        culqi_refund_id: culqiRefundId,
      };
      if (montoReembolsado !== undefined) {
        updateData.monto_reembolsado = String(montoReembolsado);
      }
      if (montoRetenido !== undefined) {
        updateData.monto_retenido = String(montoRetenido);
      }

      await trx
        .updateTable('pagos')
        .set(updateData)
        .where('id', '=', pagoId)
        .execute();

      await trx
        .updateTable('reservas')
        .set({
          estado: 'CANCELADA',
        })
        .where('id', '=', reservaId)
        .execute();
    });
  }
}
