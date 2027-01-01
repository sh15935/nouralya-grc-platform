import { Router } from 'express';
import { all, one, query } from '../db.js';
import { logEvent } from '../audit.js';
import { allow, HttpError, intParam, text } from '../auth.js';
import { book, isoDay, parseDay } from '../slots.js';

export const appointmentRoutes = Router();

const SELECT = `SELECT a.id, to_char(a.starts_at,'YYYY-MM-DD') AS day, to_char(a.starts_at,'HH24:MI') AS time,
  a.reason, a.status, a.doctor_id, a.patient_id, d.specialty, d.room,
  du.first_name AS doctor_first, du.last_name AS doctor_last,
  pu.first_name AS patient_first, pu.last_name AS patient_last, pu.phone AS patient_phone, m.id AS record_id
  FROM appointments a
  JOIN doctors d ON d.id = a.doctor_id JOIN users du ON du.id = d.user_id
  JOIN patients p ON p.id = a.patient_id JOIN users pu ON pu.id = p.user_id
  JOIN medical_records m ON m.patient_id = p.id`;

const staff = allow('medecin', 'secretaire');

// Patient : tous ses rendez-vous. Médecin et secrétaire : une période.
appointmentRoutes.get('/', allow('patient', 'medecin', 'secretaire'), async (req, res) => {
  if (req.user.role === 'patient') {
    return res.json(await all(`${SELECT} WHERE a.patient_id = $1 ORDER BY a.starts_at DESC`, [req.user.patient_id]));
  }
  const doctorId = req.user.role === 'medecin' ? req.user.doctor_id : null;
  res.json(await all(
    `${SELECT} WHERE a.starts_at::date BETWEEN $1::date AND $2::date AND ($3::int IS NULL OR a.doctor_id = $3::int) ORDER BY a.starts_at`,
    [parseDay(req.query.from), parseDay(req.query.to), doctorId]));
});

// Premier jour, à partir d'aujourd'hui, avec un rendez-vous.
appointmentRoutes.get('/next-day', staff, async (req, res) => {
  const row = await one(
    `SELECT min(starts_at)::date AS day FROM appointments WHERE starts_at::date >= $1::date AND status <> 'annule' AND ($2::int IS NULL OR doctor_id = $2::int)`,
    [isoDay(new Date()), req.user.role === 'medecin' ? req.user.doctor_id : null]);
  res.json({ day: row.day ?? isoDay(new Date()) });
});

appointmentRoutes.post('/', allow('patient', 'secretaire'), async (req, res) => {
  const own = req.user.role === 'patient';
  const patientId = own ? req.user.patient_id : intParam(req.body?.patient_id);
  if (!own && !(await one('SELECT 1 AS ok FROM patients WHERE id = $1', [patientId]))) throw new HttpError(404, 'Patient introuvable.');
  const created = await book({
    patientId,
    doctorId: intParam(req.body?.doctor_id),
    day: parseDay(req.body?.day),
    time: String(req.body?.time ?? ''),
    reason: text(req.body?.reason, 'motif', 200),
    status: own ? 'en_attente' : 'confirme',
  });
  await logEvent(req, req.user, 'rdv_cree', `Rendez-vous n° ${created.id}`);
  res.status(201).json(created);
});

appointmentRoutes.patch('/:id', allow('patient', 'secretaire'), async (req, res) => {
  const id = intParam(req.params.id);
  const status = req.body?.status;
  const allowed = req.user.role === 'patient' ? ['annule'] : ['annule', 'confirme'];
  if (!allowed.includes(status)) throw new HttpError(400, 'Statut invalide.');
  const result = await query(
    `UPDATE appointments SET status = $1 WHERE id = $2 AND status IN ('en_attente','confirme') AND ($3::int IS NULL OR patient_id = $3::int)`,
    [status, id, req.user.role === 'patient' ? req.user.patient_id : null]);
  if (!result.rowCount) throw new HttpError(404, 'Ce rendez-vous ne peut pas être modifié.');
  await logEvent(req, req.user, status === 'annule' ? 'rdv_annule' : 'rdv_confirme', `Rendez-vous n° ${id}`);
  res.json({ ok: true });
});
