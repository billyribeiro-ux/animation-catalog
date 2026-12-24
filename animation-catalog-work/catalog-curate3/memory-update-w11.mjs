// Wave 11 boundary, 2026-12-18: rewrites the stage 3 memory's description and state paragraph and
// adds the lessons of wave 11. Each marker must occur once.
//   node memory-update-w11.mjs '{"time":"20:41","commit":"abc1234","n11":37,"good":467,"asl":"good|dropped",
//     "gallery":"571 rows play at full size in the gallery, 92 more on a phone-sized card",
//     "remainTotal":"299","remain":"text 62, pointer 51, ...","cards":"three need the viewer at every card size (...) and none only on a phone-sized card"}'
import fs from 'node:fs';

const FILE = `${process.env.HOME}/.zcode/cli/memories/projects/tympanus-98c67d38ac76bbba/memory/project-stage3-replacement-run.md`;
const C = JSON.parse(process.argv[2] || '{}');
for (const key of ['time', 'commit', 'n11', 'good', 'asl', 'gallery', 'remainTotal', 'remain', 'cards']) {
  if (!C[key]) throw new Error(`config lacks ${key}`);
}
const swapped = 394 + Number(C.n11);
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
text = `${text.slice(0, d0)}description: State, recipe and tooling of stage 3 of the Motion Catalog (replacing 766 weak or repeated older patterns with new ones, wave by wave); waves 1 to 11 done (${swapped} swapped; wave 11 closed 2026-12-18 ${C.time} UTC), wave 12 swept and ready to dispatch, ${C.remainTotal} rows left on the retire lists; the loop runs until every retire list is empty${text.slice(d1)}`;

// 2. state paragraph
const aslSentence = C.asl === 'good'
  ? 'One text row, the finger-spelling hands, took three fix rounds for one handshape and passed at the last.'
  : 'One text row, the finger-spelling hands, was dropped after three fix rounds left its N unreadable; its place goes back to the text stock.';
swapSpan(
  '**The loop the user asked for on 2026-12-18',
  '\n\nStage 3 of [[project-animation-pattern-catalog-goal]]',
  `**The loop the user asked for on 2026-12-18 ("continue on a loop until everything is done") runs wave after wave until every retire list is empty, with no check-ins; it stops only at a wave boundary if the allowance runs out.** State at ${C.time} UTC that day: **wave 11 closed ${C.time} UTC** (${C.n11} rows swapped in and as many retired, every one good on both reads, commit \`${C.commit}\` on \`main\`, nothing pushed; \`good3.txt\` ${C.good}; ${C.gallery}). ${aslSentence} Its gl row, \`gl.tufting-gun-yarn-punch\`, is built and good on both reads but **parked** (\`catalog-curate3/parked/\`, noted in \`parked3.txt\`): every id on gl's retire list is retired, so it is the first reserve for any gl row a later read fails, and gl stays at 600. **Wave 12 is swept and ready, not claimed or dispatched** (48 rows in sixteen files: text-25..27, pointer-22..24, scroll-22..24, canvas-13..14, image-13..14, ui-14..15, transition-20; \`vet/w12/w12-final.txt\`, \`w12-ids.txt\`, record \`catalog-curate3/lead-read-w12.md\`; its list was swept against wave 11's rows on disk before dispatch: one twin pair inside the list, and the image row of it was replaced in place by image.perspective-control-verticals-straighten, backup \`vet/w12/backup-w12-final-before-sweep.txt\`; at dispatch run \`node catalog-curate3/w12-build.mjs --claim\` from the work folder). **After wave 11 ${C.remainTotal} rows remain on the retire lists** (${C.remain}, gl 0); after wave 12 about ${Number(C.remainTotal) - 48}. **The stock for every later wave is vetted and swept** (\`vet/w12/final-<category>.txt\`: text 84, pointer 78, scroll 82, canvas 68, image 77, ui 67, transition 26, no gl), taken in file order by \`node tools/wavepick.mjs <wave> <cat>=<n>,...\` from the work folder's \`tools/\` (it skips the rows of the other \`w<N>-final.txt\` files, of waves 10 and 11, and of every \`vet/w<N>-drops*.txt\`, so an idea a sweep dropped is not offered again; copy \`w12-build.mjs\` to \`w<N>-build.mjs\` and set its PLAN to the next free assign numbers, after wave 12: text 28, pointer 25, scroll 25, canvas 15, image 15, ui 16, transition 21). **Authors read \`catalog-curate3/AUTHOR-NOTES.md\` before writing** (twelve notes); add to it what a wave's reads teach. **Servers and watchers:** the gallery on 4174, a second server on 4199 for \`e2e3phone\` (run \`lsof -nP -iTCP:4199 -sTCP:LISTEN\` before \`close-w<N>.sh\` and start \`node tools/serve.mjs 4199\` if nothing listens), four gate watchers; a restart kills them all ([[reference-interrupt-kills-background-work]]). **The weekly reset is Thursdays about 19:36 UTC; the next is 2026-12-25** ([[reference-weekly-token-allowance]]). A stray scratch folder \`vet/w11\` (13 December) sits in \`/Users/billyribeiro/clones/tympanus/\`; it is not work in that folder.`
);

