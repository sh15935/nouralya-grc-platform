import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Languages, MapPin, Search } from 'lucide-react';
import { useApi } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { Avatar, buttonClass, Card, cx, Empty, Loading, Logo, Problem, ThemeButton, Zellige } from '../ui.jsx';

const QUICK = ['Médecine générale', 'Cardiologie', 'Pédiatrie', 'Dermatologie'];

export default function Home() {
  const { user } = useSession();
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => { const t = setTimeout(() => setQuery(term), 250); return () => clearTimeout(t); }, [term]);
  const { data, error, loading } = useApi(`/public/doctors?q=${encodeURIComponent(query)}`);
  const target = (id) => (user?.role === 'patient' ? `/espace/reserver?medecin=${id}` : user ? '/espace' : `/connexion?medecin=${id}`);

  return (
    <div>
      <section className="relative overflow-hidden bg-cobalt text-white">
        <Zellige className="absolute inset-y-0 right-0 hidden h-full w-[42%] md:block" />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-8">
          <header className="flex items-center justify-between py-5">
            <Logo light />
            <div className="flex items-center gap-2"><ThemeButton className="bg-cobalt hover:bg-white/15" />
              <Link to={user ? '/espace' : '/connexion'} className={buttonClass('saffron', true)}>{user ? 'Mon espace' : 'Se connecter'}</Link></div>
          </header>
          <div className="max-w-xl pt-14 pb-32 md:max-w-[52%] md:pt-20 md:pb-40">
            <h1 className="text-5xl leading-[1.02] font-extrabold sm:text-6xl">Votre médecin, au bon moment.</h1>
            <p className="mt-5 max-w-md text-lg text-white/85">Cherchez un médecin de la Clinique Nouralya, choisissez un créneau et retrouvez votre dossier en ligne.</p>
          </div>
        </div>
      </section>
      <main className="relative mx-auto -mt-20 max-w-6xl px-4 pb-20 sm:px-8">
        <form role="search" onSubmit={(e) => { e.preventDefault(); setQuery(term); }} className="rounded-3xl border border-line bg-card p-3 shadow-[0_24px_60px_-28px_rgb(15_27_61/0.45)] sm:p-4">
          <div className="flex gap-3">
            <label className="flex h-14 flex-1 items-center gap-3 rounded-2xl bg-sunk px-4 focus-within:outline-3 focus-within:outline-saffron">
              <Search className="size-5 shrink-0 text-soft" /><span className="sr-only">Nom ou spécialité du médecin</span>
              <input type="search" name="q" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Nom ou spécialité" className="w-full bg-transparent text-lg outline-none placeholder:text-soft" />
            </label>
            <button type="submit" className={cx(buttonClass(), 'h-14 max-sm:hidden')}>Rechercher</button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 px-1">{QUICK.map((s) => <button key={s} type="button" aria-pressed={term === s} onClick={() => setTerm(term === s ? '' : s)} className={cx('h-10 rounded-xl px-3.5 text-sm font-medium transition', term === s ? 'bg-brand text-brand-ink' : 'bg-brand-wash text-brand hover:brightness-95')}>{s}</button>)}</div>
        </form>
        <h2 className="mt-12 mb-5 text-2xl font-bold">{query ? 'Résultats' : 'Les médecins de la clinique'}</h2>
        {error && <Problem>{error}</Problem>}
        {loading && <Loading />}
        {data?.length === 0 && <Card><Empty title="Aucun médecin trouvé">Essayez un autre nom ou une autre spécialité.</Empty></Card>}
        <ul className="grid gap-4 md:grid-cols-2">
          {data?.map((d, i) => (
            <li key={`${d.id}-${i}`} className="rise" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
              <Link to={target(d.id)} className="group flex h-full gap-4 rounded-2xl border border-line bg-card p-5 transition hover:border-brand">
                <Avatar first={d.first_name ?? ''} last={d.last_name ?? ''} className="size-20 text-2xl" />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-xl font-bold break-words">{d.first_name} {d.last_name}</span>
                  <span className="block font-medium text-brand">{d.specialty}</span>
                  <span className="mt-2 block text-sm text-soft">{d.bio}</span>
                  <span className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-soft">
                    {d.room && <span className="flex items-center gap-1.5"><MapPin className="size-4" />{d.room}</span>}
                    {d.languages && <span className="flex items-center gap-1.5"><Languages className="size-4" />{d.languages}</span>}
                  </span>
                </span>
                <ArrowRight className="size-5 shrink-0 text-soft transition group-hover:translate-x-1 group-hover:text-brand" />
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <footer className="border-t border-line"><div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-4 py-7 text-sm text-soft sm:px-8">
        <p>Application de laboratoire, vulnérable exprès. Clinique et données fictives.</p><Link to="/admin/connexion" className="hover:text-ink">Administration</Link></div></footer>
    </div>
  );
}
