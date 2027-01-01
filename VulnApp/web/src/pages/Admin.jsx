import { useState } from 'react';
import { Database, KeyRound, UserPlus } from 'lucide-react';
import { api, useApi } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { Avatar, Badge, Button, Card, cx, Empty, Field, Loading, Modal, PageHead, Problem, useToast } from '../ui.jsx';

const ROLES = { admin: 'Administration', medecin: 'Médecins', secretaire: 'Secrétaires', patient: 'Patients' };

export function AdminUsers() {
  const { user } = useSession();
  const toast = useToast();
  const { data, error, loading, reload } = useApi('/admin/users');
  const stats = useApi('/admin/overview');
  const [filter, setFilter] = useState('medecin');
  const [modal, setModal] = useState(null);
  const [role, setRole] = useState('medecin');
  const [problem, setProblem] = useState(null);
  const open = (m) => { setProblem(null); setModal(m); };
  const run = async (work, message) => { try { await work(); setModal(null); toast(message); reload(); stats.reload(); } catch (e) { setProblem(e.message); if (!modal) toast(e.message, true); } };
  const create = (e) => { e.preventDefault(); const body = Object.fromEntries(new FormData(e.currentTarget)); run(() => api('/admin/users', { method: 'POST', body }), 'Compte créé'); };
  const reset = (e) => { e.preventDefault(); const body = { password: new FormData(e.currentTarget).get('password') }; run(() => api(`/admin/users/${modal.id}`, { method: 'PATCH', body }), 'Mot de passe remplacé'); };
  const toggle = (u) => run(() => api(`/admin/users/${u.id}`, { method: 'PATCH', body: { active: !u.active } }), u.active ? 'Compte désactivé' : 'Compte réactivé');
  const s = stats.data;
  return (
    <>
      <PageHead title="Comptes" action={<Button onClick={() => open('new')}><UserPlus className="size-5" />Créer un compte</Button>}>{s && `${s.active_users} comptes actifs, ${s.upcoming} rendez-vous à venir`}</PageHead>
      <div className="mb-5 flex flex-wrap gap-2">{Object.entries(ROLES).map(([k, label]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={cx('h-10 rounded-xl px-4 text-sm font-semibold transition', filter === k ? 'bg-brand text-brand-ink' : 'bg-sunk text-soft hover:text-ink')}>{label} {data && <span className="tabular-nums">{data.filter((u) => u.role === k).length}</span>}</button>)}</div>
      {loading && <Loading />}{error && <Problem>{error}</Problem>}
      {data && <Card><ul className="divide-y divide-line">{data.filter((u) => u.role === filter).map((u) => (
        <li key={u.id} className={cx('flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:px-6')}><Avatar first={u.first_name} last={u.last_name} className={cx('size-12 text-sm', !u.active && 'opacity-40')} />
          <div className="min-w-0 flex-1 basis-56"><p className="font-semibold">{u.first_name} {u.last_name}</p><p className="truncate text-sm text-soft">{u.email}</p></div>
          <Badge tone={u.active ? 'bg-ok-wash text-ok' : 'bg-sunk text-soft'}>{u.active ? 'Actif' : 'Désactivé'}</Badge>
          <Button kind="ghost" small onClick={() => open(u)}><KeyRound className="size-4" />Mot de passe</Button>
          <Button kind={u.active ? 'danger' : 'plain'} small disabled={u.id === user.id} onClick={() => toggle(u)}>{u.active ? 'Désactiver' : 'Réactiver'}</Button></li>))}</ul></Card>}
      {modal === 'new' && <Modal title="Créer un compte" onClose={() => setModal(null)}><form onSubmit={create} className="grid gap-4 sm:grid-cols-2">
        <Field label="Rôle" as="select" name="role" value={role} onChange={(e) => setRole(e.target.value)} className="sm:col-span-2"><option value="medecin">Médecin</option><option value="secretaire">Secrétaire</option><option value="admin">Administrateur</option></Field>
        <Field label="Prénom" name="first_name" required maxLength={60} /><Field label="Nom" name="last_name" required maxLength={60} />
        {role === 'medecin' && <Field label="Spécialité" name="specialty" required maxLength={60} className="sm:col-span-2" />}
        <Field label="Adresse e-mail" name="email" type="email" required className="sm:col-span-2" /><Field label="Mot de passe" name="password" type="password" autoComplete="new-password" minLength={8} required hint="8 caractères au minimum" className="sm:col-span-2" />
        {problem && <div className="sm:col-span-2"><Problem>{problem}</Problem></div>}<Button type="submit" className="sm:col-span-2">Créer le compte</Button></form></Modal>}
      {modal?.id && <Modal title="Nouveau mot de passe" onClose={() => setModal(null)}><form onSubmit={reset} className="grid gap-5"><p className="text-soft">Compte de {modal.first_name} {modal.last_name}</p><Field label="Mot de passe" name="password" type="password" autoComplete="new-password" minLength={8} required hint="8 caractères au minimum" />{problem && <Problem>{problem}</Problem>}<Button type="submit">Remplacer le mot de passe</Button></form></Modal>}
    </>
  );
}

export function AdminLogs() {
  const { data, error, loading, reload } = useApi('/admin/logs');
  return (
    <>
      <PageHead title="Journal d'activité" action={<Button kind="plain" onClick={reload}>Actualiser</Button>}>Les 300 derniers événements enregistrés.</PageHead>
      {loading && <Loading />}{error && <Problem>{error}</Problem>}
      {data && <Card className="overflow-x-auto">{data.length === 0 ? <Empty title="Aucun événement" /> : <table className="w-full min-w-[44rem] text-left text-sm"><thead className="text-soft"><tr>{['Date', 'Utilisateur', 'Action', 'Détail', 'Adresse IP'].map((h) => <th key={h} className="px-5 py-3.5 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line border-t border-line">{data.map((l) => <tr key={l.id}><td className="px-5 py-3 whitespace-nowrap tabular-nums">{l.at}</td><td className="px-5 py-3 font-semibold">{l.actor}</td><td className="px-5 py-3 font-mono text-xs">{l.action}</td><td className="px-5 py-3">{l.detail}</td><td className="px-5 py-3 font-mono text-xs text-soft">{l.ip}</td></tr>)}</tbody></table>}</Card>}
    </>
  );
}

export function AdminBackup() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi('/admin/overview');
  const [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); try { await api('/admin/backup', { method: 'POST' }); toast('Sauvegarde terminée'); reload(); } catch (e) { toast(e.message, true); } finally { setBusy(false); } };
  if (loading) return <Loading />;
  if (error) return <Problem>{error}</Problem>;
  return (
    <>
      <PageHead title="Sauvegarde">Copie complète de la base de données de la clinique.</PageHead>
      <Card className="flex flex-wrap items-center gap-6 p-7"><Database className="size-11 text-brand" />
        <div className="flex-1 basis-60"><p className="text-xl font-bold">{data.backup ? new Date(data.backup.created_at).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }) : 'Aucune sauvegarde'}</p>{data.backup && <p className="text-soft">Dernière sauvegarde, {Math.round(data.backup.size / 1024)} Ko</p>}</div>
        <Button busy={busy} onClick={run}>Sauvegarder maintenant</Button></Card>
    </>
  );
}
