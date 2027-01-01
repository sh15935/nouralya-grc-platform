import { useState } from 'react';
import { Link } from 'react-router';
import { Search, UserPlus } from 'lucide-react';
import { api, useApi } from '../lib/api.js';
import { age, shortDate, today } from '../lib/dates.js';
import { useSession } from '../lib/session.jsx';
import { Avatar, Button, buttonClass, Card, Empty, Field, Loading, Modal, PageHead, Problem } from '../ui.jsx';

export default function Patients() {
  const { user } = useSession();
  const doctor = user.role === 'medecin';
  const { data, error, loading, reload } = useApi('/patients');
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState(null);
  const [problem, setProblem] = useState(null);
  const shown = data?.filter((p) => `${p.first_name} ${p.last_name} ${p.city}`.toLowerCase().includes(term.trim().toLowerCase()));
  const add = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try { const r = await api('/patients', { method: 'POST', body }); setCreated({ email: body.email, password: r.password }); setProblem(null); reload(); } catch (err) { setProblem(err.message); }
  };
  return (
    <>
      <PageHead title={doctor ? 'Mes patients' : 'Patients'} action={!doctor && <Button onClick={() => { setCreated(null); setProblem(null); setOpen(true); }}><UserPlus className="size-5" />Ajouter un patient</Button>}>{data && `${data.length} patients`}</PageHead>
      <label className="mb-5 flex h-12 max-w-md items-center gap-3 rounded-xl border border-line bg-card px-4 focus-within:border-brand"><Search className="size-5 text-soft" /><span className="sr-only">Rechercher un patient</span><input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Nom ou ville" className="w-full bg-transparent outline-none placeholder:text-soft" /></label>
      {loading && <Loading />}{error && <Problem>{error}</Problem>}
      {shown && <Card>{shown.length === 0 ? <Empty title="Aucun patient trouvé" /> : <ul className="divide-y divide-line">{shown.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 p-4 sm:px-6"><Avatar first={p.first_name} last={p.last_name} />
          <div className="flex-1 basis-44"><p className="font-semibold">{p.first_name} {p.last_name}</p><p className="text-sm text-soft">{age(p.birth_date)} ans, {p.city}</p></div>
          <p className="w-36 text-sm tabular-nums">{p.phone}</p><p className="w-44 text-sm text-soft">{p.last_visit ? `Vu le ${shortDate(p.last_visit)}` : 'Pas encore vu'}</p>
          <Link to={doctor ? `/espace/dossiers/${p.record_id}` : `/espace/reserver?patient=${p.id}`} className={buttonClass('plain', true)}>{doctor ? 'Dossier' : 'Réserver'}</Link></li>))}</ul>}</Card>}
      {open && <Modal title={created ? 'Compte créé' : 'Ajouter un patient'} onClose={() => setOpen(false)}>{created ? (
        <div className="grid gap-4"><p>Donnez ces identifiants au patient. Le mot de passe ne sera plus affiché.</p><div className="rounded-xl bg-sunk p-4 font-mono text-sm break-all"><p>{created.email}</p><p className="mt-1 font-bold">{created.password}</p></div></div>
      ) : (
        <form onSubmit={add} className="grid gap-4 sm:grid-cols-2"><Field label="Prénom" name="first_name" required maxLength={60} /><Field label="Nom" name="last_name" required maxLength={60} />
          <Field label="Date de naissance" name="birth_date" type="date" max={today()} required /><Field label="Sexe" as="select" name="sex"><option value="F">Femme</option><option value="M">Homme</option></Field>
          <Field label="Adresse e-mail" name="email" type="email" required className="sm:col-span-2" /><Field label="Téléphone" name="phone" type="tel" required maxLength={30} /><Field label="Ville" name="city" required maxLength={60} />
          <Field label="Couverture" as="select" name="insurance" className="sm:col-span-2">{['Assurance publique', 'Mutuelle étudiante', 'Assurance privée', 'Sans assurance'].map((o) => <option key={o}>{o}</option>)}</Field>
          {problem && <div className="sm:col-span-2"><Problem>{problem}</Problem></div>}<Button type="submit" className="sm:col-span-2">Créer le compte</Button></form>)}</Modal>}
    </>
  );
}
