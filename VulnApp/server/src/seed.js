import { pool, transaction } from './db.js';
import { hashPassword } from './passwords.js';
import { SCHEMA } from './schema.js';
import { dayTimes, isoDay, isoMinute } from './slots.js';

// Toutes ces personnes sont fictives. Les mots de passe sont faibles exprès.
const STAFF = [
  ['admin', 'Nadia', 'Ferhani', 'admin@nouralya.test', 'sunshine1'],
  ['secretaire', 'Imane', 'Belkadi', 'imane.belkadi@nouralya.test', 'chocolate1'],
  ['secretaire', 'Hamza', 'Ouardi', 'hamza.ouardi@nouralya.test', 'football1'],
];

const DOCTORS = [
  ['Salma', 'Benchrif', 'Médecine générale', 'Bureau 1', 'Français, arabe', 'Suivi de toute la famille, bilans annuels et vaccination.'],
  ['Karim', 'Lahlimi', 'Cardiologie', 'Bureau 4', 'Français, arabe, anglais', 'Hypertension, troubles du rythme et bilan cardiaque du sport.'],
  ['Houda', 'Zeryouh', 'Pédiatrie', 'Bureau 2', 'Français, arabe', 'Enfants de la naissance à 16 ans, suivi de croissance.'],
  ['Mehdi', 'Tazrouti', 'Dermatologie', 'Bureau 6', 'Français, anglais', 'Acné, eczéma et contrôle des grains de beauté.'],
  ['Lina', 'Mourchid', 'Gynécologie', 'Bureau 3', 'Français, arabe, espagnol', 'Suivi gynécologique, contraception et grossesse.'],
  ['Younes', 'Saidoun', 'Ophtalmologie', 'Bureau 7', 'Français, arabe', 'Examen de la vue, glaucome et cataracte.'],
  ['Rim', 'Kabbouri', 'Endocrinologie', 'Bureau 5', 'Français, anglais', 'Diabète, thyroïde et troubles hormonaux.'],
  ['Adil', 'Nejmaoui', 'Orthopédie', 'Bureau 8', 'Français, arabe', 'Douleurs du genou, du dos et blessures sportives.'],
];

const PATIENTS = [
  ['Yasmine', 'Tazi', 'F'], ['Omar', 'Berrahal', 'M'], ['Khadija', 'Slimani', 'F'], ['Rachid', 'Amzil', 'M'],
  ['Sofia', 'Guessab', 'F'], ['Anas', 'Mernoui', 'M'], ['Zineb', 'Harraki', 'F'], ['Bilal', 'Chafoui', 'M'],
  ['Meryem', 'Doukkani', 'F'], ['Ismail', 'Raboun', 'M'], ['Ghita', 'Semlali', 'F'], ['Tarik', 'Boulmane', 'M'],
  ['Hajar', 'Ziani', 'F'], ['Ayoub', 'Kettouni', 'M'], ['Nora', 'Filaki', 'F'], ['Driss', 'Mansoubi', 'M'],
  ['Samira', 'Aourik', 'F'], ['Walid', 'Jebbari', 'M'], ['Loubna', 'Tadlaoui', 'F'], ['Hicham', 'Serghini', 'M'],
  ['Asmae', 'Korchi', 'F'], ['Reda', 'Banoussi', 'M'], ['Ilham', 'Naciriat', 'F'], ['Soufiane', 'Lemrabti', 'M'],
];

const PATIENT_PASSWORDS = ['butterfly', 'princess1', 'liverpool', 'iloveyou1', 'qwerty123', 'barcelona', 'password1', 'michelle1'];
const CITIES = ['Tétouan', 'Tanger', 'Martil', 'Chefchaouen', "M'diq", 'Larache'];
const INSURANCES = ['Assurance publique', 'Mutuelle étudiante', 'Assurance privée', 'Sans assurance'];
const BLOOD = ['O+', 'A+', 'B+', 'O-', 'AB+', 'A-'];
const ALLERGIES = ['Aucune connue', 'Pénicilline', 'Arachides', 'Aucune connue', 'Pollen de graminées', 'Aspirine'];
const CONDITIONS = [
  ['Hypertension artérielle', 'Amlodipine 5 mg, 1 par jour'],
  ['Aucune', 'Aucun'],
  ['Diabète de type 2', 'Metformine 850 mg, 2 par jour'],
  ['Asthme léger', 'Salbutamol en cas de crise'],
  ['Hypothyroïdie', 'Lévothyroxine 50 µg le matin'],
  ['Dépression en rémission', 'Sertraline 50 mg, 1 par jour'],
  ['Aucune', 'Aucun'],
  ['Migraine chronique', 'Propranolol 40 mg, 1 par jour'],
];

const VISITS = {
  'Médecine générale': [
    ['Fatigue persistante', 'Carence en fer confirmée par la prise de sang.', 'Fer 80 mg, 1 par jour pendant 3 mois. Contrôle ensuite.'],
    ['Fièvre et toux', 'Infection virale des voies respiratoires.', 'Paracétamol 1 g si fièvre, repos et hydratation.'],
  ],
  Cardiologie: [
    ['Contrôle de la tension', 'Tension à 15/9, traitement à ajuster.', 'Amlodipine 10 mg, 1 par jour. Mesure à domicile.'],
    ['Palpitations', 'Électrocardiogramme normal, extrasystoles bénignes.', 'Réduire le café. Holter si les symptômes reviennent.'],
  ],
  Pédiatrie: [['Suivi de croissance', 'Courbe régulière, développement normal.', 'Vitamine D, rappel de vaccin dans 6 mois.']],
  Dermatologie: [['Plaques sur les bras', 'Eczéma atopique modéré.', 'Crème à la bétaméthasone, 1 fois par jour pendant 10 jours.']],
  Gynécologie: [['Suivi annuel', 'Examen normal, frottis réalisé.', 'Résultats sous 2 semaines.']],
  Ophtalmologie: [['Baisse de la vue de loin', 'Myopie de -1,25 aux deux yeux.', 'Lunettes de correction, contrôle dans 1 an.']],
  Endocrinologie: [['Suivi du diabète', 'HbA1c à 7,4 %, équilibre à améliorer.', 'Metformine 1000 mg, 2 par jour. Bilan dans 3 mois.']],
  Orthopédie: [['Douleur au genou droit', 'Entorse légère du ligament interne.', 'Attelle 2 semaines, puis 10 séances de kinésithérapie.']],
};
const REASONS = ['Première consultation', 'Suivi de traitement', "Lecture des résultats d'analyse", 'Douleur persistante', 'Contrôle annuel', 'Renouvellement d’ordonnance'];

