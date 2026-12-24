// Puts second-round naming ideas into the backlog as wave 60 rows: for each category its word-clean
// ideas first (pick3.mjs's own check against every pattern and backlog row), up to the number
// named, never a flagged one. Run from the work folder after namer5.mjs collect.
//   node merge5.mjs <category>=<most>[,<category>=<most> ...]
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const wanted = process.argv.slice(2).flatMap((arg) => arg.split(',')).filter((part) => part.includes('=')).map((part) => part.split('=')).map(([category, most]) => [category, Number(most)]);
if (!wanted.length) throw new Error('name <category>=<most> pairs, for example text=100,pointer=80');
const run = (tool, args) => execFileSync(process.execPath, [tool, ...args], { encoding: 'utf8' });
for (const [category, most] of wanted) {
  const probe = run(path.join(here, 'pick3.mjs'), [`${category}=0`]);
  const clean = Number((probe.match(/clean (\d+)/) || [])[1]);
  if (!clean) { console.log(`${category}: no clean idea, nothing merged`); continue; }
  const take = Math.min(clean, most);
  run(path.join(here, 'pick3.mjs'), [`${category}=${take}`, '--write']);
  const merged = run(path.join(here, '..', 'catalog-curate3', 'merge.mjs'), [`${category}=${take}`, '60']);
  console.log(`${category}: ${clean} clean ideas, ${take} merged as wave 60 (${take < clean ? `${clean - take} clean left in reserve` : 'no clean idea left in reserve'}); ${merged.trim().split('\n').at(-1).trim()}`);
}
