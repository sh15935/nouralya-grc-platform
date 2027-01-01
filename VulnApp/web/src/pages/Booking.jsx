import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { api, useApi } from '../lib/api.js';
import { addDays, cap, dayNumber, longDay, today, weekday } from '../lib/dates.js';
import { useSession } from '../lib/session.jsx';
import { Avatar, Button, Card, cx, Field, Loading, PageHead, Problem, useToast } from '../ui.jsx';

const DAYS = 14;
const firstOpenDay = () => (weekday(today()).startsWith('dim') ? addDays(today(), 1) : today());

export default function Booking() {
  const { user } = useSession();
  const secretary = user.role === 'secretaire';
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [day, setDay] = useState(firstOpenDay);
  const [time, setTime] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const doctors = useApi('/public/doctors');
  const patients = useApi(secretary ? '/patients' : null);
  const doctor = doctors.data?.find((d) => String(d.id) === params.get('medecin'));
  const slots = useApi(doctor ? `/public/doctors/${doctor.id}/slots?day=${day}` : null);

  const pickDoctor = (id) => { params.set('medecin', id); setParams(params, { replace: true }); setTime(null); };
  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(null);
    try {
      await api('/appointments', { method: 'POST', body: { doctor_id: doctor.id, day, time, reason: f.get('reason'), patient_id: secretary ? Number(f.get('patient')) : undefined } });
      toast(secretary ? 'Rendez-vous confirmé' : 'Demande envoyée au secrétariat');
      navigate(secretary ? `/espace?jour=${day}` : '/espace/rendez-vous');
    } catch (err) { setError(err.message); setTime(null); slots.reload(); } finally { setBusy(false); }
  };

  if (doctors.loading) return <Loading />;
  if (doctors.error) return <Problem>{doctors.error}</Problem>;
  return (
    <>
      <PageHead title="Réserver">Choisissez le médecin, puis le créneau.</PageHead>
      <div className="grid items-start gap-6 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <Card className="max-h-[22rem] overflow-y-auto p-2 lg:max-h-[42rem]"><div role="radiogroup" aria-label="Médecin">
          {doctors.data.map((d) => (
            <button key={d.id} type="button" role="radio" aria-checked={doctor === d} onClick={() => pickDoctor(d.id)} className={cx('flex w-full items-center gap-3 rounded-xl p-3 text-left transition', doctor === d ? 'bg-brand-wash' : 'hover:bg-sunk')}>
              <Avatar first={d.first_name} last={d.last_name} /><span><span className="block font-semibold">Dr {d.first_name} {d.last_name}</span><span className="block text-sm text-soft">{d.specialty}</span></span>
            </button>
          ))}</div>
        </Card>
        <Card className="min-w-0 p-5 sm:p-7">
          {!doctor ? <p className="py-20 text-center text-soft">Sélectionnez un médecin pour voir ses créneaux.</p> : (
            <form onSubmit={submit} className="rise grid min-w-0 gap-7" key={doctor.id}>
              <div className="min-w-0">
                <h2 className="mb-3 text-xl font-bold">{cap(longDay(day))}</h2>
                <div className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1" role="radiogroup" aria-label="Jour">
                  {Array.from({ length: DAYS }, (_, i) => addDays(today(), i)).map((d) => {
                    const closed = weekday(d).startsWith('dim');
                    return <button key={d} type="button" role="radio" aria-checked={d === day} aria-label={longDay(d)} disabled={closed} onClick={() => { setDay(d); setTime(null); }} className={cx('grid h-18 min-w-14 flex-1 place-content-center rounded-xl text-center transition disabled:opacity-40', d === day ? 'bg-brand text-brand-ink' : 'bg-sunk enabled:hover:bg-brand-wash')}><span className="text-xs">{weekday(d)}</span><span className="font-display text-xl font-bold">{dayNumber(d)}</span></button>;
                  })}
                </div>
              </div>
              <div className="min-h-28">
                <h3 className="mb-3 font-bold">Créneaux libres</h3>
                {slots.loading && <p className="text-soft">Chargement…</p>}{slots.error && <Problem>{slots.error}</Problem>}
                {slots.data?.length === 0 && <p className="text-soft">Aucun créneau libre ce jour. Choisissez une autre date.</p>}
                <div className="grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-2" role="radiogroup" aria-label="Heure">
                  {slots.data?.map((t) => <button key={t} type="button" role="radio" aria-checked={t === time} onClick={() => setTime(t)} className={cx('h-11 rounded-xl font-semibold tabular-nums transition', t === time ? 'bg-saffron text-[#0f1b3d]' : 'ring-1 ring-line ring-inset hover:ring-brand')}>{t}</button>)}
                </div>
              </div>
              {secretary && <Field label="Patient" as="select" name="patient" required defaultValue={params.get('patient') ?? ''} key={patients.data ? 'ready' : 'wait'}><option value="" disabled>Choisir un patient</option>{patients.data?.map((p) => <option key={p.id} value={p.id}>{p.last_name} {p.first_name}</option>)}</Field>}
              <Field label="Motif de la visite" name="reason" required maxLength={200} placeholder="Exemple : contrôle annuel" />
              {error && <Problem>{error}</Problem>}
              <Button type="submit" busy={busy} disabled={!time}>{time ? `Réserver à ${time}` : 'Choisissez une heure'}</Button>
            </form>
          )}
        </Card>
      </div>
    </>
  );
}
