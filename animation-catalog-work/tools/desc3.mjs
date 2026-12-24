// Stage 3: prints the description of patterns on disk, wherever it is kept: new patterns carry
// their brief in pattern.json, the older ones only in catalog.json. Used when ruling on a pair
// raised by briefpairs.mjs or pairrule5.mjs.
//   node desc3.mjs <id> [<id> ...]
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const ids = process.argv.slice(2);
if (!ids.length) {
  console.error('node desc3.mjs <id> [<id> ...]');
  process.exit(2);
}
const catalog = JSON.parse(fs.readFileSync(`${ROOT}/catalog.json`, 'utf8'));
const entries = Array.isArray(catalog) ? catalog : Object.values(catalog).flat().filter((row) => row && typeof row === 'object');
const text = (row) => String(row?.brief ?? row?.description ?? row?.summary ?? '');
for (const id of ids) {
  const file = `${ROOT}/patterns/${id.replace('.', '/')}/pattern.json`;
  const own = fs.existsSync(file) ? text(JSON.parse(fs.readFileSync(file, 'utf8'))) : '';
  const found = entries.filter((row) => [row.id, row.name, `${row.category}.${row.name}`].includes(id));
  const description = own || found.map((row) => text(row)).filter(Boolean).join(' ');
  console.log(description ? `* ${id} — ${description}` : `* ${id} — (no description found)`);
}
