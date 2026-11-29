import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function main() {
  const reservaId = '8b48bbff-1dfc-4a43-8b15-9e54bd8a6366';
  const res = await pool.query(
    `SELECT r.*, p.id as pago_id, p.estado as pago_estado, p.monto_abono, p.culqi_charge_id, p.culqi_refund_id
     FROM reservas r
     LEFT JOIN pagos p ON r.id = p.reserva_id
     WHERE r.id = $1`,
    [reservaId]
  );
  console.log('Reserva:', JSON.stringify(res.rows[0], null, 2));
  await pool.end();
}

main().catch(console.error);
