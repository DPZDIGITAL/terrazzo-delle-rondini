// Funzioni di Netlify Identity usate dalle pagine di accesso; scripts/costruisci.mjs le unisce in gestionale/accesso.js
export { acceptInvite, getUser, handleAuthCallback, login, logout, refreshSession, requestPasswordRecovery, updateUser } from '@netlify/identity';
