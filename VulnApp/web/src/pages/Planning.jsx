import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { api, useApi } from '../lib/api.js';
import { addDays, cap, dayNumber, longDay, today, weekday, weekStart } from '../lib/dates.js';
import { useSession } from '../lib/session.jsx';
import { Avatar, Button, buttonClass, Card, cx, Empty, Loading, Modal, PageHead, Problem, Status, useToast } from '../ui.jsx';

const START = 9, END = 17.5;
const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17];
const left = (time) => { const [h, m] = time.split(':').map(Number); return ((h + m / 60 - START) / (END - START)) * 100; };
const BLOCK = { en_attente: 'bg-saffron text-[#0f1b3d]', confirme: 'bg-cobalt text-white', termine: 'bg-ok-wash text-ok' };

// Médecin : sa semaine, une ligne par jour. Secrétaire : la journée, une ligne par médecin.
export default function Planning() {
  const { user } = useSession();
  const doctor = user.role === 'medecin';
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [picked, setPicked] = useState(null);
  const suggested = useApi(params.get('jour') ? null : '/appointments/next-day');
  const raw = params.get('jour') ?? suggested.data?.day;
  const day = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw)) ? raw : raw ? today() : null;
  const from = day && (doctor ? weekStart(day) : day);
  const to = day && (doctor ? addDays(from, 5) : day);
  const list = useApi(day ? `/appointments?from=${from}&to=${to}` : null);
  const doctors = useApi(doctor ? null : '/public/doctors');
  const go = (d) => setParams({ jour: d }, { replace: true });
  const move = (dir) => { let d = addDays(day, dir * (doctor ? 7 : 1)); if (weekday(d).startsWith('dim')) d = addDays(d, dir); go(d); };
  const setStatus = async (a, status) => {
    try { await api(`/appointments/${a.id}`, { method: 'PATCH', body: { status } }); toast(status === 'annule' ? 'Rendez-vous annulé' : 'Rendez-vous confirmé'); setPicked(null); list.reload(); } catch (e) { toast(e.message, true); }
  };
  const failure = suggested.error || list.error || doctors.error;
  if (failure) return <Problem>{failure}</Problem>;
  if (!day) return <Loading />;

  const active = list.data?.filter((a) => a.status !== 'annule') ?? [];
  const waiting = active.filter((a) => a.status === 'en_attente');
  const rows = doctor
    ? Array.from({ length: 6 }, (_, i) => addDays(from, i)).map((d) => ({ key: d, now: d === today(), title: cap(weekday(d).replace('.', '')), sub: dayNumber(d), items: active.filter((a) => a.day === d) }))
    : (doctors.data ?? []).map((d) => ({ key: d.id, title: `Dr ${d.last_name}`, sub: d.specialty, items: active.filter((a) => a.doctor_id === d.id) }));

  return (
    <>
      <PageHead title={doctor ? `Semaine du ${dayNumber(from)} au ${longDay(to).split(' ').slice(1).join(' ')}` : cap(longDay(day))}
        action={<div className="flex flex-wrap items-center gap-2">
          <Button kind="plain" small aria-label="Précédent" onClick={() => move(-1)}><ChevronLeft className="size-5" /></Button>
          <Button kind="plain" small onClick={() => go(today())}>Aujourd'hui</Button>
          <Button kind="plain" small aria-label="Suivant" onClick={() => move(1)}><ChevronRight className="size-5" /></Button>
          {!doctor && <Link to="/espace/reserver" className={buttonClass('primary', true)}><CalendarPlus className="size-4.5" />Nouveau rendez-vous</Link>}</div>}>
        {list.data && `${active.length} rendez-vous${waiting.length ? `, dont ${waiting.length} à confirmer` : ''}`}
      </PageHead>
      {list.loading ? <Loading /> : (
        <Card className="overflow-x-auto"><div className="min-w-[56rem]">
          <div className="flex border-b border-line text-xs text-soft"><div className="w-40 shrink-0" /><div className="relative mr-4 h-9 flex-1">{HOURS.map((h) => <span key={h} className="absolute top-2.5 pl-1.5 tabular-nums" style={{ left: `${left(`${h}:00`)}%` }}>{h} h</span>)}</div></div>
          {rows.map((r) => (
            <div key={r.key} className={cx('flex border-b border-line last:border-0', r.now && 'bg-brand-wash/50')}>
              <div className="w-40 shrink-0 self-center py-3 pl-5"><p className="font-semibold">{r.title}</p><p className="truncate text-sm text-soft">{r.sub}</p></div>
              <div className="relative mr-4 h-17 flex-1">
                {HOURS.map((h) => <span key={h} className="absolute inset-y-0 w-px bg-line" style={{ left: `${left(`${h}:00`)}%` }} />)}
                <span className="absolute inset-y-0 bg-sunk/60" style={{ left: `${left('12:30')}%`, width: `${left('14:00') - left('12:30')}%` }} />
                {r.items.map((a) => <button key={a.id} type="button" onClick={() => setPicked(a)} aria-label={`${a.time}, ${a.patient_first} ${a.patient_last}`} title={`${a.time} ${a.patient_first} ${a.patient_last}`} className={cx('absolute inset-y-1.5 overflow-hidden rounded-lg px-1.5 text-left text-xs leading-tight transition hover:z-10 hover:brightness-110', BLOCK[a.status])} style={{ left: `calc(${left(a.time)}% + 2px)`, width: `calc(${100 / 17}% - 4px)` }}><span className="block font-bold tabular-nums">{a.time}</span><span className="block truncate">{a.patient_last}</span></button>)}
              </div>
            </div>
          ))}
        </div></Card>
      )}
      <div className="mt-4 flex flex-wrap gap-5 text-sm text-soft">{[['bg-saffron', 'À confirmer'], ['bg-cobalt', 'Confirmé'], ['bg-ok-wash ring-1 ring-ok/40', 'Terminé']].map(([c, l]) => <span key={l} className="flex items-center gap-2"><span className={cx('size-3.5 rounded', c)} />{l}</span>)}</div>
      {!doctor && list.data && <section className="mt-9"><h2 className="mb-3 text-xl font-bold">À confirmer</h2><Card>{waiting.length === 0 ? <Empty title="Tout est confirmé pour ce jour" /> : <ul className="divide-y divide-line">{waiting.map((a) => (
        <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:px-6"><p className="w-14 font-display text-lg font-bold tabular-nums">{a.time}</p><div className="flex-1 basis-48"><p className="font-semibold">{a.patient_first} {a.patient_last}</p><p className="text-sm text-soft">Dr {a.doctor_last}. {a.reason}</p></div>
          <Button kind="danger" small onClick={() => setStatus(a, 'annule')}>Annuler</Button><Button small onClick={() => setStatus(a, 'confirme')}>Confirmer</Button></li>))}</ul>}</Card></section>}
      {picked && <Modal title={`${cap(longDay(picked.day))}, ${picked.time}`} onClose={() => setPicked(null)}>
        <div className="flex items-center gap-4"><Avatar first={picked.patient_first} last={picked.patient_last} className="size-16 text-xl" /><div className="flex-1"><p className="text-lg font-bold">{picked.patient_first} {picked.patient_last}</p><p className="text-soft">{picked.patient_phone}</p></div><Status value={picked.status} /></div>
        <p className="mt-5 rounded-xl bg-sunk p-4">{picked.reason}<span className="block text-sm text-soft">Dr {picked.doctor_first} {picked.doctor_last}, {picked.room}</span></p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          {doctor && <Link to={`/espace/dossiers/${picked.record_id}`} className={buttonClass()}>Ouvrir le dossier</Link>}
          {!doctor && ['en_attente', 'confirme'].includes(picked.status) && <Button kind="danger" onClick={() => setStatus(picked, 'annule')}>Annuler le rendez-vous</Button>}
          {!doctor && picked.status === 'en_attente' && <Button onClick={() => setStatus(picked, 'confirme')}>Confirmer</Button>}
        </div></Modal>}
    </>
  );
}
