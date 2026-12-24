// Candidate files for vetting all remaining stage 3 stock at once. For each category, every free
// wave-60 row of the backlog in array order (no pattern on disk, not in any assign file, not
// dropped), written as `- `id` — brief` lines in chunks of at most <chunk> rows:
// vet/w<wave>/cands-<category>-<n>.txt. Read-only for the catalog.
// Run from the work folder:   node tools/stock12.mjs [wave=12] [chunk=28] [cats=text,pointer,...] [recut=1]
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const args = Object.fromEntries(process.argv.slice(2).map((part) => part.split('=')));
const WAVE = Number(args.wave ?? 12);
const CHUNK = Number(args.chunk ?? 28);
const CATS = (args.cats ?? 'text,pointer,scroll,canvas,image,ui,transition,gl').split(',');
const OUT = `${DIR}/vet/w${WAVE}`;
fs.mkdirSync(OUT, { recursive: true });
const lines = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);
const assigned = new Set(fs.readdirSync(`${DIR}/assign`).filter((f) => f.endsWith('.txt')).flatMap((f) => lines(`${DIR}/assign/${f}`).map((l) => l.split('`')[1] || '')));
const dropped = new Set(['dropped3.txt', 'dropped-ideas3.txt'].flatMap((f) => lines(`${DIR}/${f}`).map((l) => l.split(/\s+/)[1]).filter(Boolean)));
const backlog = JSON.parse(fs.readFileSync(`${ROOT}/backlog.json`, 'utf8'));

const existing = fs.readdirSync(OUT).filter((f) => /^cands-[a-z]+-\d+\.txt$/.test(f));
// Rows already cut into candidate files of this wave stay where they are: their vetting and sweep
// files refer to those chunks. New rows are cut after them; pass recut=1 to cut everything afresh.
const lastChunk = (cat) => Math.max(0, ...existing.map((f) => Number((f.match(new RegExp(`^cands-${cat}-(\\d+)\\.txt$`)) || [])[1] || 0)));
const cut = args.recut ? new Set() : new Set(existing.flatMap((f) => lines(`${OUT}/${f}`).map((l) => l.split('`')[1] || '')));

for (const cat of CATS) {
  const free = (backlog[cat] || []).filter((row) => row.wave === 60 && row.id.startsWith(`${cat}.`) && row.id.split('.').length === 2 && !assigned.has(row.id) && !dropped.has(row.id) && !cut.has(row.id) && !fs.existsSync(`${ROOT}/patterns/${cat}/${row.id.split('.')[1]}/pattern.json`));
  const files = [];
  const first = args.recut ? 1 : lastChunk(cat) + 1;
  for (let at = 0; at < free.length; at += CHUNK) {
    const name = `cands-${cat}-${first + files.length}.txt`;
    fs.writeFileSync(`${OUT}/${name}`, `${free.slice(at, at + CHUNK).map((row) => `- \`${row.id}\` — ${row.brief}`).join('\n')}\n`);
    files.push(`${name} ${Math.min(CHUNK, free.length - at)}`);
  }
  console.log(`${cat}: free ${free.length}; ${files.length ? files.join(', ') : 'no candidates'}`);
}
