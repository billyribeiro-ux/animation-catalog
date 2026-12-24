// Stage 3 (strength review of the older 500 of every category). Writes, per category:
//   older-<cat>.txt            the 500 ids not built in the two newest waves (7 and 8)
//   older-<cat>-<n>.txt        five slices of 100 ids for the strength judges
//   summaries-<cat>.txt        every pattern's id and summary (600 lines)
//   pairs3-<cat>.txt           close pairs among the older 500 by text similarity: `<sim> <A> <B>`
//   pairs3-ids-<cat>.txt       the distinct ids of those pairs
//   cross3-<cat>.txt           close pairs between an older and a newest pattern (information)
import fs from 'node:fs';
const root = '/Users/billyribeiro/clones/animation-catalog';
const out = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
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
const sim = (a, b) => { let inter = 0; for (const w of a.w) if (b.w.has(w)) inter++; return inter / (a.w.size + b.w.size - inter); };
const THRESH = 0.3;
const total = { older: 0, pairs: 0, ids: 0, cross: 0 };
for (const [c, ps] of Object.entries(byCat)) {
  fs.writeFileSync(`${out}/summaries-${c}.txt`, ps.map((p) => `${p.id} — ${p.summary}`).join('\n') + '\n');
  const older = ps.filter((p) => p.wave !== 7 && p.wave !== 8);
  const newest = ps.filter((p) => p.wave === 7 || p.wave === 8);
  fs.writeFileSync(`${out}/older-${c}.txt`, older.map((p) => p.id).join(' ') + '\n');
  older.forEach((p, i) => { if (i % 100 === 0) fs.writeFileSync(`${out}/older-${c}-${i / 100 + 1}.txt`, older.slice(i, i + 100).map((q) => q.id).join(' ') + '\n'); });
  const pairs = [];
  for (let i = 0; i < older.length; i++) for (let j = i + 1; j < older.length; j++) { const s = sim(older[i], older[j]); if (s >= THRESH) pairs.push([s, older[i].id, older[j].id]); }
  pairs.sort((a, b) => b[0] - a[0]);
  fs.writeFileSync(`${out}/pairs3-${c}.txt`, pairs.map(([s, a, b]) => `${s.toFixed(2)} ${a} ${b}`).join('\n') + '\n');
  const ids = [...new Set(pairs.flatMap(([, a, b]) => [a, b]))];
  fs.writeFileSync(`${out}/pairs3-ids-${c}.txt`, ids.join(' ') + '\n');
  const cross = [];
  for (const a of older) for (const b of newest) { const s = sim(a, b); if (s >= THRESH) cross.push([s, a.id, b.id]); }
  cross.sort((a, b) => b[0] - a[0]);
  fs.writeFileSync(`${out}/cross3-${c}.txt`, cross.map(([s, a, b]) => `${s.toFixed(2)} ${a} ${b}`).join('\n') + '\n');
  const at = (t) => pairs.filter(([s]) => s >= t).length;
  total.older += older.length; total.pairs += pairs.length; total.ids += ids.length; total.cross += cross.length;
  console.log(`${c.padEnd(11)} older ${older.length}  newest ${newest.length} | pairs >=0.30: ${pairs.length} (>=0.35: ${at(0.35)}, >=0.42: ${at(0.42)}) on ${ids.length} ids | older-against-newest pairs: ${cross.length}`);
}
console.log(`total older ${total.older}, pairs ${total.pairs} on ${total.ids} ids, cross ${total.cross}`);
