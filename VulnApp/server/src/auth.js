import { one } from './db.js';

export const PUBLIC_USER = `u.id, u.email, u.role, u.first_name, u.last_name, u.phone,
  d.id AS doctor_id, d.specialty, p.id AS patient_id, m.id AS record_id`;
export const USER_JOINS = `FROM users u
  LEFT JOIN doctors d ON d.user_id = u.id
  LEFT JOIN patients p ON p.user_id = u.id
  LEFT JOIN medical_records m ON m.patient_id = p.id`;

export async function loadUser(req, res, next) {
  if (req.session.userId) {
    req.user = await one(`SELECT ${PUBLIC_USER} ${USER_JOINS} WHERE u.id = $1 AND u.active`, [req.session.userId]);
  }
  next();
}

export const allow = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Connectez-vous pour continuer.' });
  if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: 'Votre rôle ne donne pas accès à cette page.' });
  next();
};

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function intParam(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 2147483647) throw new HttpError(400, 'Identifiant invalide.');
  return n;
}

export function text(value, label, max = 500) {
  const v = typeof value === 'string' ? value.trim() : '';
  if (!v) throw new HttpError(400, `Le champ « ${label} » est obligatoire.`);
  if (v.length > max) throw new HttpError(400, `Le champ « ${label} » est trop long.`);
  return v;
}

export function email(value) {
  const v = text(value, 'e-mail', 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new HttpError(400, "L'adresse e-mail n'est pas valide.");
  return v;
}
