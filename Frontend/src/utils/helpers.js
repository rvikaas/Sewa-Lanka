/* Shared date, random, formatting and status helpers */
export const ymd = (y, m, d) =>
  `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export const iso = (d) => ymd(d.getFullYear(), d.getMonth(), d.getDate());

export const addDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
};

export const fmt = (s) =>
  new Date(`${s}T00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

export const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];

export const genPwd = () =>
  `Gr${(Math.random().toString(36) + '0000').slice(2, 6)}#${Math.floor(Math.random() * 10)}`;

export const statusChipClass = (s) =>
  s === 'Pending' ? 'w' : s === 'Follow-up' ? 'r' : s === 'Completed' ? 'ok' : '';
