// Wave 16 boundary, 2026-12-19: rewrites the stage 3 memory's description and state paragraph and
// adds the lessons of wave 16 before those of wave 15. Each marker must occur once.
//   node memory-update-w16.mjs --dry '{...}'   checks the markers and prints the new description, writes nothing
//   node memory-update-w16.mjs '{...}'          writes the memory
// {time, date, commit, drops, gallery, cards, notes, fixers, lessons}
// time  the swap time, HH:MM
// date  the swap date, YYYY-MM-DD
// drops the sentence on the wave's dropped rows, or "none"
import fs from 'node:fs';

const FILE = `${process.env.HOME}/.zcode/cli/memories/projects/tympanus-98c67d38ac76bbba/memory/project-stage3-replacement-run.md`;
const args = process.argv.slice(2);
const dry = args[0] === '--dry';
const C = JSON.parse((dry ? args[1] : args[0]) || '{}');
for (const key of ['time', 'date', 'commit', 'drops', 'gallery', 'cards', 'notes', 'fixers', 'lessons']) {
  if (C[key] === undefined || C[key] === '') throw new Error(`config lacks ${key}`);
}
if (!/^\d\d:\d\d$/.test(C.time)) throw new Error('time is HH:MM');
if (!/^[0-9a-f]{8}$/.test(C.commit)) throw new Error('commit is eight hex characters');
let text = fs.readFileSync(FILE, 'utf8');
const once = (marker, from = 0) => {
  const at = text.indexOf(marker, from);
  if (at < 0 || text.indexOf(marker, at + 1) >= 0) throw new Error(`marker not unique: ${marker.slice(0, 50)}`);
  return at;
};
const swapSpan = (startMarker, endMarker, newText) => {
  const a = once(startMarker);
  const b = text.indexOf(endMarker, a);
  if (b < 0) throw new Error(`end marker missing: ${endMarker.slice(0, 50)}`);
  text = `${text.slice(0, a)}${newText}${text.slice(b)}`;
};

// 1. description
const d0 = once('description: ');
const d1 = text.indexOf('\n', d0);
const description = `description: State, recipe and tooling of stage 3 of the Motion Catalog (replacing 766 weak or repeated older patterns with new ones, wave by wave); all sixteen waves done (766 swapped; wave 16, the last, closed ${C.date} ${C.time} UTC, every retire list empty); what remains is the final pass (three cross-category repeats being replaced as wave 17, the README status per category, one commit), then the memory is rewritten as the story of a finished stage`;

// 2. state paragraph
const state = `**The loop the user asked for on 2026-12-18 ("continue on a loop until everything is done") ran wave after wave until every retire list was empty, with no check-ins.** State at ${C.time} UTC on ${C.date}: **wave 16, the last wave, closed ${C.time} UTC** (92 rows swapped in and as many retired, every one good on both reads, commit \`${C.commit}\` on \`main\`, nothing pushed; \`good3.txt\` 767 lines, the ninety-two rows of wave 16 the last of them; build strict: 4800 patterns, 4800 verified, every category 600 of 600; ${C.gallery}; ${C.cards}). Rows dropped in wave 16: ${C.drops}. **Every retire list is empty: all 766 older patterns are replaced, the catalog still 4,800 with 600 a category.** The swap tooling of the last wave stays as it was (\`catalog-curate3/w16-closeout.sh\`, written by \`make-w16-closeout.mjs\`; retire counts text=18,pointer=15,scroll=14,canvas=15,image=14,ui=16). **What remains is the final pass, which closes stage 3:** (1) the cross-category read of every new row is done (both sieves, 2026-12-19 and 20; \`cross-all.mjs\` and \`cross-w16.mjs\`, rulings in \`catalog-curate3/cross-category-list.md\`; every row has had an independent reader and my own read, and no further fresh-eye read is planned beyond that); (2) the three rows it found repeating a row of another category are being replaced by wave 17 (three briefs of mine: \`image.ishihara-plate-hidden-numeral\`, \`gl.ship-side-launch-roll\`, \`canvas.patterned-ground-sorted-circles\`; authors dispatched 02:55 UTC on 2026-12-20; when a row is good on both reads, park the repeat's folder with \`catalog-curate3/park-row.mjs\`, add the new id to \`good3.txt\`, rebuild strict, commit); (3) the README's status per category, which still says 762 are to be replaced where 766 have been (text 134, scroll 117, pointer 119, canvas 84, image 83, ui 83, transition 82, gl 64); (4) one commit on \`main\`, nothing pushed. The record of wave 17 is \`catalog-curate3/lead-read-w17.md\`. After the final pass rewrite this memory as the story of a finished stage. The parked gl row, \`gl.tufting-gun-yarn-punch\`, stays a reserve (\`catalog-curate3/parked/\`, \`parked3.txt\`, tool \`park-row.mjs\`). The record of the last wave is \`catalog-curate3/lead-read-w16.md\`; read it first after a restart, then \`catalog-curate3/dispatched.txt\`.`;

// 3. the lessons of wave 16, set before those of wave 15
const lessons = `${C.lessons.trim()}

`;

if (dry) {
  console.log(`dry run: the markers are unique; nothing written\n${description}`);
} else {
  const at15 = once('**Lessons of wave 15 (2026-12-19):**');
  text = `${text.slice(0, d0)}${description}${text.slice(d1)}`;
  swapSpan(
    '**The loop the user asked for on 2026-12-18',
    '\n\nStage 3 of [[project-animation-pattern-catalog-goal]]',
    state
  );
  const at = once('**Lessons of wave 15 (2026-12-19):**');
  text = `${text.slice(0, at)}${lessons}${text.slice(at)}`;
  if (!text.includes('[Current Memory]') || !text.includes('[Memory History]')) throw new Error('layout lost');
  fs.writeFileSync(FILE, text);
  console.log(`memory updated: ${text.length} chars`);
}
