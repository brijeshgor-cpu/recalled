import { type Item, makeItem } from './model.js';
import { today } from './dates.js';

/** Made-up entries so the app can be explored. They are marked, kept out of backups, and cleared in one tap. */
export function examples(): Item[] {
  const ago = (n: number): string => { const d = new Date(); d.setDate(d.getDate() - n); return today(d); };
  let t = Date.now();
  const x = (v: Partial<Record<keyof Item, unknown>>): Item => makeItem({ ...v, example: true, created: (t -= 6e4), updated: t });
  return [
    x({ kind: 'tv', title: 'Slow Horses', status: 'now', rating: 9, season: 3, episode: 4, episodes: 6, by: 'Gary Oldman, Jack Lowden', where: 'Apple TV+', from: 'Tom', recommend: true, tags: ['British', 'spies'], note: 'Slow first few episodes but gets much better.', finishes: [{ date: '2025-11', season: 1, rating: 8.5 }, { date: ago(60), season: 2, rating: 9 }] }),
    x({ kind: 'book', title: 'Project Hail Mary', status: 'now', by: 'Andy Weir', page: 214, pages: 476, where: 'Kindle', from: 'Priya', tags: ['space'], note: 'Funnier than I expected.' }),
    x({ kind: 'tv', title: 'The Bear', status: 'now', season: 2, episode: 3, episodes: 10, where: 'Disney+' }),
    x({ kind: 'film', title: 'Oppenheimer', rating: 9, by: 'Christopher Nolan', year: '2023', where: 'At home', note: 'Brilliant acting and an excellent ending.', finishes: [{ date: '2023-07', rating: 8.5 }, { date: ago(5), rating: 9 }] }),
    x({ kind: 'book', title: 'Atomic Habits', rating: 7.5, by: 'James Clear', where: 'Audiobook', finishes: [{ date: ago(11) }] }),
    x({ kind: 'tv', title: 'Happy Valley', rating: 9.5, season: 3, where: 'BBC iPlayer', recommend: true, tags: ['British', 'crime'], finishes: [{ date: ago(17), season: 3 }] }),
    x({ kind: 'film', title: 'Paddington 2', rating: 9, where: 'Cinema', recommend: true, tags: ['family'], finishes: [{ date: ago(26) }] }),
    x({ kind: 'book', title: 'Small Things Like These', rating: 8.5, by: 'Claire Keegan', recommend: true, pages: 116, finishes: [{ date: ago(34) }] }),
    x({ kind: 'film', title: 'Conclave', rating: 8, finishes: [{ date: ago(39) }] }),
    x({ kind: 'film', title: 'Parasite', rating: 9.5, recommend: true, note: 'Go in knowing nothing.', finishes: [{ date: ago(70) }] }),
    x({ kind: 'book', title: 'Piranesi', rating: 9, by: 'Susanna Clarke', from: 'Priya', recommend: true, pages: 272, finishes: [{ date: ago(82) }] }),
    x({ kind: 'film', title: 'Hot Fuzz', rating: 8.5, tags: ['comedy', 'British'], finishes: [{ date: '2025' }] }),
    x({ kind: 'tv', title: 'Broadchurch', status: 'dropped', where: 'ITVX', tags: ['crime'] }),
    x({ kind: 'film', title: 'Perfect Days', status: 'want', from: 'Priya' }),
    x({ kind: 'tv', title: 'Blue Lights', status: 'want', where: 'BBC iPlayer', from: 'Mum' }),
    x({ kind: 'book', title: 'Orbital', status: 'want', by: 'Samantha Harvey', note: 'Short, one for a weekend' }),
    x({ kind: 'film', title: 'Palm Springs', status: 'want', note: 'Something light' })
  ];
}
