// The three replacements for the cross-category repeats (wave 17): one paragraph in the README's
// Status section after the sixteenth wave's. The anchor must occur exactly once.
//   node readme-w17.mjs --dry "$(cat readme-w17.json)"   checks the anchor, writes nothing
//   node readme-w17.mjs "$(cat readme-w17.json)"          edits the README
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/README.md';
const args = process.argv.slice(2);
const dry = args[0] === '--dry';
const C = JSON.parse((dry ? args[1] : args[0]) || '{}');
if (!C.paragraph) throw new Error('config lacks paragraph');
let text = fs.readFileSync(FILE, 'utf8');
const anchor = "own rows found no repeat. The notes the authors read before\nwriting grew by eleven from this wave's reads.\n";
const hits = text.split(anchor).length - 1;
if (hits !== 1) throw new Error(`${hits} hits for the anchor`);
if (dry) {
  console.log('dry run: the match is unique; nothing written');
} else {
  text = text.replace(anchor, () => `${anchor}${C.paragraph.trim()}\n`);
  fs.writeFileSync(FILE, text);
  console.log('README Status edited: one place');
}
