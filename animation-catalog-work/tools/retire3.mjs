// Stage 3: retires written patterns to make room for their replacements. For each id it removes
// the pattern folder, its backlog row and its gate report, then rebuilds the catalog. Use it only
// for as many ids of a category as have a replacement that passed the gate and the review by eye.
//   node retire3.mjs <category>=<count>[,<category>=<count> ...] [--dry]
// Takes the first <count> ids of the category's retire list (retire3-<category>.txt, written by
// agree3.mjs --firm) that are still on disk, in the order of the file. Refuses to take a category
// below 600 patterns on disk, to take an id named in exempt3.txt, or an id that is not on that
// list. Every retirement is appended to retired3.txt next to the retire lists.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const KEEP = 600;
const args = process.argv.slice(2);
const dry = args.includes('--dry');
const wanted = args.filter((arg) => !arg.startsWith('--')).flatMap((arg) => arg.split(',')).filter((part) => part.includes('=')).map((part) => part.split('=')).map(([category, count]) => [category, Number(count)]);
if (!wanted.length) throw new Error('name <category>=<count> pairs, for example gl=6,transition=3');
const exempt = new Set(fs.existsSync(`${WORK}/exempt3.txt`) ? fs.readFileSync(`${WORK}/exempt3.txt`, 'utf8').split('\n').map((id) => id.trim()).filter(Boolean) : []);
const backlogFile = `${ROOT}/backlog.json`;
const backlog = JSON.parse(fs.readFileSync(backlogFile, 'utf8'));
const onDisk = (category) => fs.readdirSync(`${ROOT}/patterns/${category}`, { withFileTypes: true }).filter((entry) => entry.isDirectory() && fs.existsSync(`${ROOT}/patterns/${category}/${entry.name}/pattern.json`)).map((entry) => `${category}.${entry.name}`);
const retired = [];
for (const [category, count] of wanted) {
  const listFile = `${WORK}/retire3-${category}.txt`;
  if (!fs.existsSync(listFile)) throw new Error(`no retire list for ${category}: ${listFile}`);
  const listed = fs.readFileSync(listFile, 'utf8').split('\n').map((id) => id.trim()).filter(Boolean);
  const disk = onDisk(category);
  const take = listed.filter((id) => disk.includes(id) && !exempt.has(id)).slice(0, count);
  if (!Number.isInteger(count) || count < 1) throw new Error(`${category}: count must be a whole number above zero, got ${count}`);
  if (take.length < count) throw new Error(`${category}: asked to retire ${count}, but only ${take.length} of its list are on disk and not exempt`);
  if (disk.length - take.length < KEEP) throw new Error(`${category}: ${disk.length} patterns on disk; retiring ${take.length} would take it below ${KEEP}`);
  for (const id of take) {
    backlog[category] = backlog[category].filter((row) => row.id !== id);
    retired.push(`${category}:${id}`);
    if (dry) continue;
    fs.rmSync(path.join(ROOT, 'patterns', ...id.split('.')), { recursive: true });
    const report = `${ROOT}/reports/${id}.json`;
    if (fs.existsSync(report)) fs.rmSync(report);
  }
  console.log(`${category}: ${disk.length} on disk, retiring ${take.length} -> ${disk.length - take.length}${dry ? ' (dry run, nothing removed)' : ''}`);
}
console.log(retired.map((entry) => entry.split(':')[1]).join(' '));
if (!dry) {
  fs.writeFileSync(backlogFile, JSON.stringify(backlog, null, 2) + '\n');
  fs.appendFileSync(`${WORK}/retired3.txt`, `${new Date().toISOString()} ${retired.join(' ')}\n`);
  const build = execFileSync(process.execPath, ['tools/build.mjs', '--strict'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  console.log(build.split('\n').filter(Boolean).slice(-5).join('\n'));
  console.log(execFileSync(process.execPath, ['tools/health.mjs'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).split('\n').slice(0, 2).join('\n'));
}