// 3. the lessons of wave 11, set before those of wave 10
const at10 = once('**Lessons of wave 10 (2026-12-18):**');
const lessons = `**Lessons of wave 11 (2026-12-18):** **The notes worked: 28 of 38 rows passed both reads as written** (one in three was untouched in wave 10); nine came back, eight were cured by one round or a second, and one was tuned by me. Card size after the swap: ${C.cards}. **A tune of one line is mine to make** (the wax print's glow, saturation and blob alpha; the duck gallery's eight pre-seeded discs and a 0.05 s plaque; the anchor chain's BIGHT label fading out as the chain comes taut): one re-gate, one read, the second reader. **A page error at card size is read from the \`cardsmoke3\` jsonl (\`problems\` holds \`page error: …\`), not only from the log's FAIL lines:** the fingerprint drew its print with a negative radius in a frame narrower than the platen's padding (a minimum size at the head of the drawing function cures it). **A row changed after its review is read again twice, and that read can fail what two reads had passed:** the fingerprint's last still was the one before it with a few small marks; the fix that made the locked comparisons visible (rings of 110 px, a reference card with leader lines, a verdict stamp) also let the row play at the desktop card size. **\`cardsmoke3\` skips a row already in its result file:** to drive a row again, name a new id file. **A probe's "emptied end frame" can be its own forced click scrolling a stage out of a frame whose copy block has grown (\`catalog-curate3/cardprobe.mjs\` shows the boxes and page errors):** not a defect when no error is raised and the row opens the viewer. **A fixer can be right about its defect and wrong about what it left** (the tableau's flood fix left half the frame empty; the first N fix left an H): read every frame of a fixed row as a first read. **A row can cost more in fixes than an author's file** (the finger-spelling row: 0.40M, 1.73M and 0.43M, and dropped at the last; the mancala row: 0.47M and 1.93M): after two proper rounds, one last tightly specified round or drop it, and keep to that. **A handshape, a letter or a curve that must read true is judged from a zoom of my own** (3x, \`sips -c\` then \`sips -z\`), because a reader may pass it: the N read as an H, and the ink curve a page prints was forty percent deeper than the chain it printed while the reader passed it. **When a category's retire list runs dry, park the built row** (\`node catalog-curate3/park-row.mjs <id>\` moves the folder, drops its report and backlog row) rather than let the category pass 600; a close script's id list then holds only the rows to swap. **\`retire3.mjs --dry\` throws on an empty list and prints nothing after that point:** run it category by category when a list may be empty. **Tool calls sent in one message run at the same time**: a zoom crop written by a Bash call does not exist for a Read in the same message. **A patch chained onto a multi-line expression is built from single-quoted strings and checked with \`node --check\`** (\`wavepick.mjs\` was broken twice by miscounted parentheses in a heredoc template string). **A fixer's staged one-line remedy is applied only after a zoom confirms the defect is in the captured frame** (the icebreaker's wedge was not there). **Costs:** authors 0.5M to 2.1M a file, first readers 0.09M to 0.35M, second readers 0.09M to 0.27M for one to three rows, a pre-build sweep 0.63M.

`;
text = `${text.slice(0, at10)}${lessons}${text.slice(at10)}`;

if (!text.includes('[Current Memory]') || !text.includes('[Memory History]')) throw new Error('layout lost');
fs.writeFileSync(FILE, text);
console.log(`memory updated: ${text.length} chars`);
