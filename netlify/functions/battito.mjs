// Una lettura leggera ogni 4 ore: il piano gratuito di Supabase mette in pausa i progetti fermi da una settimana.
export default async () => {
  const r = await fetch('https://zpaemtdifpvqjifncfcd.supabase.co/functions/v1/gestionale', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"azione":"battito"}' });
  if (!r.ok) console.error('Supabase non risponde', r.status);
};
export const config = { schedule: '0 */4 * * *' };
