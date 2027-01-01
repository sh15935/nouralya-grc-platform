import { Link, Navigate, NavLink, Outlet, Route, Routes, useNavigate } from 'react-router';
import { Calendar, CalendarPlus, ClipboardList, Database, FileHeart, House, LogOut, ScrollText, Users } from 'lucide-react';
import { useSession } from './lib/session.jsx';
import { Avatar, buttonClass, cx, Loading, Logo, ThemeButton } from './ui.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import { PatientHome, PatientAppointments } from './pages/Patient.jsx';
import Booking from './pages/Booking.jsx';
import Dossier from './pages/Dossier.jsx';
import Planning from './pages/Planning.jsx';
import Patients from './pages/Patients.jsx';
import { AdminUsers, AdminLogs, AdminBackup } from './pages/Admin.jsx';

const ROLE = { patient: 'Patient', medecin: 'Médecin', secretaire: 'Secrétaire', admin: 'Administration' };
const menu = (user) => ({
  patient: [['/espace', House, 'Accueil'], ['/espace/reserver', CalendarPlus, 'Réserver'], ['/espace/rendez-vous', Calendar, 'Rendez-vous'], [`/espace/dossiers/${user.record_id}`, FileHeart, 'Mon dossier']],
  medecin: [['/espace', Calendar, 'Planning'], ['/espace/patients', Users, 'Mes patients']],
  secretaire: [['/espace', ClipboardList, 'Planning'], ['/espace/patients', Users, 'Patients']],
  admin: [['/espace', Users, 'Comptes'], ['/espace/journal', ScrollText, 'Journal'], ['/espace/sauvegarde', Database, 'Sauvegarde']],
})[user.role];

function Shell() {
  const { user, logout } = useSession();
  const navigate = useNavigate();
  if (user === undefined) return <Loading />;
  if (!user) return <Navigate to="/connexion" replace />;
  const items = menu(user);
  const leave = async () => { try { await logout(); } finally { navigate('/'); } };
  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line bg-card p-5 lg:flex">
        <Link to="/" className="rounded-lg px-1"><Logo /></Link>
        <nav className="mt-9 grid gap-1" aria-label="Menu principal">
          {items.map(([to, Icon, label]) => (
            <NavLink key={to} to={to} end className={({ isActive }) => cx('flex h-11 items-center gap-3 rounded-xl px-3 font-medium transition', isActive ? 'bg-brand-wash text-brand' : 'text-soft hover:bg-sunk hover:text-ink')}><Icon className="size-5" />{label}</NavLink>
          ))}
        </nav>
        <div className="mt-auto">
          <p className="mb-4 rounded-xl bg-wait-wash p-3 text-xs leading-relaxed text-wait">Application de laboratoire, vulnérable exprès. Données fictives.</p>
          <div className="flex items-center gap-3"><Avatar first={user.first_name} last={user.last_name} className="size-11 text-sm" />
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user.first_name} {user.last_name}</p><p className="text-xs text-soft">{ROLE[user.role]}</p></div></div>
          <div className="mt-3 flex justify-between"><button type="button" onClick={leave} className={buttonClass('ghost', true)}><LogOut className="size-4" />Se déconnecter</button><ThemeButton className="text-soft hover:bg-sunk" /></div>
        </div>
      </aside>
      <header className="flex items-center justify-between border-b border-line bg-card px-4 py-2.5 lg:hidden">
        <Link to="/"><Logo /></Link>
        <div className="flex"><ThemeButton className="text-soft" /><button type="button" onClick={leave} aria-label="Se déconnecter" className="grid size-11 place-items-center text-soft"><LogOut className="size-5" /></button></div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pt-7 pb-28 sm:px-8 lg:pt-11 lg:pb-14"><Outlet /></main>
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Menu principal">
        {items.map(([to, Icon, label]) => <NavLink key={to} to={to} end className={({ isActive }) => cx('flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium', isActive ? 'text-brand' : 'text-soft')}><Icon className="size-5.5" />{label}</NavLink>)}
      </nav>
    </div>
  );
}

const NotFound = () => (
  <div className="py-24 text-center"><h1 className="text-4xl font-bold">Cette page n'existe pas</h1><Link to="/" className={cx(buttonClass(), 'mt-7')}>Retour à l'accueil</Link></div>
);

const PAGES = {
  patient: <><Route index element={<PatientHome />} /><Route path="reserver" element={<Booking />} /><Route path="rendez-vous" element={<PatientAppointments />} /><Route path="dossiers/:id" element={<Dossier />} /></>,
  medecin: <><Route index element={<Planning />} /><Route path="patients" element={<Patients />} /><Route path="dossiers/:id" element={<Dossier />} /></>,
  secretaire: <><Route index element={<Planning />} /><Route path="patients" element={<Patients />} /><Route path="reserver" element={<Booking />} /></>,
  admin: <><Route index element={<AdminUsers />} /><Route path="journal" element={<AdminLogs />} /><Route path="sauvegarde" element={<AdminBackup />} /></>,
};

export default function App() {
  const { user } = useSession();
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/connexion" element={<Login />} />
      <Route path="/admin/connexion" element={<Login admin />} />
      <Route path="/espace" element={<Shell />}>{user && PAGES[user.role]}<Route path="*" element={<NotFound />} /></Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
