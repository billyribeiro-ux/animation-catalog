// frontpass: one pass of the brief check over the older stock at the front of the backlog (rows
// merged when stage 3 began, which the queue hands out before anything merged since, and which
// was vetted against the catalog as it was then). Takes, for each category, the first rows that
// have no pattern, are not in the wave's id list and were never vetted (not in front-vetted.txt
// and not dropped), writes their briefs to front-<category>.txt, runs briefpairs over them and
// prints only what needs a ruling: each candidate raised against a pattern on disk with both
// texts, each rare name word it shares with a pattern of its own category, and pairs among the
// candidates. After the ruling, append the kept ids (the candidates of front-last.txt minus the
// dropped ones) to front-vetted.txt, so the next pass never reads them again.
// Read-only for the catalog. Run from the work folder.
//   node tools/frontpass.mjs <category>=<count>[,<category>=<count>...] [min=0.28] [top=4]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const [specArg, minArg, topArg] = process.argv.slice(2);
if (!specArg) throw new Error('name <category>=<count>,...');
const min = minArg ?? '0.28';
const top = topArg ?? '4';
const read = (name) => (fs.existsSync(path.join(WORK, name)) ? fs.readFileSync(path.join(WORK, name), 'utf8').split('\n').map((line) => line.trim()).filter(Boolean) : []);
const skip = new Set([...read('w7-ids.txt'), ...read('front-vetted.txt'), ...read('dropped3.txt').map((line) => line.split(/\s+/)[1])]);
const backlog = JSON.parse(fs.readFileSync(path.join(ROOT, 'backlog.json'), 'utf8'));
const files = [];
const candidates = [];
for (const part of specArg.split(',')) {
  const [category, countText] = part.split('=');
  const count = Number(countText);
  const rows = (backlog[category] ?? []).filter((row) => !skip.has(row.id) && !fs.existsSync(path.join(ROOT, 'patterns', category, row.id.split('.')[1], 'pattern.json'))).slice(0, count);
  if (!rows.length) { console.log(`${category}: nothing left to vet`); continue; }
  const file = `front-${category}.txt`;
  fs.writeFileSync(path.join(WORK, file), rows.map((row) => `- \`${row.id}\` — ${row.brief}`).join('\n') + '\n');
  files.push(file);
  candidates.push(...rows.map((row) => row.id));
  const left = (backlog[category] ?? []).filter((row) => !skip.has(row.id) && !fs.existsSync(path.join(ROOT, 'patterns', category, row.id.split('.')[1], 'pattern.json'))).length - rows.length;
  console.log(`${category}: ${rows.length} read (${rows.map((row) => row.id.split('.')[1]).join(', ')}); about ${left} unvetted after them`);
}
if (!files.length) process.exit(0);
fs.writeFileSync(path.join(WORK, 'front-last.txt'), candidates.join('\n') + '\n');
const out = execFileSync('node', [path.join(WORK, '..', 'tools', 'briefpairs.mjs'), files.join(','), min, top], { encoding: 'utf8', cwd: WORK, maxBuffer: 64 * 1024 * 1024 });
fs.writeFileSync(path.join(WORK, 'briefpairs-last.txt'), out);
const lines = out.split('\n');
let current = '';
const raised = [];
const names = [];
for (let at = 0; at < lines.length; at++) {
  const line = lines[at];
  if (/^[a-z]+\.[a-z0-9-]+\s/.test(line)) current = line.split(/\s+/)[0];
  const word = line.match(/^    name word "([^"]+)" also in: (.*)$/);
  if (word) {
    const category = `${current.split('.')[0]}.`;
    const same = word[2].split(', ').filter((id) => id.startsWith(category));
    if (same.length) names.push(`${current}  "${word[1]}"  ${same.join(', ')}`);
  }
  const score = line.match(/^    ([0-9]\.[0-9]{2}) ([a-z]+\.[a-z0-9-]+)$/);
  if (score) raised.push(`${current}  ${score[2]}  ${score[1]}\n      brief:   ${(lines[at + 1] ?? '').replace(/^      brief:   /, '').slice(0, 250)}\n      on disk: ${(lines[at + 2] ?? '').replace(/^      on disk: /, '').slice(0, 250)}`);
}
const among = lines.findIndex((line) => line.startsWith('pairs among'));
console.log(`== ${candidates.length} candidates; raised against a pattern on disk: ${raised.length}`);
raised.forEach((entry) => console.log(entry));
console.log(`== a rare name word shared with a pattern of the same category: ${names.length}`);
names.forEach((entry) => console.log(entry));
console.log(lines.slice(among, among + 40).join('\n'));
