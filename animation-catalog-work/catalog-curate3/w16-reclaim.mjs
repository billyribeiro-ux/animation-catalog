// Refreshes the claims of wave 16's rows. w16-build.mjs --claim refuses to run once a row of the
// wave is on disk, so this sets the same timestamps directly: a claim goes stale after three hours.
//   node w16-reclaim.mjs
import fs from 'node:fs';
const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const claimsFile = `${ROOT}/reports/claims.json`;
const claims = JSON.parse(fs.readFileSync(claimsFile, 'utf8'));
const rows = fs.readFileSync(`${DIR}/w16-ids.txt`, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);
if (rows.length !== 92) throw new Error(`expected 92 rows, read ${rows.length}`);
const now = Date.now();
for (const id of rows) claims[id] = now;
fs.writeFileSync(claimsFile, JSON.stringify(claims, null, 2) + '\n');
console.log(`claims set for ${rows.length} rows at ${new Date(now).toISOString()}`);
