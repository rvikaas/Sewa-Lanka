import { DEPTN, PRB } from '../data/departments';
import { parseDistricts } from '../data/districts';
import { getHoliday } from '../data/holidays';
import { classifyRequest } from './ai';
import { addDays, colomboIso, genPwd, rnd } from './helpers';

const STORAGE_KEY = 'govreach_v4';
const SESSION_KEY = 'gr_s';

const nextWorkingDay = (offset) => {
  let dateStr = addDays(offset);
  let d = new Date(`${dateStr}T12:00:00+05:30`);
  while ([0, 6].includes(d.getUTCDay()) || getHoliday(dateStr)) {
    d = new Date(d.getTime() + 24 * 60 * 60 * 1000);
    dateStr = colomboIso(d);
  }
  return dateStr;
};

export function createSeedState() {
  const districts = parseDistricts();
  const s = {
    admin: { u: 'admin', p: 'Admin@26', email: '', phone: '' },
    depts: DEPTN.map(([u, name]) => ({
      id: `d_${u}`,
      name,
      u,
      p: genPwd(),
      active: true,
      off: [],
      email: `${u}@govreach.lk`,
      phone: '',
    })),
    citizens: [],
    districts,
    campaigns: [],
    reqs: [],
    events: [],
    feedback: [],
  };

  const distOf = (c) => Object.keys(s.districts).find((d) => s.districts[d].includes(c));
  const FN = ['Saman', 'Kamala', 'Nimal', 'Sunil', 'Anusha', 'Ruwan', 'Dilani', 'Kasun', 'Priya', 'Ravi', 'Fathima', 'Nuwan', 'Malini', 'Kumar', 'Shanthi'];
  const LN = ['Perera', 'Fernando', 'Silva', 'Kumara', 'Devi', 'Rajapaksa', 'Jayasinghe', 'Nadarajah', 'Rahman', 'Wickramasinghe'];
  const CB = { Kandy: 'Roads', Kurunegala: 'Water', Galle: 'Health', Jaffna: 'Farming', Matara: 'Electricity' };

  let n = 0;
  [
    ['Kandy', 'Kandy', 28],
    ['Kurunegala', 'Kurunegala', 20],
    ['Matara', 'Matara', 8],
    ['Galle', 'Galle', 10],
    ['Jaffna', 'Jaffna', 8],
  ].forEach(([city, dist, cnt]) => {
    for (let i = 0; i < cnt; i++) {
      n++;
      const c = {
        id: `c${n}`,
        name: `${rnd(FN)} ${rnd(LN)}`,
        phone: `0771${String(n).padStart(6, '0')}`,
        city,
        district: dist,
        lang: city === 'Jaffna' ? 'ta' : rnd(['en', 'si']),
        email: '',
        p: 'demo1234',
      };
      s.citizens.push(c);

      for (let j = 0; j < (Math.random() < 0.4 ? 2 : 1); j++) {
        const w = Math.random() < 0.5 ? CB[city] : rnd(Object.keys(PRB));
        const text = rnd(PRB[w]);
        const k = classifyRequest(text, s.depts);
        s.reqs.push({
          id: `r${n}_${j}`,
          cid: c.id,
          city,
          text,
          lang: 'English',
          type: Math.random() < 0.2 ? 'voice' : 'text',
          files: [],
          word: k.word,
          deptId: k.dept.id,
          conf: +k.conf.toFixed(2),
          sent: false,
          eid: null,
          status: 'Pending',
          t: Date.now() - Math.floor(Math.random() * 5e8),
        });
      }
    }
  });

  [
    ['Kandy', 'Open', addDays(5)],
    ['Kurunegala', 'Open', addDays(5)],
    ['Matara', 'Open', addDays(-10)],
    ['Galle', 'Closed', addDays(-60)],
  ].forEach(([city, status, deadline]) => {
    s.campaigns.push({
      id: `k${city}`,
      city,
      district: distOf(city),
      deadline,
      created: Date.now() - 2e8,
      status,
    });
    s.reqs.forEach((r) => {
      if (r.city === city) r.sent = true;
    });
  });

  const makeEvent = (city, date, status) => {
    const rs = s.reqs.filter((r) => r.city === city);
    const ids = [...new Set(rs.map((r) => r.deptId))];
    const ev = {
      id: `e_${city}`,
      city,
      district: distOf(city),
      date,
      start: '09:00',
      end: '15:00',
      venue: `${city} Divisional Secretariat`,
      status,
      by: ids[0],
      created: Date.now() - 1e8,
      noticeAt: Date.now() - 5e7,
      depts: ids.map((id) => {
        const q = rs.filter((r) => r.deptId === id).length;
        const o = Math.max(1, Math.ceil(q / 8));
        return { id, demand: q, officers: o, sinhala: o, tamil: 0, confirm: 'Accepted' };
      }),
    };
    rs.forEach((r) => {
      r.eid = ev.id;
      r.status = status === 'Completed' ? 'Completed' : 'Scheduled';
    });
    s.events.push(ev);
    return ev;
  };

  makeEvent('Matara', nextWorkingDay(16), 'Confirmed');
  const galleEv = makeEvent('Galle', nextWorkingDay(-20), 'Completed');

  s.reqs
    .filter((r) => r.city === 'Galle')
    .slice(0, 6)
    .forEach((r, i) => {
      s.feedback.push({
        id: `f${i}`,
        eid: galleEv.id,
        cid: r.cid,
        rating: 4 + (i % 2),
        comment: rnd([
          'Very helpful, saved us a long trip.',
          'The officers were friendly.',
          'Good service, a little crowded.',
        ]),
        t: Date.now() - 3e7,
      });
    });

  return s;
}

export function loadState() {
  let state = null;
  try {
    state = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    // ignore storage errors
  }
  return state || createSeedState();
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function loadSession() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

export function saveSession(sess) {
  try {
    if (sess) sessionStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}
