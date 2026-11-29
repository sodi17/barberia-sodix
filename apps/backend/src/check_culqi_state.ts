import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

async function checkCulqi() {
  const sk = process.env.CULQI_SECRET_KEY;
  const chargeId = 'chr_test_M6TyJJl2bwwhNlMC';

  const res = await fetch(`https://api.culqi.com/v2/charges/${chargeId}`, {
    headers: { Authorization: `Bearer ${sk}` },
  });
  const data = await res.json();
  console.log('Charge en Culqi:', JSON.stringify(data, null, 2));

  const refundsRes = await fetch(`https://api.culqi.com/v2/refunds`, {
    headers: { Authorization: `Bearer ${sk}` },
  });
  const refunds = await refundsRes.json();
  const matched = refunds.data?.filter((r: any) => r.charge_id === chargeId);
  console.log('Refunds en Culqi:', JSON.stringify(matched, null, 2));
}

checkCulqi().catch(console.error);
