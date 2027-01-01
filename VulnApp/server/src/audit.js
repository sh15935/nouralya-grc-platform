import { query } from './db.js';

export const logEvent = (req, user, action, detail) =>
  query('INSERT INTO audit_logs (user_id, actor, action, detail, ip) VALUES ($1,$2,$3,$4,$5)', [
    user.id, `${user.first_name} ${user.last_name}`, action, detail, req.ip,
  ]);
