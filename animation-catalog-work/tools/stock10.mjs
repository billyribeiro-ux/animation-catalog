// Candidate files for vetting a wave's stock. For each category, the first free wave-60 rows of the
// backlog in array order (no pattern on disk, not in any assign file, not dropped), up to twice the
// need or all of them, written as `- `id` — brief` lines. Read-only for the catalog.
// Run from the work folder:   node tools/stock10.mjs text=7,pointer=7,... [wave=10]
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const [plan = '', waveArg = 'wave=10'] = process.argv.slice(2);
const WAVE = Number((waveArg.match(/\d+/) || ['10'])[0]);
const OUT = `${DIR}/vet/w${WAVE}`;
fs.mkdirSync(OUT, { recursive: true });
const lines = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);
const assigned = new Set(fs.readdirSync(`${DIR}/assign`).filter((f) => f.endsWith('.txt')).flatMap((f) => lines(`${DIR}/assign/${f}`).map((l) => l.split('`')[1] || '')));
const dropped = new Set(['dropped3.txt', 'dropped-ideas3.txt'].flatMap((f) => lines(`${DIR}/${f}`).map((l) => l.split(/\s+/)[1]).filter(Boolean)));
const backlog = JSON.parse(fs.readFileSync(`${ROOT}/backlog.json`, 'utf8'));

for (const part of plan.split(',')) {
  const [cat, n] = part.split('=');
  const need = Number(n);
  const rows = backlog[cat] || [];
  const free = rows.filter((r) => r.wave === 60 && r.id.startsWith(`${cat}.`) && r.id.split('.').length === 2 && !assigned.has(r.id) && !dropped.has(r.id) && !fs.existsSync(`${ROOT}/patterns/${cat}/${r.id.split('.')[1]}/pattern.json`));
  const take = free.slice(0, Math.min(free.length, need * 2));
  fs.writeFileSync(`${OUT}/cands-${cat}.txt`, take.map((r) => `- \`${r.id}\` — ${r.brief}`).join('\n') + (take.length ? '\n' : ''));
  console.log(`${cat}: need ${need}, free ${free.length}, candidates ${take.length}`);
}
