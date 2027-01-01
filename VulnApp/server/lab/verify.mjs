// Vérifie l'état des 6 failles du lab, à lancer avant et après les corrections :
//   docker compose exec app npm run verify
// Ce script ne vise que l'application locale.
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 3000);
const MD5 = /\b[a-f0-9]{32}\b/;

async function call(path, { method = 'GET', body, cookie } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }) },
    body: body && JSON.stringify(body),
  });
  const raw = await res.text();
  let json = null;
  try { json = JSON.parse(raw); } catch { /* réponse non JSON */ }
  return { status: res.status, raw, json, cookie: res.headers.get('set-cookie')?.split(';')[0] };
}
const login = (email, password) => call('/api/auth/login', { method: 'POST', body: { email, password } });

const ADMIN = ['admin@nouralya.test', process.env.ADMIN_PASSWORD || 'sunshine1'];
const results = [];
const report = (id, name, vulnerable, proof) => results.push({ id, name, vulnerable, proof });

const patient = await login('yasmine.tazi@nouralya.test', 'butterfly');
if (patient.status !== 200) throw new Error('Connexion patient impossible : relancez avec une base neuve.');

const own = patient.json.record_id;
const other = await call(`/api/dossiers/${own + 1}`, { cookie: patient.cookie });
report(1, 'IDOR sur le dossier médical', other.status === 200 && other.json.id !== own,
  `patient n° ${own} demande le dossier ${own + 1} : HTTP ${other.status}`);

const payload = "zzz' UNION SELECT id, email, password_hash, role, null, null, null FROM users-- -";
const sqli = await call('/api/public/doctors?q=' + encodeURIComponent(payload));
const leaked = Array.isArray(sqli.json) ? sqli.json.filter((r) => String(r.first_name).includes('@')) : [];
report(2, 'Injection SQL dans la recherche de médecin', leaked.length > 0, `${leaked.length} comptes extraits sans connexion`);

const codes = [];
for (let i = 0; i < 30; i++) codes.push((await login(ADMIN[0], `mauvais-essai-${i}`)).status);
const admin = await login(...ADMIN);
report(3, 'Aucune limite sur la connexion admin', codes.every((c) => c === 401) && admin.status === 200 && Boolean(admin.json?.role),
  `30 échecs puis HTTP ${admin.status} avec le bon mot de passe`);

const dump = await call('/backup/backup.sql');
const exposed = dump.status === 200 && dump.raw.includes('INSERT INTO users');
report(6, 'Sauvegarde téléchargeable', exposed, `GET /backup/backup.sql : HTTP ${dump.status}`);

// L'empreinte est lue directement en base : ce test reste valable quand les failles 2 et 6 sont corrigées.
const { pool } = await import('../src/db.js');
const { rows } = await pool.query("SELECT password_hash FROM users WHERE email = 'admin@nouralya.test'");
report(4, 'Mots de passe en MD5 sans sel', MD5.test(rows[0].password_hash) && rows[0].password_hash.length === 32,
  `empreinte admin : ${rows[0].password_hash.slice(0, 12)}…`);

if (admin.status === 200 && admin.cookie) {
  const last = async () => (await call('/api/admin/logs', { cookie: admin.cookie })).json;
  const failures = (await last()).filter((l) => /échec|echec|échou|refus/i.test(`${l.action} ${l.detail}`)).length;
  const before = (await last())[0]?.id;
  await call('/api/admin/backup', { method: 'POST', cookie: admin.cookie });
  const after = (await last())[0]?.id;
  report(5, 'Échecs et actions admin non journalisés', failures === 0 || before === after,
    `${failures} échec(s) dans le journal, action admin ${before === after ? 'absente' : 'présente'}`);
} else {
  report(5, 'Échecs et actions admin non journalisés', null, 'non testé : connexion admin bloquée, réessayez plus tard');
}

for (const r of results.sort((a, b) => a.id - b.id)) {
  const state = r.vulnerable === null ? 'NON TESTÉE ' : r.vulnerable ? 'VULNÉRABLE ' : 'CORRIGÉE   ';
  console.log(`${r.id}. ${state} ${r.name}\n      ${r.proof}`);
}
await pool.end();
