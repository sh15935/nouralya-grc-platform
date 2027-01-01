import { all, one } from './db.js';
import { HttpError } from './auth.js';

const pad = (n) => String(n).padStart(2, '0');
export const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const isoMinute = (d) => `${isoDay(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

// Lundi à vendredi 9h-12h30 et 14h-17h30, samedi matin, dimanche fermé.
export function dayTimes(day) {
  const weekday = new Date(`${day}T12:00:00`).getDay();
  if (weekday === 0) return [];
  const times = [];
  for (let m = 9 * 60; m < 17.5 * 60; m += 30) {
    if (m >= 12.5 * 60 && (m < 14 * 60 || weekday === 6)) continue;
    times.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
  }
  return times;
}

export function parseDay(value) {
  const v = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)) || new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) !== v) {
    throw new HttpError(400, 'Date invalide.');
  }
  return v;
}

export async function freeSlots(doctorId, day) {
  const taken = await all(
    `SELECT to_char(starts_at,'HH24:MI') AS t FROM appointments
     WHERE doctor_id = $1 AND starts_at::date = $2::date AND status <> 'annule'`, [doctorId, day]);
  const busy = new Set(taken.map((r) => r.t));
  const now = isoMinute(new Date());
  return dayTimes(day).filter((t) => !busy.has(t) && `${day} ${t}` > now);
}

export async function book({ patientId, doctorId, day, time, reason, status }) {
  if (!(await one('SELECT 1 AS ok FROM doctors d JOIN users u ON u.id = d.user_id WHERE d.id = $1 AND u.active', [doctorId]))) {
    throw new HttpError(404, 'Médecin introuvable.');
  }
  const conflict = new HttpError(409, "Ce créneau n'est plus disponible. Choisissez-en un autre.");
  if (!(await freeSlots(doctorId, day)).includes(time)) throw conflict;
  try {
    return await one(
      `INSERT INTO appointments (patient_id, doctor_id, starts_at, reason, status)
       VALUES ($1,$2,$3::timestamp,$4,$5) RETURNING id`, [patientId, doctorId, `${day} ${time}`, reason, status]);
  } catch (err) {
    if (err.code === '23505') throw conflict;
    throw err;
  }
}
