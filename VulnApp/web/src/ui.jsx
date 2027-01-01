import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, LoaderCircle, Moon, Sun, X } from 'lucide-react';

export const cx = (...c) => c.filter(Boolean).join(' ');

export function Star({ className, hole = 'var(--card)' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <g fill="currentColor"><rect x="7" y="7" width="18" height="18" /><rect x="7" y="7" width="18" height="18" transform="rotate(45 16 16)" /></g>
      <circle cx="16" cy="16" r="5" fill={hole} />
    </svg>
  );
}

export const Logo = ({ light }) => (
  <span className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight">
    <Star className={cx('size-8', light ? 'text-saffron' : 'text-brand')} hole={light ? '#1b45c4' : 'var(--card)'} />
    Nouralya
  </span>
);

// Panneau de zellige : étoiles à huit branches et croix, posées une à une.
export function Zellige({ className, cols = 9, rows = 7 }) {
  const size = 80, tiles = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const k = (x * 5 + y * 3) % 7;
    tiles.push(
      <g key={`${x}-${y}`} transform={`translate(${x * size} ${y * size})`}>
        <g className="tile-star" style={{ animationDelay: `${(x + y) * 45}ms` }}
          fill={k === 0 ? '#f5b52e' : k === 3 ? '#8fb0ff' : '#3561e0'}>
          <rect x="15" y="15" width="50" height="50" /><rect x="15" y="15" width="50" height="50" transform="rotate(45 40 40)" />
          <rect x="29" y="29" width="22" height="22" fill="#1b45c4" transform="rotate(45 40 40)" /><rect x="29" y="29" width="22" height="22" fill="#1b45c4" />
        </g>
      </g>,
    );
  }
  return <svg viewBox={`0 0 ${cols * size} ${rows * size}`} preserveAspectRatio="xMaxYMid slice" className={className} aria-hidden="true">{tiles}</svg>;
}

const TINTS = [['#1b45c4', '#f5b52e'], ['#0b6b4c', '#bfe8d6'], ['#9c3216', '#ffd2c4'], ['#0f1b3d', '#8fb0ff'], ['#8a5a00', '#ffe3a3'], ['#155e75', '#b5e6f2']];
export function Avatar({ first = '', last = '', className = 'size-12 text-sm' }) {
  const seed = [...(first + last)].reduce((s, c) => s + c.charCodeAt(0), 0);
  const [bg, fg] = TINTS[seed % TINTS.length];
  return (
    <span className={cx('relative grid shrink-0 place-items-center overflow-hidden rounded-xl font-display font-bold', className)} style={{ background: bg, color: fg }} aria-hidden="true">
      <svg viewBox="0 0 32 32" className="absolute inset-0 size-full opacity-25" style={{ transform: `rotate(${(seed % 4) * 11}deg) scale(1.35)` }}>
        <g fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="7" y="7" width="18" height="18" /><rect x="7" y="7" width="18" height="18" transform="rotate(45 16 16)" /></g>
      </svg>
      <span className="relative">{first.charAt(0)}{last.charAt(0)}</span>
    </span>
  );
}

const BUTTONS = {
  primary: 'bg-brand text-brand-ink hover:brightness-110',
  saffron: 'bg-saffron text-[#0f1b3d] hover:brightness-105',
  plain: 'bg-card text-ink ring-1 ring-line ring-inset hover:bg-sunk',
  ghost: 'text-soft hover:bg-sunk hover:text-ink',
  danger: 'text-bad hover:bg-bad-wash',
};
export const buttonClass = (kind = 'primary', small) => cx(
  'inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition active:scale-[0.98] disabled:opacity-50',
  small ? 'h-10 px-3.5 text-sm' : 'h-12 px-5', BUTTONS[kind]);
export function Button({ kind, small, busy, className, children, ...props }) {
  return (
    <button type="button" {...props} disabled={busy || props.disabled} className={cx(buttonClass(kind, small), className)}>
      {busy && <LoaderCircle className="size-4 animate-spin" />}{children}
    </button>
  );
}

