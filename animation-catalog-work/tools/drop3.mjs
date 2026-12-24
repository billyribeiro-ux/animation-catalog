// Stage 3: drops a NEW pattern (a wave 60 row) that will not go into the catalog, for example
// because it repeats another new pattern. Removes its folder, its gate report, its backlog row
// and its claim, and records the drop with the reason. Read-only for everything else; it does not
// rebuild the catalog (the swap does).
//   node drop3.mjs <id> -- "<reason>"
// Refuses an id that is not a wave 60 row of backlog.json, so a pattern of the catalog can never be
// dropped by mistake. Every drop is appended to dropped3.txt next to the stage 3 work files.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const args = process.argv.slice(2);
const reasonAt = args.indexOf('--');
const [id] = args.slice(0, reasonAt === -1 ? undefined : reasonAt);
const reason = args.slice(reasonAt + 1).join(' ').trim();
if (!id || !reason) throw new Error('usage: node drop3.mjs <id> -- "<reason>"');
const category = id.slice(0, id.indexOf('.'));
const backlogFile = `${ROOT}/backlog.json`;
const backlog = JSON.parse(fs.readFileSync(backlogFile, 'utf8'));
const rows = backlog[category] ?? [];
const row = rows.find((entry) => entry.id === id);
if (!row || row.wave !== 60) throw new Error(`${id} is not a wave 60 row of backlog.json (found: ${row ? `wave ${row.wave}` : 'nothing'}); only new patterns can be dropped`);
const folder = path.join(ROOT, 'patterns', ...id.split('.'));
const report = `${ROOT}/reports/${id}.json`;
console.log(`${id}: folder ${fs.existsSync(folder) ? 'removed' : 'absent'}, report ${fs.existsSync(report) ? 'removed' : 'absent'}, backlog row removed`);
fs.rmSync(folder, { recursive: true, force: true });
fs.rmSync(report, { force: true });
backlog[category] = rows.filter((entry) => entry.id !== id);
fs.writeFileSync(backlogFile, JSON.stringify(backlog, null, 2) + '\n');
const claimsFile = `${ROOT}/reports/claims.json`;
if (fs.existsSync(claimsFile)) {
  const claims = JSON.parse(fs.readFileSync(claimsFile, 'utf8'));
  // Claims are an object keyed by id, or a list of objects with an id: drop the entry in either shape.
  const next = Array.isArray(claims) ? claims.filter((claim) => (claim?.id ?? claim) !== id) : Object.fromEntries(Object.entries(claims).filter(([key]) => key !== id));
  fs.writeFileSync(claimsFile, JSON.stringify(next, null, 2) + '\n');
}
fs.appendFileSync(`${WORK}/dropped3.txt`, `${new Date().toISOString()} ${id} ${reason}\n`);
