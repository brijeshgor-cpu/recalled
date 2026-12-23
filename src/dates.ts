const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const two = (n: number): string => String(n).padStart(2, '0');

export function today(d = new Date()): string { return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; }

/** '18 December 2026', 'December 2026', '2026' or 'Date not known'. */
export function longDate(s: string): string {
  const [y, m, d] = s.split('-');
  if (!y) return 'Date not known';
  if (!m) return y;
  return `${d ? Number(d) + ' ' : ''}${MONTHS[+m - 1]} ${y}`;
}

/** '18 Dec' for a full date. The month heading above already gives the rest. */
export function shortDate(s: string): string {
  const [, m, d] = s.split('-');
  return m && d ? `${Number(d)} ${MONTHS[+m - 1]!.slice(0, 3)}` : '';
}

/** What the Date choice says once something is picked: '18 Dec', with the year if it isn't this one. */
export function pickedDate(s: string, now = new Date()): string {
  const y = s.slice(0, 4), d = shortDate(s);
  return !s ? 'Date' : !d ? y : y === String(now.getFullYear()) ? d : `${d} ${y}`;
}

export function monthOf(s: string): string { return s.slice(0, 7); }
export const monthName = (i: number): string => MONTHS[i] ?? '';
