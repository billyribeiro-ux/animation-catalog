// Writes, per category: the summaries of all its patterns, the ids of the newest 100 (backlog wave 7),
// and the close pairs found by text similarity (see dupes.mjs).
import fs from 'node:fs';
const root = '/Users/billyribeiro/clones/animation-catalog';
const out = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate';
const cat = JSON.parse(fs.readFileSync(`${root}/catalog.json`, 'utf8'));
const backlog = JSON.parse(fs.readFileSync(`${root}/backlog.json`, 'utf8'));
const wave = new Map();
for (const rows of Object.values(backlog)) for (const r of rows) wave.set(r.id, r.wave);
const STOP = new Set('with that this from into over under while when each their they them then than about across after before behind below above through during within without against between among because where which would should could onto upon along toward towards round around'.split(' '));
const words = (p) => {
  const text = [p.summary, (p.tags || []).join(' '), (p.knobs || []).join(' '), p.id.replace('.', ' ').replace(/-/g, ' ')].join(' ').toLowerCase();
  return new Set(text.match(/[a-z][a-z]{3,}/g).filter((w) => !STOP.has(w)));
};
const byCat = {};
for (const p of cat) (byCat[p.category] ||= []).push({ ...p, w: words(p), wave: wave.get(p.id) });
const THRESH = 0.3;
for (const [c, ps] of Object.entries(byCat)) {
  fs.writeFileSync(`${out}/summaries-${c}.txt`, ps.map((p) => `${p.id} — ${p.summary}`).join('\n') + '\n');
  const newest = ps.filter((p) => p.wave === 7).map((p) => p.id);
  fs.writeFileSync(`${out}/newest-${c}.txt`, newest.join(' ') + '\n');
  const pairs = [];
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    let inter = 0;
    for (const w of ps[i].w) if (ps[j].w.has(w)) inter++;
    const sim = inter / (ps[i].w.size + ps[j].w.size - inter);
    if (sim >= THRESH) pairs.push([sim, ps[i].id, ps[j].id]);
  }
  pairs.sort((a, b) => b[0] - a[0]);
  fs.writeFileSync(`${out}/pairs-${c}.txt`, pairs.map(([s, a, b]) => `${s.toFixed(2)} ${a} ${b}`).join('\n') + '\n');
  const ids = [...new Set(pairs.flatMap(([, a, b]) => [a, b]))];
  fs.writeFileSync(`${out}/pairs-ids-${c}.txt`, ids.join(' ') + '\n');
  console.log(c.padEnd(11), 'summaries', ps.length, ' newest', newest.length, ' pairs', pairs.length, ' ids', ids.length);
}
