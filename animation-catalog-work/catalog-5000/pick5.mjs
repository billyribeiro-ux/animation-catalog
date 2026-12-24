// Pull briefs for given ids out of idea files into "- `id` — brief" lines.
// Usage: node pick5.mjs <cat> <outFile> <id> [<id> ...]
// A pointer id may be given in its two-part form (pointer.craft) while the idea
// files still file it as pointer.kind.craft; it is matched either way.
import fs from 'node:fs';
const [cat, out, ...ids] = process.argv.slice(2);
const files = [`ideas/${cat}.txt`, `namer/${cat}.txt`].filter((f) => fs.existsSync(f));
const lines = files.flatMap((f) => fs.readFileSync(f, 'utf8').split('\n'));
const rows = [];
for (const id of ids) {
  const parts = id.split('.');
  const loose = parts.length === 2 ? `${parts[0]}(\\.[a-z]+)?\\.${parts[1]}` : id.replace(/\./g, '\\.');
  const re = new RegExp('^\\s*-\\s+`?(' + loose + ')`?[\\s|—–-]');
  const line = lines.find((l) => re.test(l));
  if (!line) { console.log('MISSING ' + id); continue; }
  let rest = line.replace(re, '');
  rest = rest.replace(/^\s*[|—–-]\s*/, "");
  if (rest.includes('|')) rest = rest.split('|').map((s) => s.trim()).filter(Boolean).pop();
  rows.push(`- \`${id}\` — ${rest}`);
}
fs.writeFileSync(out, rows.join('\n') + '\n');
console.log(rows.map((r) => r.slice(0, 150)).join('\n'));
