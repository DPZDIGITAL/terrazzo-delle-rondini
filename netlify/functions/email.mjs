// Invio delle email dal gestionale (vedi lib/posta.mjs)
import { posta } from '../../lib/posta.mjs';
export default req => posta().servi(req);
export const config = { path: '/api/email' };
