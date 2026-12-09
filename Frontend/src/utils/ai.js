import { KW3 } from '../data/departments';

/* AI request classification (keyword-based prototype) and demand summary */
const hit = (text, keyword) =>
  /^[a-z ]+$/.test(keyword) ? new RegExp(`\\b${keyword}`).test(text) : text.includes(keyword);

export function classifyRequest(text, depts) {
  const lower = text.toLowerCase();
  let best = null;
  let bestScore = 0;

  KW3.forEach(([word, slug, keywords]) => {
    const score = keywords.filter((k) => hit(lower, k)).length;
    if (score > bestScore) {
      bestScore = score;
      best = { word, slug, score };
    }
  });

  const slug = best ? best.slug : 'admin';
  const dept =
    depts.find((d) => d.id === `d_${slug}` && d.active) ||
    depts.find((d) => d.active) ||
    depts[0];

  return {
    word: best ? best.word : 'General',
    dept,
    conf: Math.min(0.97, 0.68 + 0.1 * (best ? best.score : 0)),
  };
}

export function summarizeDemand(deptId, reqs) {
  const grouped = {};
  reqs
    .filter((r) => r.deptId === deptId && r.sent && !r.eid)
    .forEach((r) => {
      const cityGroup =
        grouped[r.city] || (grouped[r.city] = { city: r.city, cits: new Set(), words: {} });
      cityGroup.cits.add(r.cid);
      cityGroup.words[r.word] = (cityGroup.words[r.word] || 0) + 1;
    });

  return Object.values(grouped)
    .map((c) => ({
      city: c.city,
      n: c.cits.size,
      words: Object.entries(c.words)
        .sort((a, b) => b[1] - a[1])
        .map((x) => x[0]),
    }))
    .sort((a, b) => b.n - a.n);
}
