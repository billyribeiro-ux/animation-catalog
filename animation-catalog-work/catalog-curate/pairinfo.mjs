// Prints the summary of each id given.
import fs from 'node:fs';
for (const id of process.argv.slice(2)) {
  try {
    const pattern = JSON.parse(fs.readFileSync(`/Users/billyribeiro/clones/animation-catalog/patterns/${id.replace('.', '/')}/pattern.json`, 'utf8'));
    console.log(`${id} [${pattern.interaction ?? 'scroll'}]\n   ${pattern.summary}`);
  } catch {
    console.log(`${id}: no pattern.json`);
  }
}
