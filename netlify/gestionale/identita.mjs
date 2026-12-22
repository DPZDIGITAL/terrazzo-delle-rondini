// Chiede a Netlify Identity chi sta facendo la richiesta: il gettone nel cookie vale solo se Identity lo riconosce.
// L'indirizzo è sempre quello del sito pubblicato, perché le anteprime sono chiuse dietro l'accesso al team.
const VALE = 3e5; let invito = { quando: 0, ok: false };

export const daNetlify = (req, contesto) => {
  const base = contesto.site?.url && new URL('/.netlify/identity/', contesto.site.url), vai = (dove, headers) => fetch(new URL(dove, base), { headers, signal: AbortSignal.timeout(6000) });
  return {
    async utente() {
      const gettone = req.headers.get('cookie')?.match(/(?:^|;\s*)nf_jwt=([A-Za-z0-9._-]+)/)?.[1]; if (!base || !gettone) return null;
      const r = await vai('user', { authorization: `Bearer ${gettone}` }); if ([400, 401, 403, 404, 422].includes(r.status)) return null;
      if (!r.ok) throw new Error(`Identity non risponde: ${r.status}`);
      const u = await r.json(); return u.confirmed_at ? { email: u.email } : null;
    },
    async soloInvito() {
      if (!base) return false; if (invito.ok && Date.now() - invito.quando < VALE) return true;
      const r = await vai('settings'); invito = { quando: Date.now(), ok: r.ok && (await r.json()).disable_signup === true }; return invito.ok;
    }
  };
};
