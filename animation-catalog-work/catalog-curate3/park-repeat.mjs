// Parks a pattern of the catalog that the cross-category check found repeating a row of another
// category, once its replacement is good on both reads: the folder goes to parked/<id>, its gate
// report and claim go, its backlog row goes if it has one, it leaves good3.txt, and the line is
// logged in parked3.txt. Nothing else is touched; the swap's build makes the gallery follow.
//   node park-repeat.mjs <category>.<name> -- "<the row it repeats>"
import fs from 'node:fs';
import path from 'node:path';
const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const args = process.argv.slice(2);
const at = args.indexOf('--');
const id = args[0];
const reason = args.slice(at + 1).join(' ').trim();
if (!id || !/^[a-z]+\.[a-z0-9-]+$/.test(id) || !reason) throw new Error('usage: node park-repeat.mjs <category>.<name> -- "<the row it repeats>"');
const from = path.join(ROOT, 'patterns', ...id.split('.'));
const to = path.join(WORK, 'parked', id);
if (!fs.existsSync(from)) throw new Error(`not on disk: ${from}`);
if (fs.existsSync(to)) throw new Error(`already parked: ${to}`);
fs.mkdirSync(path.dirname(to), { recursive: true });
fs.renameSync(from, to);
const report = path.join(ROOT, 'reports', `${id}.json`);
if (fs.existsSync(report)) fs.rmSync(report);
const [category] = id.split('.');
const backlogFile = path.join(ROOT, 'backlog.json');
const backlog = JSON.parse(fs.readFileSync(backlogFile, 'utf8'));
const before = backlog[category]?.length ?? 0;
let backlogNote = 'none';
if (before && backlog[category].some((row) => row.id === id)) {
  backlog[category] = backlog[category].filter((row) => row.id !== id);
  fs.writeFileSync(backlogFile, `${JSON.stringify(backlog, null, 2)}\n`);
  backlogNote = 'removed';
}
const goodFile = `${WORK}/good3.txt`;
const good = fs.readFileSync(goodFile, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);
const kept = good.filter((row) => row !== id);
if (kept.length !== good.length) fs.writeFileSync(goodFile, `${kept.join('\n')}\n`);
const claimsFile = path.join(ROOT, 'reports', 'claims.json');
if (fs.existsSync(claimsFile)) {
  const claims = JSON.parse(fs.readFileSync(claimsFile, 'utf8'));
  if (id in claims) {
    delete claims[id];
    fs.writeFileSync(claimsFile, `${JSON.stringify(claims, null, 2)}\n`);
  }
}
fs.appendFileSync(`${WORK}/parked3.txt`, `${new Date().toISOString()} ${id} parked/${id} repeat of ${reason}\n`);
console.log(`parked ${id}: folder moved, report removed, backlog row ${backlogNote}, good3 ${good.length} -> ${kept.length}; it repeats ${reason}`);
