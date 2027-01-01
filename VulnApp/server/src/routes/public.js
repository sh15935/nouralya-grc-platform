import { Router } from 'express';
import { all } from '../db.js';
import { intParam } from '../auth.js';
import { freeSlots, parseDay } from '../slots.js';

export const publicRoutes = Router();

publicRoutes.get('/doctors', async (req, res) => {
  const q = String(req.query.q ?? '');
  // VULN-02 (A.8.28) : la recherche est concaténée dans la requête SQL au lieu d'être un paramètre.
  const sql = `SELECT d.id, u.first_name, u.last_name, d.specialty, d.room, d.languages, d.bio FROM doctors d JOIN users u ON u.id = d.user_id WHERE u.active AND (u.first_name || ' ' || u.last_name || ' ' || d.specialty) ILIKE '%${q}%' ORDER BY 3`;
  res.json(await all(sql));
});

publicRoutes.get('/doctors/:id/slots', async (req, res) => {
  res.json(await freeSlots(intParam(req.params.id), parseDay(req.query.day)));
});
