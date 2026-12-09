import { ymd } from '../utils/helpers';

/* Sri Lankan public holidays (gazette 2026, partial 2027) */
export const H = {};

(
  '2026-01-03|p|Duruthu Poya;2026-01-15|h|Tamil Thai Pongal;2026-02-01|p|Navam Poya;2026-02-04|h|Independence Day;2026-02-15|h|Mahasivarathri;2026-03-02|p|Medin Poya;2026-03-21|h|Eid ul-Fitr;2026-04-01|p|Bak Poya;2026-04-03|h|Good Friday;2026-04-13|h|Day before New Year;2026-04-14|h|Sinhala & Tamil New Year;2026-05-01|p|Vesak Poya & May Day;2026-05-02|h|Day after Vesak;2026-05-28|h|Hadji Festival (Eid al-Adha);2026-05-30|p|Adhi Poson Poya;2026-06-29|p|Poson Poya;2026-07-29|p|Esala Poya;2026-08-26|h|Milad-un-Nabi;2026-08-27|p|Nikini Poya;2026-09-26|p|Binara Poya;2026-10-25|p|Vap Poya;2026-11-08|h|Deepavali;2026-11-24|p|Ill Poya;2026-12-23|p|Unduvap Poya;2026-12-25|h|Christmas;2027-01-15|h|Tamil Thai Pongal;2027-01-22|p|Duruthu Poya;2027-02-04|h|Independence Day;2027-02-20|p|Navam Poya;2027-03-21|p|Medin Poya;2027-03-26|h|Good Friday;2027-04-13|h|Day before New Year;2027-04-14|h|Sinhala & Tamil New Year;2027-05-01|h|May Day;2027-05-20|p|Vesak Poya;2027-05-21|h|Day after Vesak;2027-06-18|p|Poson Poya;2027-12-13|p|Unduvap Poya;2027-12-25|h|Christmas'
)
  .split(';')
  .forEach((x) => {
    const [a, t, n] = x.split('|');
    H[a] = [t, n];
  });

/* Poya days not yet gazetted are estimated from the lunar cycle and flagged as (est.) */
(() => {
  const FM = Date.UTC(2026, 11, 24, 0, 28);
  for (let k = 1; k <= 30; k++) {
    const t = new Date(FM + k * 29.530588 * 864e5 - 6.5 * 36e5);
    const s = ymd(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
    const near = [-1, 0, 1].some((o) => {
      const q = new Date(t.getTime() + o * 864e5);
      const h = H[ymd(q.getUTCFullYear(), q.getUTCMonth(), q.getUTCDate())];
      return h && h[0] === 'p';
    });
    if (!near) H[s] = ['p', 'Poya (est.)'];
  }
})();

export function getHoliday(dateStr) {
  return H[dateStr] || null;
}
