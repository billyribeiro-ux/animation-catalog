// Rewrites the stage 3 memory as a finished stage: the frontmatter is kept except the
// description, the body comes from memory-final-body.md.
//   node memory-final.mjs --dry    prints the sizes, writes nothing
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/.zcode/cli/memories/projects/tympanus-98c67d38ac76bbba/memory/project-stage3-replacement-run.md';
const BODY = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/memory-final-body.md';
const DESCRIPTION = 'description: Stage 3 of the Motion Catalog (766 weak or repeated older patterns replaced by new ones, wave by wave) finished on 2026-12-20; how it ended, where its tooling and records live, the per-wave recipe that worked, the 342 todo backlog rows that are not work left, and what is left to the user';
const dry = process.argv.includes('--dry');
const old = fs.readFileSync(FILE, 'utf8');
const end = old.indexOf('\n---\n', 4);
if (!old.startsWith('---\n') || end < 0) throw new Error('frontmatter not found');
const head = old.slice(0, end).split('\n');
const at = head.findIndex((line) => line.startsWith('description:'));
if (at < 0) throw new Error('no description line');
head[at] = DESCRIPTION;
const body = fs.readFileSync(BODY, 'utf8').trimEnd() + '\n';
if (!body.startsWith('[Current Memory]\n') || !body.includes('\n[Memory History]\n')) throw new Error('body lacks a section');
const out = `${head.join('\n')}\n---\n${body}`;
if (dry) console.log(`dry run: ${out.length} chars (was ${old.length}); frontmatter ${head.length} lines`);
else {
  fs.writeFileSync(FILE, out);
  console.log(`written: ${out.length} chars (was ${old.length})`);
}
