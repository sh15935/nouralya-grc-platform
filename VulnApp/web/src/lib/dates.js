const at = (day) => new Date(`${day}T12:00:00`);
const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export const addDays = (day, n) => { const d = at(day); d.setDate(d.getDate() + n); return iso(d); };
export const weekStart = (day) => addDays(day, -((at(day).getDay() + 6) % 7));
const fmt = (options) => { const f = new Intl.DateTimeFormat('fr-FR', options); return (day) => f.format(at(day)); };
export const longDay = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
export const fullDate = fmt({ day: 'numeric', month: 'long', year: 'numeric' });
export const shortDate = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
export const weekday = fmt({ weekday: 'short' });
export const month = fmt({ month: 'long' });
export const dayNumber = (day) => at(day).getDate();
export const age = (birth) => {
  const b = at(birth), n = new Date();
  return n.getFullYear() - b.getFullYear() - (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate()) ? 1 : 0);
};
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
