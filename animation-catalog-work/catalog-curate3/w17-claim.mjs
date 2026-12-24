// Sets the claims of the three replacement rows for the cross-category repeats (wave 17), right
// before their authors are dispatched: a claim goes stale after three hours.
//   node w17-claim.mjs
import fs from 'node:fs';
const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const claimsFile = `${ROOT}/reports/claims.json`;
const claims = fs.existsSync(claimsFile) ? JSON.parse(fs.readFileSync(claimsFile, 'utf8')) : {};
const rows = fs.readFileSync(`${DIR}/w17-ids.txt`, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);
if (rows.length !== 3) throw new Error(`expected 3 rows, read ${rows.length}`);
const now = Date.now();
for (const id of rows) claims[id] = now;
fs.writeFileSync(claimsFile, JSON.stringify(claims, null, 2) + '\n');
console.log(`claims set for ${rows.length} rows at ${new Date(now).toISOString()}`);
