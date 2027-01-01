import { Router } from 'express';
import { all, one, query, transaction } from '../db.js';
import { allow, email, HttpError, intParam, text } from '../auth.js';
import { backupInfo, createBackup } from '../backup.js';
import { hashPassword } from '../passwords.js';

export const adminRoutes = Router();
adminRoutes.use(allow('admin'));

// VULN-05 (A.8.15) : aucune des actions d'administration de ce fichier n'appelle logEvent().

const password = (v) => {
  const p = typeof v === 'string' ? v : '';
  if (p.length < 8) throw new HttpError(400, 'Le mot de passe doit contenir au moins 8 caractères.');
  return hashPassword(p);
};

adminRoutes.get('/overview', async (req, res) => {
  const counts = await one(`SELECT
    (SELECT count(*)::int FROM users WHERE active) AS active_users,
    (SELECT count(*)::int FROM patients) AS patients,
    (SELECT count(*)::int FROM doctors) AS doctors,
    (SELECT count(*)::int FROM appointments WHERE starts_at >= now() AND status IN ('confirme','en_attente')) AS upcoming`);
  res.json({ ...counts, backup: await backupInfo() });
});

adminRoutes.get('/users', async (req, res) => {
  res.json(await all('SELECT id, email, role, first_name, last_name, phone, active, created_at FROM users ORDER BY role, last_name'));
});

adminRoutes.post('/users', async (req, res) => {
  const b = req.body ?? {};
  if (!['medecin', 'secretaire', 'admin'].includes(b.role)) throw new HttpError(400, 'Rôle invalide.');
  const specialty = b.role === 'medecin' ? text(b.specialty, 'spécialité', 60) : null;
  const values = [email(b.email), password(b.password), b.role, text(b.first_name, 'prénom', 60), text(b.last_name, 'nom', 60)];
  try {
    const id = await transaction(async (db) => {
      const u = await db.query('INSERT INTO users (email, password_hash, role, first_name, last_name) VALUES ($1,$2,$3,$4,$5) RETURNING id', values);
      if (specialty) {
        await db.query(`INSERT INTO doctors (user_id, specialty, room, languages, bio) VALUES ($1,$2,'À attribuer','Français','Nouveau médecin de la clinique.')`, [u.rows[0].id, specialty]);
      }
      return u.rows[0].id;
    });
    res.status(201).json({ id });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'Cette adresse e-mail est déjà utilisée.');
    throw err;
  }
});

adminRoutes.patch('/users/:id', async (req, res) => {
  const id = intParam(req.params.id);
  const b = req.body ?? {};
  let result;
  if (typeof b.active === 'boolean') {
    if (id === req.user.id) throw new HttpError(400, 'Vous ne pouvez pas désactiver votre propre compte.');
    result = await query('UPDATE users SET active = $1 WHERE id = $2', [b.active, id]);
  } else {
    result = await query('UPDATE users SET password_hash = $1 WHERE id = $2', [password(b.password), id]);
  }
  if (!result.rowCount) throw new HttpError(404, 'Compte introuvable.');
  res.json({ ok: true });
});

adminRoutes.get('/logs', async (req, res) => {
  res.json(await all(`SELECT id, to_char(at,'YYYY-MM-DD HH24:MI:SS') AS at, actor, action, detail, ip FROM audit_logs ORDER BY id DESC LIMIT 300`));
});

adminRoutes.post('/backup', async (req, res) => res.status(201).json(await createBackup()));
