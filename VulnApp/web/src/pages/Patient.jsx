import { Link } from 'react-router';
import { CalendarPlus, FileHeart, MapPin } from 'lucide-react';
import { api, useApi } from '../lib/api.js';
import { cap, dayNumber, longDay, month, shortDate, today, weekday } from '../lib/dates.js';
import { useSession } from '../lib/session.jsx';
import { Avatar, Button, buttonClass, Card, cx, Empty, Loading, PageHead, Problem, Star, Status, useToast } from '../ui.jsx';

const live = (a) => ['en_attente', 'confirme'].includes(a.status) && a.day >= today();

function useAppointments() {
  const toast = useToast();
  const list = useApi('/appointments');
  const cancel = async (a) => {
    if (!window.confirm(`Annuler le rendez-vous du ${longDay(a.day)} à ${a.time} ?`)) return;
    try { await api(`/appointments/${a.id}`, { method: 'PATCH', body: { status: 'annule' } }); toast('Rendez-vous annulé'); list.reload(); } catch (e) { toast(e.message, true); }
  };
  return { ...list, cancel };
}

const Row = ({ a, onCancel }) => (
  <li className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:px-6">
    <Avatar first={a.doctor_first} last={a.doctor_last} />
    <div className="min-w-0 flex-1 basis-48"><p className="font-semibold">Dr {a.doctor_first} {a.doctor_last}</p><p className="text-sm text-soft">{a.specialty}. {a.reason}</p></div>
    <p className="text-sm font-medium tabular-nums">{shortDate(a.day)}, {a.time}</p><Status value={a.status} />
    {live(a) && <Button kind="danger" small onClick={() => onCancel(a)}>Annuler</Button>}
  </li>
);

export function PatientHome() {
  const { user } = useSession();
  const { data, error, loading, cancel } = useAppointments();
  if (loading) return <Loading />;
  if (error) return <Problem>{error}</Problem>;
  const upcoming = data.filter(live).reverse();
  const [next, ...rest] = upcoming;
  return (
    <>
      <PageHead title={`Bonjour ${user.first_name}`} action={<Link to="/espace/reserver" className={buttonClass()}><CalendarPlus className="size-5" />Réserver</Link>} />
      {next ? (
        <article className="rise grid overflow-hidden rounded-3xl bg-cobalt text-white sm:grid-cols-[13rem_1fr]">
          <div className="relative grid place-items-center overflow-hidden bg-saffron p-7 text-center text-[#0f1b3d]">
            <Star className="absolute -right-10 -bottom-10 size-40 text-white/30" hole="transparent" />
            <div className="relative"><p className="font-semibold">{cap(weekday(next.day).replace('.', ''))}</p><p className="font-display text-7xl leading-none font-extrabold">{dayNumber(next.day)}</p><p className="mt-1 font-semibold">{cap(month(next.day))}</p></div>
          </div>
          <div className="flex flex-col gap-6 p-7">
            <div><p className="text-white/80">Prochain rendez-vous à {next.time}</p><h2 className="mt-1 text-3xl font-bold">Dr {next.doctor_first} {next.doctor_last}</h2><p className="mt-1 text-white/85">{next.specialty}. {next.reason}</p></div>
            <div className="mt-auto flex flex-wrap items-center gap-3"><Status value={next.status} /><span className="flex items-center gap-1.5 text-sm"><MapPin className="size-4" />{next.room}</span>
              <button type="button" onClick={() => cancel(next)} className="ml-auto h-10 rounded-xl px-3.5 text-sm font-semibold hover:bg-white/15">Annuler</button></div>
          </div>
        </article>
      ) : <Card><Empty title="Aucun rendez-vous à venir">Choisissez un médecin et un créneau pour commencer.</Empty></Card>}
      <div className={cx('mt-6 grid items-start gap-6', rest.length > 0 && 'lg:grid-cols-[1fr_18rem]')}>
        {rest.length > 0 && <Card><h2 className="px-6 pt-5 pb-2 text-xl font-bold">Ensuite</h2><ul className="divide-y divide-line">{rest.slice(0, 4).map((a) => <Row key={a.id} a={a} onCancel={cancel} />)}</ul></Card>}
        <Link to={`/espace/dossiers/${user.record_id}`} className="block rounded-2xl border border-line bg-card p-6 transition hover:border-brand"><FileHeart className="size-7 text-brand" /><h2 className="mt-4 text-xl font-bold">Mon dossier médical</h2><p className="mt-1 text-sm text-soft">Consultations, traitements et allergies.</p></Link>
      </div>
    </>
  );
}

export function PatientAppointments() {
  const { data, error, loading, cancel } = useAppointments();
  return (
    <>
      <PageHead title="Mes rendez-vous" action={<Link to="/espace/reserver" className={buttonClass()}><CalendarPlus className="size-5" />Réserver</Link>} />
      {loading && <Loading />}{error && <Problem>{error}</Problem>}
      {data && [['À venir', data.filter(live).reverse()], ['Passés et annulés', data.filter((a) => !live(a))]].map(([title, items]) => (
        <section key={title} className="mb-8"><h2 className="mb-3 text-xl font-bold">{title}</h2><Card>{items.length ? <ul className="divide-y divide-line">{items.map((a) => <Row key={a.id} a={a} onCancel={cancel} />)}</ul> : <Empty title="Rien ici pour le moment" />}</Card></section>
      ))}
    </>
  );
}
