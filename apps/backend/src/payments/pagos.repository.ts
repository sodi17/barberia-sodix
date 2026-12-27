import { Inject, Injectable } from '@nestjs/common';
import { Kysely, type Selectable } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import { getCurrentBarberiaId } from '../common/tenant-context';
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
    const barberiaId = getCurrentBarberiaId();
    return await this.db
      .insertInto('pagos')
      .values({
        ...(barberiaId ? { barberia_id: barberiaId } : {}),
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
   * Actualiza el pago a APROBADO y la reserva a CONFIRMADA de forma atómica en una transacción,
   * registrando el ingreso correspondiente en movimientos_caja.
   */
  async marcarAprobadoConReserva(
    pagoId: string,
    reservaId: string,
    culqiChargeId: string,
    registradoPorId?: string,
  ): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      const pago = await trx
        .updateTable('pagos')
        .set({
          estado: 'APROBADO',
          culqi_charge_id: culqiChargeId,
        })
        .where('id', '=', pagoId)
        .returning(['monto_abono', 'medio_pago'])
        .executeTakeFirst();

      await trx
        .updateTable('reservas')
        .set({
          estado: 'CONFIRMADA',
        })
        .where('id', '=', reservaId)
        .execute();

      if (pago && Number(pago.monto_abono) > 0) {
        const barberiaId = getCurrentBarberiaId();
        await trx
          .insertInto('movimientos_caja')
          .values({
            ...(barberiaId ? { barberia_id: barberiaId } : {}),
            reserva_id: reservaId,
            monto: pago.monto_abono,
            medio_pago: pago.medio_pago,
            tipo: 'INGRESO',
            origen: culqiChargeId === 'MANUAL_LOCAL' ? 'LOCAL' : 'WEB',
            nota:
              culqiChargeId === 'MANUAL_LOCAL'
                ? 'Cobro en local al crear reserva'
                : 'Pago web (Culqi)',
            registrado_por_id: registradoPorId ?? null,
          })
          .execute();
      }
    });
  }

  /**
   * Actualiza el pago a REEMBOLSADO o ANULADO y la reserva a CANCELADA de forma atómica en una transacción,
   * registrando el movimiento de reembolso en movimientos_caja cuando hay monto devuelto.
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

      const pago = await trx
        .updateTable('pagos')
        .set(updateData)
        .where('id', '=', pagoId)
        .returning(['monto_abono', 'medio_pago', 'culqi_charge_id'])
        .executeTakeFirst();

      await trx
        .updateTable('reservas')
        .set({
          estado: 'CANCELADA',
        })
        .where('id', '=', reservaId)
        .execute();

      if (pago && estadoPago === 'REEMBOLSADO') {
        const montoDevuelto =
          montoReembolsado !== undefined
            ? Number(montoReembolsado)
            : Number(pago.monto_abono);

        if (montoDevuelto > 0) {
          const barberiaId = getCurrentBarberiaId();
          await trx
            .insertInto('movimientos_caja')
            .values({
              ...(barberiaId ? { barberia_id: barberiaId } : {}),
              reserva_id: reservaId,
              monto: montoDevuelto.toFixed(2),
              medio_pago: pago.medio_pago,
              tipo: 'REEMBOLSO',
              origen:
                pago.medio_pago === 'EFECTIVO' ||
                pago.culqi_charge_id === 'MANUAL_LOCAL'
                  ? 'LOCAL'
                  : 'WEB',
              nota: 'Reembolso de reserva',
              registrado_por_id: null,
            })
            .execute();
        }
      }
    });
  }

  /**
   * Registra el cobro en local del saldo pendiente de una reserva de forma atómica,
   * actualizando pagos/reserva e insertando el ingreso en movimientos_caja.
   */
  async registrarCobroLocalAtomico(params: {
    reservaId: string;
    precioSnapshot: string;
    medioPago: MedioPago;
    nota?: string;
    registradoPorId?: string;
  }): Promise<{
    pagoId: string;
    montoCobrado: number;
    montoAbonoTotal: number;
    medioPago: MedioPago;
  }> {
    return await this.db.transaction().execute(async (trx) => {
      const pagoExistente = await trx
        .selectFrom('pagos')
        .selectAll()
        .where('reserva_id', '=', params.reservaId)
        .executeTakeFirst();

      let pagoId: string;
      let montoCobrado: number;
      let montoAbonoTotal: number;

      if (!pagoExistente) {
        montoCobrado = Number(params.precioSnapshot);
        montoAbonoTotal = montoCobrado;
        const barberiaId = getCurrentBarberiaId();
        const nuevo = await trx
          .insertInto('pagos')
          .values({
            ...(barberiaId ? { barberia_id: barberiaId } : {}),
            reserva_id: params.reservaId,
            monto_abono: montoAbonoTotal.toFixed(2),
            saldo_pendiente: '0.00',
            medio_pago: params.medioPago,
            estado: 'APROBADO',
            culqi_charge_id: 'MANUAL_LOCAL',
          })
          .returningAll()
          .executeTakeFirstOrThrow();
        pagoId = nuevo.id;
      } else {
        const saldoActual = Number(pagoExistente.saldo_pendiente);
        const abonoPrevio = Number(pagoExistente.monto_abono);
        montoCobrado = saldoActual > 0 ? saldoActual : Number(params.precioSnapshot) - abonoPrevio;
        montoAbonoTotal = abonoPrevio + montoCobrado;

        // Si no había abono previo, actualizamos el medio_pago del registro principal al elegido en local
        const medioPagoFinal =
          abonoPrevio === 0 ? params.medioPago : pagoExistente.medio_pago;

        await trx
          .updateTable('pagos')
          .set({
            monto_abono: montoAbonoTotal.toFixed(2),
            saldo_pendiente: '0.00',
            estado: 'APROBADO',
            medio_pago: medioPagoFinal,
            culqi_charge_id: pagoExistente.culqi_charge_id || 'MANUAL_LOCAL',
          })
          .where('id', '=', pagoExistente.id)
          .execute();
        pagoId = pagoExistente.id;
      }

      await trx
        .updateTable('reservas')
        .set({ estado: 'CONFIRMADA' })
        .where('id', '=', params.reservaId)
        .where('estado', '=', 'PENDIENTE_PAGO')
        .execute();

      await trx
        .insertInto('movimientos_caja')
        .values({
          ...(getCurrentBarberiaId() ? { barberia_id: getCurrentBarberiaId() } : {}),
          reserva_id: params.reservaId,
          monto: montoCobrado.toFixed(2),
          medio_pago: params.medioPago,
          tipo: 'INGRESO',
          origen: 'LOCAL',
          nota: params.nota || 'Cobro en local',
          registrado_por_id: params.registradoPorId ?? null,
        })
        .execute();

      return {
        pagoId,
        montoCobrado: Number(montoCobrado.toFixed(2)),
        montoAbonoTotal: Number(montoAbonoTotal.toFixed(2)),
        medioPago: params.medioPago,
      };
    });
  }
}
