import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { useSession } from '../lib/session.jsx';
import { Button, Field, Loading, Logo, Problem, Zellige } from '../ui.jsx';

export default function Login({ admin }) {
  const { user, login } = useSession();
  const [params] = useSearchParams();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const doctor = params.get('medecin');
  if (user === undefined) return <Loading />;
  if (user) return <Navigate to={user.role === 'patient' && doctor ? `/espace/reserver?medecin=${encodeURIComponent(doctor)}` : '/espace'} replace />;
  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(null);
    try { await login(f.get('email'), f.get('password')); } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-5 py-6 sm:px-12">
        <div className="flex items-center justify-between"><Link to="/"><Logo /></Link><Link to="/" className="flex h-11 items-center gap-2 text-sm font-medium text-soft hover:text-ink"><ArrowLeft className="size-4" />Accueil</Link></div>
        <form onSubmit={submit} className="rise m-auto w-full max-w-sm py-12">
          <h1 className="text-4xl font-bold">{admin ? 'Administration' : 'Connexion'}</h1>
          <p className="mt-2 mb-8 text-soft">{admin ? 'Accès réservé aux administrateurs de la clinique.' : doctor ? 'Connectez-vous pour choisir votre créneau.' : 'Patients, médecins et secrétaires.'}</p>
          <div className="grid gap-5">
            <Field label="Adresse e-mail" name="email" type="email" autoComplete="username" required autoFocus />
            <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" required />
            {error && <Problem>{error}</Problem>}
            <Button type="submit" busy={busy}>Se connecter</Button>
          </div>
          {!admin && <p className="mt-6 text-sm text-soft">Pas encore de compte ? Le secrétariat le crée lors de votre première visite.</p>}
        </form>
      </div>
      <div className="relative hidden overflow-hidden bg-cobalt lg:block"><Zellige className="absolute inset-0 size-full" cols={8} rows={9} /></div>
    </div>
  );
}
