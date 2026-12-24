// Near-duplicate scan by text only: summary, tags, knobs and name words of every pattern,
// compared within its category. Prints the densest families and the closest pairs.
import fs from 'node:fs';
const root = '/Users/billyribeiro/clones/animation-catalog';
const cat = JSON.parse(fs.readFileSync(`${root}/catalog.json`, 'utf8'));
const backlog = JSON.parse(fs.readFileSync(`${root}/backlog.json`, 'utf8'));
const wave = new Map();
for (const rows of Object.values(backlog)) for (const r of rows) wave.set(r.id, r.wave);
const STOP = new Set('with that this from into over under while when each their they them then than about across after before behind below above through during within without against between among because where which would should could onto upon along toward towards round around onto onto onto'.split(' '));
const words = (p) => {
  const text = [p.summary, (p.tags || []).join(' '), (p.knobs || []).join(' '), p.id.replace('.', ' ').replace(/-/g, ' ')].join(' ').toLowerCase();
  return new Set(text.match(/[a-z][a-z]{3,}/g).filter((w) => !STOP.has(w)));
};
const byCat = {};
for (const p of cat) (byCat[p.category] ||= []).push({ ...p, w: words(p), wave: wave.get(p.id) });
const THRESH = +(process.argv[2] || 0.42);
let totalPatterns = 0;
for (const [c, ps] of Object.entries(byCat)) {
  const pairs = [];
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    let inter = 0;
    for (const w of ps[i].w) if (ps[j].w.has(w)) inter++;
    const uni = ps[i].w.size + ps[j].w.size - inter;
    const sim = inter / uni;
    if (sim >= THRESH) pairs.push([sim, ps[i], ps[j]]);
  }
  pairs.sort((a, b) => b[0] - a[0]);
  const involved = new Set();
  for (const [, a, b] of pairs) { involved.add(a.id); involved.add(b.id); }
  const bothNew = pairs.filter(([, a, b]) => a.wave === 7 && b.wave === 7).length;
  const oneNew = pairs.filter(([, a, b]) => a.wave === 7 || b.wave === 7).length;
  totalPatterns += involved.size;
  console.log(`\n## ${c}: ${pairs.length} pairs at or above ${THRESH}, ${involved.size} patterns involved (${bothNew} pairs within the newest 100, ${oneNew - bothNew} pairs newest against older)`);
  for (const [s, a, b] of pairs.slice(0, +(process.argv[3] || 14))) console.log(`  ${s.toFixed(2)}  ${a.id}${a.wave === 7 ? ' *' : ''}  <>  ${b.id}${b.wave === 7 ? ' *' : ''}`);
}
console.log(`\npatterns in at least one close pair, all categories: ${totalPatterns} of ${cat.length}`);
