/* Shared date, random, formatting and status helpers */
export const ymd = (y, m, d) =>
  `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export const iso = (d) => ymd(d.getFullYear(), d.getMonth(), d.getDate());

export const colomboIso = (d = new Date()) => {
  if (typeof d === 'string') d = new Date(d);
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

export const addDays = (n) => {
  const [year, month, day] = colomboIso().split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day + n));
  return ymd(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

export const fmt = (s) => {
  if (!s) return '';
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(String(s));
  const d = dateOnly ? new Date(`${s}T00:00:00+05:30`) : new Date(s);
  if (Number.isNaN(d.getTime())) return String(s);
  return d.toLocaleDateString('en-GB', {
    timeZone: 'Asia/Colombo',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const fmtDateTime = (s) => {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return String(s);
  return d.toLocaleString('en-GB', {
    timeZone: 'Asia/Colombo',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
};

export const colomboTime = (s) => {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Colombo',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
};

export const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];

export const genPwd = () =>
  `Gr${(Math.random().toString(36) + '0000').slice(2, 6)}#${Math.floor(Math.random() * 10)}`;

export const statusChipClass = (s) =>
  s === 'Pending' ? 'w' : s === 'Follow-up' ? 'r' : s === 'Completed' ? 'ok' : '';
