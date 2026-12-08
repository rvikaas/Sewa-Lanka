import { getHoliday } from '../data/holidays';
import { addDays, colomboIso } from './helpers';

export function districtOfCity(districts, city) {
  return Object.keys(districts).find((d) => districts[d].includes(city)) || '';
}

export function ensureCityInDistrict(districts, district, rawName) {
  const all = Object.keys(districts);
  for (const d of all) {
    const found = districts[d].find((c) => c.toLowerCase() === rawName.toLowerCase());
    if (found) return { city: found, district: d, districts };
  }
  const normalized = rawName.replace(/\s+/g, ' ').replace(/\b\w/g, (x) => x.toUpperCase());
  const nextDistricts = {
    ...districts,
    [district]: [...(districts[district] || []), normalized],
  };
  return { city: normalized, district, districts: nextDistricts };
}

export function isDayAvailable(dateStr, neededDeptIds, depts, events, exceptEventId = null) {
  const d = new Date(`${dateStr}T12:00:00+05:30`);
  if (Number.isNaN(d.getTime()) || [0, 6].includes(d.getUTCDay()) || getHoliday(dateStr)) {
    return false;
  }
  return neededDeptIds.every((id) => {
    const dp = depts.find((x) => x.id === id);
    return (
      dp &&
      !(dp.off || []).includes(dateStr) &&
      !events.some(
        (e) =>
          e.id !== exceptEventId &&
          e.status !== 'Completed' &&
          e.date === dateStr &&
          e.depts.some((x) => x.id === id)
      )
    );
  });
}

export function buildPlannedEvents(state, deptId, cities) {
  let plannedCount = 0;
  const skipped = [];
  const nextEvents = [...state.events];
  const nextReqs = state.reqs.map((r) => ({ ...r }));

  cities.forEach((city) => {
    if (nextEvents.some((e) => e.city === city && e.status !== 'Completed')) {
      skipped.push(city);
      return;
    }
    const open = nextReqs.filter((r) => r.city === city && r.sent && !r.eid);
    if (!open.length) return;

    const need = [...new Set(open.map((r) => r.deptId))];
    if (!need.includes(deptId)) need.push(deptId);

    const camp = state.campaigns
      .filter((c) => c.city === city)
      .sort((a, b) => b.created - a.created)[0];

    let dateStr = addDays(14);
    let d = new Date(`${dateStr}T12:00:00+05:30`);
    if (camp && camp.deadline) {
      const [year, month, day] = camp.deadline.split('-').map(Number);
      const deadlineDate = new Date(Date.UTC(year, month - 1, day + 14));
      const deadlineDateStr = colomboIso(deadlineDate);
      const deadlineDay = new Date(`${deadlineDateStr}T12:00:00+05:30`);
      if (deadlineDay > d) {
        d = deadlineDay;
        dateStr = deadlineDateStr;
      }
    }

    for (let i = 0; i < 500 && !isDayAvailable(dateStr, need, state.depts, nextEvents); i++) {
      d = new Date(d.getTime() + 24 * 60 * 60 * 1000);
      dateStr = colomboIso(d);
    }

    const eid = `e${Date.now()}${plannedCount}`;
    const event = {
      id: eid,
      city,
      district: districtOfCity(state.districts, city),
      date: dateStr,
      start: '09:00',
      end: '15:00',
      venue: '',
      status: 'Proposed',
      by: deptId,
      created: Date.now(),
      noticeAt: 0,
      depts: need.map((id) => {
        const rs = open.filter((r) => r.deptId === id);
        const q = rs.length;
        const o = Math.max(1, Math.ceil(q / 8));
        const ta = Math.min(o, Math.ceil(rs.filter((r) => r.lang === 'Tamil').length / 8));
        return {
          id,
          demand: q,
          officers: o,
          sinhala: o - ta,
          tamil: ta,
          confirm: id === deptId ? 'Accepted' : 'Invited',
        };
      }),
    };

    nextEvents.push(event);
    open.forEach((r) => {
      r.eid = eid;
      r.status = 'Scheduled';
    });
    plannedCount++;
  });

  return { plannedCount, skipped, events: nextEvents, reqs: nextReqs };
}
