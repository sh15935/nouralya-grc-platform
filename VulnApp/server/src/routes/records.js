import { Router } from 'express';
import { all, one, transaction } from '../db.js';
import { logEvent } from '../audit.js';
import { allow, HttpError, intParam, text } from '../auth.js';
import { isoDay } from '../slots.js';

export const recordRoutes = Router();

const doctorFollows = (doctorId, recordId) => one(
  `SELECT 1 AS ok FROM medical_records m JOIN appointments a ON a.patient_id = m.patient_id
   WHERE m.id = $1 AND a.doctor_id = $2 AND a.status <> 'annule' LIMIT 1`, [recordId, doctorId]);

recordRoutes.get('/:id', allow('patient', 'medecin'), async (req, res) => {
  const id = intParam(req.params.id);
  if (req.user.role === 'medecin' && !(await doctorFollows(req.user.doctor_id, id))) {
    throw new HttpError(403, 'Ce patient ne fait pas partie de vos rendez-vous.');
  }
  // VULN-01 (A.8.3) : pour un patient, rien ne vérifie que le dossier demandé est le sien.
  const record = await one(
    `SELECT m.*, p.birth_date, p.sex, p.city, p.insurance, u.first_name, u.last_name, u.email, u.phone
     FROM medical_records m JOIN patients p ON p.id = m.patient_id JOIN users u ON u.id = p.user_id
     WHERE m.id = $1`, [id]);
  if (!record) throw new HttpError(404, "Ce dossier n'existe pas.");
  record.consultations = await all(
    `SELECT c.id, c.held_on, c.reason, c.diagnosis, c.prescription, d.specialty, u.first_name, u.last_name
     FROM consultations c JOIN doctors d ON d.id = c.doctor_id JOIN users u ON u.id = d.user_id
     WHERE c.record_id = $1 ORDER BY c.held_on DESC, c.id DESC`, [id]);
  await logEvent(req, req.user, 'dossier_consulte', `Dossier n° ${id}`);
  res.json(record);
});

recordRoutes.post('/:id/consultations', allow('medecin'), async (req, res) => {
  const id = intParam(req.params.id);
  if (!(await doctorFollows(req.user.doctor_id, id))) throw new HttpError(403, 'Ce patient ne fait pas partie de vos rendez-vous.');
  const values = [text(req.body?.reason, 'motif'), text(req.body?.diagnosis, 'diagnostic', 2000), text(req.body?.prescription, 'ordonnance', 2000)];
  const today = isoDay(new Date());
  await transaction(async (db) => {
    await db.query('INSERT INTO consultations (record_id, doctor_id, held_on, reason, diagnosis, prescription) VALUES ($1,$2,$3,$4,$5,$6)',
      [id, req.user.doctor_id, today, ...values]);
    await db.query(
      `UPDATE appointments SET status = 'termine' WHERE doctor_id = $1 AND starts_at::date = $2::date AND status IN ('confirme','en_attente')
       AND patient_id = (SELECT patient_id FROM medical_records WHERE id = $3)`, [req.user.doctor_id, today, id]);
  });
  await logEvent(req, req.user, 'consultation_ajoutee', `Dossier n° ${id}`);
  res.status(201).json({ ok: true });
});
