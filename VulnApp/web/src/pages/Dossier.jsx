import { useState } from 'react';
import { useParams } from 'react-router';
import { Droplet, HeartPulse, Pill, Plus, ShieldAlert } from 'lucide-react';
import { api, useApi } from '../lib/api.js';
import { age, fullDate } from '../lib/dates.js';
import { useSession } from '../lib/session.jsx';
import { Avatar, Button, Card, Empty, Field, Loading, Modal, Problem, useToast } from '../ui.jsx';

export default function Dossier() {
  const { id } = useParams();
  const { user } = useSession();
  const toast = useToast();
  const { data: r, error, loading, reload } = useApi(`/dossiers/${encodeURIComponent(id)}`);
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState(null);
  if (loading) return <Loading />;
  if (error) return <Problem>{error}</Problem>;
  const add = async (e) => {
    e.preventDefault();
    try {
      await api(`/dossiers/${r.id}/consultations`, { method: 'POST', body: Object.fromEntries(new FormData(e.currentTarget)) });
      setOpen(false); toast('Consultation enregistrée'); reload();
    } catch (err) { setProblem(err.message); }
  };
  return (
    <>
      <header className="mb-7 flex flex-wrap items-center gap-5">
        <Avatar first={r.first_name} last={r.last_name} className="size-20 text-2xl" />
        <div className="flex-1 basis-60"><h1 className="text-3xl font-bold sm:text-4xl">{r.first_name} {r.last_name}</h1><p className="mt-1 text-soft">Dossier n° {r.id}. {age(r.birth_date)} ans, {r.sex === 'F' ? 'née' : 'né'} le {fullDate(r.birth_date)}</p></div>
        {user.role === 'medecin' && <Button onClick={() => { setProblem(null); setOpen(true); }}><Plus className="size-5" />Consultation</Button>}
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[19rem_1fr]">
        <div className="grid gap-6">
          <Card className="divide-y divide-line px-5">
            {[[Droplet, 'Groupe sanguin', r.blood_type], [ShieldAlert, 'Allergies', r.allergies], [HeartPulse, 'Antécédents', r.conditions], [Pill, 'Traitement en cours', r.treatment]].map(([Icon, label, value]) => (
              <div key={label} className="flex gap-3.5 py-4"><Icon className="mt-0.5 size-5 shrink-0 text-brand" /><div><p className="text-sm text-soft">{label}</p><p className="font-semibold">{value}</p></div></div>
            ))}
          </Card>
          <Card className="grid gap-3 p-5 text-sm">{[['Téléphone', r.phone], ['E-mail', r.email], ['Ville', r.city], ['Couverture', r.insurance]].map(([k, v]) => <div key={k}><p className="text-soft">{k}</p><p className="font-medium break-words">{v}</p></div>)}</Card>
        </div>
        <Card className="p-5 sm:p-7">
          <h2 className="mb-6 text-xl font-bold">Consultations</h2>
          {r.consultations.length === 0 && <Empty title="Aucune consultation enregistrée" />}
          <ol className="relative grid gap-8 before:absolute before:inset-y-2 before:left-[7px] before:w-0.5 before:bg-line">
            {r.consultations.map((c) => (
              <li key={c.id} className="relative pl-9"><span className="absolute top-1.5 left-0 size-4 rotate-45 bg-saffron ring-4 ring-card" />
                <p className="text-sm text-soft">{fullDate(c.held_on)}, Dr {c.first_name} {c.last_name}, {c.specialty}</p><h3 className="mt-1 text-lg font-bold">{c.reason}</h3><p className="mt-1.5">{c.diagnosis}</p>
                <p className="mt-3 flex gap-2.5 rounded-xl bg-sunk p-3.5 text-sm"><Pill className="size-4.5 shrink-0 text-brand" />{c.prescription}</p></li>
            ))}
          </ol>
        </Card>
      </div>
      {open && <Modal title="Nouvelle consultation" onClose={() => setOpen(false)}><form onSubmit={add} className="grid gap-5">
        <Field label="Motif" name="reason" required maxLength={500} /><Field label="Diagnostic" as="textarea" name="diagnosis" required maxLength={2000} /><Field label="Ordonnance" as="textarea" name="prescription" required maxLength={2000} />
        {problem && <Problem>{problem}</Problem>}<Button type="submit">Enregistrer la consultation</Button></form></Modal>}
    </>
  );
}