const CONTROL = 'w-full rounded-xl border border-line bg-card px-3.5 text-ink placeholder:text-soft/70 transition focus:border-brand';
export function Field({ label, as: Tag = 'input', hint, children, className, ...props }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <Tag id={id} {...props} className={cx(CONTROL, Tag === 'textarea' ? 'min-h-24 py-3' : 'h-12')}>{children}</Tag>
      {hint && <p className="mt-1.5 text-sm text-soft">{hint}</p>}
    </div>
  );
}

export const Card = ({ className, ...props }) => <div {...props} className={cx('rounded-2xl border border-line bg-card', className)} />;

const STATUS = {
  en_attente: ['À confirmer', 'bg-wait-wash text-wait'], confirme: ['Confirmé', 'bg-brand-wash text-brand'],
  termine: ['Terminé', 'bg-ok-wash text-ok'], annule: ['Annulé', 'bg-bad-wash text-bad'],
};
export const Badge = ({ tone, children }) => <span className={cx('inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap', tone)}>{children}</span>;
export const Status = ({ value }) => <Badge tone={STATUS[value][1]}>{STATUS[value][0]}</Badge>;

export const Problem = ({ children }) => (
  <p role="alert" className="flex items-start gap-2.5 rounded-xl bg-bad-wash p-3.5 text-sm font-medium text-bad"><CircleAlert className="mt-px size-4.5 shrink-0" />{children}</p>
);
export const Loading = () => <div className="grid place-items-center py-20 text-soft" role="status"><LoaderCircle className="size-6 animate-spin" /><span className="sr-only">Chargement</span></div>;
export const Empty = ({ title, children }) => (
  <div className="px-6 py-14 text-center"><Star className="mx-auto mb-4 size-10 text-line" /><p className="font-semibold">{title}</p><div className="mt-1 text-sm text-soft">{children}</div></div>
);
export const PageHead = ({ title, children, action }) => (
  <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
    <div><h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>{children && <p className="mt-1.5 text-soft">{children}</p>}</div>{action}
  </header>
);

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()} aria-label={title}
      className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-3xl bg-card p-0 text-ink shadow-2xl open:animate-[rise_.25s]">
      <div className="p-6 sm:p-7">
        <div className="mb-5 flex items-center justify-between gap-4"><h2 className="text-2xl font-bold">{title}</h2>
          <button type="button" onClick={() => ref.current.close()} aria-label="Fermer" className="grid size-10 place-items-center rounded-xl text-soft hover:bg-sunk"><X className="size-5" /></button></div>
        {children}
      </div>
    </dialog>
  );
}

const Toast = createContext(() => {});
export const useToast = () => useContext(Toast);
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const show = useCallback((message, bad = false) => setToast({ message, bad, id: Date.now() }), []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 4500); return () => clearTimeout(t); }, [toast]);
  return (
    <Toast value={show}>{children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-8">
        {toast && <p key={toast.id} className="rise flex items-center gap-2.5 rounded-2xl bg-ink px-5 py-3.5 text-sm font-semibold text-page shadow-xl">{toast.bad ? <CircleAlert className="size-5" /> : <CircleCheck className="size-5" />}{toast.message}</p>}
      </div>
    </Toast>
  );
}

export function initTheme() {
  const dark = localStorage.theme ? localStorage.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
export function ThemeButton({ className }) {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark');
  const toggle = () => { localStorage.theme = dark ? 'light' : 'dark'; document.documentElement.dataset.theme = localStorage.theme; setDark(!dark); };
  return <button type="button" onClick={toggle} aria-label={dark ? 'Passer au thème clair' : 'Passer au thème sombre'} className={cx('grid size-11 place-items-center rounded-xl transition', className)}>{dark ? <Sun className="size-5" /> : <Moon className="size-5" />}</button>;
}
