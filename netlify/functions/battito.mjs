// Una lettura leggera ogni 4 ore: il piano gratuito di Supabase mette in pausa i progetti fermi da una settimana.
// Nello stesso giro partono i saluti automatici a chi ha lasciato la casa, se sono accesi nel gestionale.
import { posta } from '../../lib/posta.mjs';
export default async () => {
  const r = await fetch('https://zpaemtdifpvqjifncfcd.supabase.co/functions/v1/gestionale', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"azione":"battito"}' });
  if (!r.ok) console.error('Supabase non risponde', r.status);
  await posta().automatici();
};
export const config = { schedule: '0 */4 * * *' };
