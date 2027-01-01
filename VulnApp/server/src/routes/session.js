import { Router } from 'express';
import { one } from '../db.js';
import { logEvent } from '../audit.js';
import { PUBLIC_USER, USER_JOINS, HttpError } from '../auth.js';
import { checkPassword } from '../passwords.js';

export const sessionRoutes = Router();

sessionRoutes.get('/me', (req, res) => res.json(req.user ?? null));

// VULN-03 (A.8.5) : aucune limite de tentatives, aucun verrouillage, aucun second facteur,
// y compris pour le compte administrateur.
sessionRoutes.post('/login', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const account = await one('SELECT id, password_hash FROM users WHERE email = $1 AND active', [email]);
  if (!account || !checkPassword(req.body?.password ?? '', account.password_hash)) {
    // VULN-05 (A.8.15) : l'échec de connexion n'est enregistré nulle part.
    throw new HttpError(401, 'E-mail ou mot de passe incorrect.');
  }
  await new Promise((ok, ko) => req.session.regenerate((e) => (e ? ko(e) : ok())));
  req.session.userId = account.id;
  await new Promise((ok, ko) => req.session.save((e) => (e ? ko(e) : ok())));
  const user = await one(`SELECT ${PUBLIC_USER} ${USER_JOINS} WHERE u.id = $1`, [account.id]);
  await logEvent(req, user, 'connexion', 'Connexion réussie');
  res.json(user);
});

sessionRoutes.post('/logout', async (req, res) => {
  if (req.user) await logEvent(req, req.user, 'deconnexion', 'Déconnexion');
  await new Promise((ok) => req.session.destroy(ok));
  res.clearCookie('nouralya.sid').json({ ok: true });
});
