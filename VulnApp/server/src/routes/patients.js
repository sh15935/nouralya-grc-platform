import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { all, transaction } from '../db.js';
import { logEvent } from '../audit.js';
import { allow, email, HttpError, text } from '../auth.js';
import { hashPassword } from '../passwords.js';
import { parseDay } from '../slots.js';

export const patientRoutes = Router();

patientRoutes.get('/', allow('medecin', 'secretaire'), async (req, res) => {
  const doctor = req.user.role === 'medecin';
  const rows = await all(
    `SELECT p.id, u.first_name, u.last_name, u.email, u.phone, p.birth_date, p.city, p.insurance, m.id AS record_id,
       (SELECT to_char(max(a.starts_at),'YYYY-MM-DD') FROM appointments a WHERE a.patient_id = p.id AND a.status = 'termine') AS last_visit
     FROM patients p JOIN users u ON u.id = p.user_id JOIN medical_records m ON m.patient_id = p.id
     WHERE $1::int IS NULL OR EXISTS (SELECT 1 FROM appointments a WHERE a.patient_id = p.id AND a.doctor_id = $1::int AND a.status <> 'annule')
     ORDER BY u.last_name, u.first_name`, [doctor ? req.user.doctor_id : null]);
  res.json(doctor ? rows : rows.map(({ record_id, ...rest }) => rest));
});

patientRoutes.post('/', allow('secretaire'), async (req, res) => {
  const b = req.body ?? {};
  const birth = parseDay(b.birth_date);
  if (!['F', 'M'].includes(b.sex)) throw new HttpError(400, 'Choisissez le sexe du patient.');
  const password = randomBytes(9).toString('base64url');
  const user = [email(b.email), hashPassword(password), text(b.first_name, 'prénom', 60), text(b.last_name, 'nom', 60), text(b.phone, 'téléphone', 30)];
  const patient = [birth, b.sex, text(b.city, 'ville', 60), text(b.insurance, 'assurance', 60)];
  let id;
  try {
    id = await transaction(async (db) => {
      const u = await db.query(`INSERT INTO users (email, password_hash, role, first_name, last_name, phone) VALUES ($1,$2,'patient',$3,$4,$5) RETURNING id`, user);
      const p = await db.query('INSERT INTO patients (user_id, birth_date, sex, city, insurance) VALUES ($1,$2,$3,$4,$5) RETURNING id', [u.rows[0].id, ...patient]);
      await db.query(`INSERT INTO medical_records (patient_id, blood_type, allergies, conditions, treatment) VALUES ($1,'Non renseigné','Non renseigné','Non renseigné','Aucun')`, [p.rows[0].id]);
      return p.rows[0].id;
    });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'Cette adresse e-mail est déjà utilisée.');
    throw err;
  }
  await logEvent(req, req.user, 'patient_cree', `Patient n° ${id}`);
  res.status(201).json({ id, password });
});
