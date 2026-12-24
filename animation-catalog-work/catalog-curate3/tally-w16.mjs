// For every row of wave 16: the record lines that name it (not the "Out now" lines), shortened.
import fs from 'node:fs';
const D = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const ids = fs.readFileSync(`${D}/w16-ids.txt`, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);
const lines = fs.readFileSync(`${D}/lead-read-w16.md`, 'utf8').split('\n');
for (const id of ids) {
  const hits = lines.filter((l) => l.includes(id) && !/^- Out now/.test(l));
  console.log(`\n## ${id} (${hits.length})`);
  for (const l of hits) {
    const at = l.indexOf(id);
    const keep = l.length <= 330 ? l : l.slice(0, 150) + ' … ' + l.slice(-175);
    console.log(keep);
  }
}