const slug = (s) => s.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();

// Générateur pseudo-aléatoire à graine fixe : chaque membre du groupe obtient les mêmes données.
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function seedIfEmpty() {
  const { rows } = await pool.query("SELECT to_regclass('public.users') AS t");
  if (rows[0].t) return;

  await transaction(async (db) => {
    await db.query(SCHEMA);
    const insert = async (sql, values) => (await db.query(`${sql} RETURNING id`, values)).rows[0].id;
    const addUser = (role, first, last, email, password, phone) => insert(
      'INSERT INTO users (role, first_name, last_name, email, password_hash, phone) VALUES ($1,$2,$3,$4,$5,$6)',
      [role, first, last, email, hashPassword(password), phone]);
    const mail = (first, last) => `${slug(first)}.${slug(last)}@nouralya.test`;
    const pick = random(8);
    const any = (list) => list[Math.floor(pick() * list.length)];
    let phone = 100;
    const nextPhone = () => `05 00 00 0${String(phone++).replace(/(\d)(\d\d)/, '$1 $2')}`;

    for (const [role, first, last, email, password] of STAFF) await addUser(role, first, last, email, password, nextPhone());

    const doctors = [];
    for (const [first, last, specialty, room, languages, bio] of DOCTORS) {
      const userId = await addUser('medecin', first, last, mail(first, last), 'welcome1', nextPhone());
      const id = await insert('INSERT INTO doctors (user_id, specialty, room, languages, bio) VALUES ($1,$2,$3,$4,$5)', [userId, specialty, room, languages, bio]);
      doctors.push({ id, specialty });
    }

    const patients = [];
    for (const [i, [first, last, sex]] of PATIENTS.entries()) {
      const userId = await addUser('patient', first, last, mail(first, last), PATIENT_PASSWORDS[i % PATIENT_PASSWORDS.length], nextPhone());
      const birth = `${1955 + ((i * 7) % 50)}-${String(1 + ((i * 5) % 12)).padStart(2, '0')}-${String(1 + ((i * 11) % 28)).padStart(2, '0')}`;
      const id = await insert('INSERT INTO patients (user_id, birth_date, sex, city, insurance) VALUES ($1,$2,$3,$4,$5)', [userId, birth, sex, CITIES[i % 6], INSURANCES[i % 4]]);
      const [conditions, treatment] = CONDITIONS[i % CONDITIONS.length];
      const recordId = await insert('INSERT INTO medical_records (patient_id, blood_type, allergies, conditions, treatment) VALUES ($1,$2,$3,$4,$5)',
        [id, BLOOD[(i * 5) % 6], ALLERGIES[(i * 5 + 2) % 6], conditions, treatment]);
      // Chaque patient a un médecin habituel, plus la médecine générale. La gynécologie ne suit que des patientes.
      let usual = doctors[1 + (i % 7)];
      if (usual.specialty === 'Gynécologie' && sex === 'M') usual = doctors[1];
      if (usual.specialty === 'Pédiatrie') usual = doctors[6];
      patients.push({ id, recordId, usual });
    }

    const today = new Date();
    for (let offset = -30; offset <= 21; offset++) {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset, 12);
      const day = isoDay(date);
      const times = dayTimes(day);
      for (const time of times) {
        const used = new Set();
        for (const doctor of doctors) {
          if (pick() > (offset < 0 ? 0.12 : offset < 7 ? 0.42 : 0.15)) continue;
          const group = patients.filter((p) => (p.usual === doctor || doctor === doctors[0]) && !used.has(p.id));
          if (!group.length) continue;
          const patient = any(group);
          used.add(patient.id);
          const past = `${day} ${time}` < isoMinute(today);
          const roll = pick();
          const status = roll < 0.07 ? 'annule' : past ? 'termine' : roll < 0.3 ? 'en_attente' : 'confirme';
          await db.query('INSERT INTO appointments (patient_id, doctor_id, starts_at, reason, status) VALUES ($1,$2,$3,$4,$5)',
            [patient.id, doctor.id, `${day} ${time}`, any(REASONS), status]);
        }
      }
    }

    for (const p of patients) {
      const visits = [[p.usual, 40 + Math.floor(pick() * 60)], [doctors[0], 120 + Math.floor(pick() * 90)], [p.usual, 260 + Math.floor(pick() * 100)]];
      for (const [doctor, ago] of visits.reverse()) {
        const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ago, 12);
        if (date.getDay() === 0) date.setDate(date.getDate() - 1);
        const [reason, diagnosis, prescription] = any(VISITS[doctor.specialty]);
        await db.query('INSERT INTO consultations (record_id, doctor_id, held_on, reason, diagnosis, prescription) VALUES ($1,$2,$3,$4,$5,$6)',
          [p.recordId, doctor.id, isoDay(date), reason, diagnosis, prescription]);
      }
    }
  });
  console.log('Base de données créée avec les données fictives.');
}
