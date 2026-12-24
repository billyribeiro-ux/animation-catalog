// Wave 12 boundary, 2026-12-18: rewrites the stage 3 memory's description and state paragraph,
// drops the interim wave 11 note and adds the lessons of wave 12. Each marker must occur once.
//   node memory-update-w12.mjs '{"time":"HH:MM","commit":"abc1234","n12":48,"good":479,
//     "gallery":"N rows play at full size in the gallery, M more on a phone-sized card",
//     "drops":"none"|"One pointer row, the dolly, was dropped after ...",
//     "remainTotal":"288","remain":"text 58, pointer 49, ...","cards":"N need the viewer at ...",
//     "w13":"51 rows in seventeen files: text-28..30, ..."}'
import fs from 'node:fs';

const FILE = `${process.env.HOME}/.zcode/cli/memories/projects/tympanus-98c67d38ac76bbba/memory/project-stage3-replacement-run.md`;
const C = JSON.parse(process.argv[2] || '{}');
for (const key of ['time', 'commit', 'n12', 'good', 'gallery', 'drops', 'remainTotal', 'remain', 'cards', 'w13']) {
  if (!C[key]) throw new Error(`config lacks ${key}`);
}
const swapped = 430 + Number(C.n12);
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
text = `${text.slice(0, d0)}description: State, recipe and tooling of stage 3 of the Motion Catalog (replacing 766 weak or repeated older patterns with new ones, wave by wave); waves 1 to 12 done (${swapped} swapped; wave 12 closed 2026-12-19 ${C.time} UTC), wave 13 swept and ready to dispatch, ${C.remainTotal} rows left on the retire lists; the loop runs until every retire list is empty${text.slice(d1)}`;

// 2. the interim wave 11 note (written by hand at the wave 11 boundary) is folded into the paragraph below
swapSpan('\n**Wave 11 state at 20:29 UTC on 2026-12-18 (newer than the paragraph below):', '**The loop the user asked for on 2026-12-18', '');

// 3. state paragraph
swapSpan(
  '**The loop the user asked for on 2026-12-18',
  '\n\nStage 3 of [[project-animation-pattern-catalog-goal]]',
  `**The loop the user asked for on 2026-12-18 ("continue on a loop until everything is done") runs wave after wave until every retire list is empty, with no check-ins; it stops only at a wave boundary if the allowance runs out.** State at ${C.time} UTC on 2026-12-19: **wave 12 closed ${C.time} UTC** (${C.n12} rows swapped in and as many retired, every one good on both reads, commit \`${C.commit}\` on \`main\`, nothing pushed; \`good3.txt\` ${C.good}; ${C.gallery}). ${C.drops} The parked gl row, \`gl.tufting-gun-yarn-punch\`, stays the first gl reserve (\`catalog-curate3/parked/\`, \`parked3.txt\`, tool \`park-row.mjs\`), since every id on gl's retire list is retired and gl stays at 600. **Wave 13 is swept and ready, not claimed or dispatched** (${C.w13}; list \`catalog-curate3/vet/w12/w13-final.txt\`, swept against the disk with wave 12's 48 rows on it before dispatch, report \`catalog-curate3/vet/w13-sweep.txt\`; copy \`catalog-curate3/w12-build.mjs\` to \`w13-build.mjs\` with its PLAN set to those assign numbers; at dispatch run \`node catalog-curate3/w13-build.mjs --claim\` from the work folder, record in a new \`catalog-curate3/lead-read-w13.md\`). **After wave 12 ${C.remainTotal} rows remain on the retire lists** (${C.remain}). **The stock for every later wave is vetted and swept** (\`catalog-curate3/vet/w12/final-<category>.txt\`, after wave 13's pick: text 66, pointer 60, scroll 63, canvas 56, image 64, ui 55, transition 16, no gl), taken in file order by \`node tools/wavepick.mjs <wave> <cat>=<n>,...\` from the work folder's \`tools/\` (it writes \`vet/w12/w<N>-final.txt\`; it skips the rows of the other \`w<N>-final.txt\` files, of waves 10 and 11, and of every \`vet/w<N>-drops*.txt\`, so an idea a sweep dropped is not offered again). **Every wave's list gets a pre-build sweep by one read-only agent before any author is dispatched** (briefpairs from \`catalog-curate3\`, every neighbour's description with \`tools/desc3.mjs\`, a keyword sweep of \`allnames.txt\`, rulings by \`VET3-PROMPT.md\`: the same scene and the same action is a twin; report \`vet/w<N>-sweep.txt\`, drops \`vet/w<N>-drops.txt\` as \`id|reason\`, then top the list up with \`wavepick\`). **Authors read \`catalog-curate3/AUTHOR-NOTES.md\` before writing** (twenty-four notes); add to it what a wave's reads teach. **Servers and watchers:** the gallery on 4174, a second server on 4199 for \`e2e3phone\` (run \`lsof -nP -iTCP:4199 -sTCP:LISTEN\` before \`close-w<N>.sh\` and start \`node tools/serve.mjs 4199\` if nothing listens), four gate watchers; a restart kills them all ([[reference-interrupt-kills-background-work]]). **The weekly reset is Thursdays about 19:36 UTC; the next is 2026-12-25** ([[reference-weekly-token-allowance]]). A stray scratch folder \`vet/w11\` (13 December) sits in \`/Users/billyribeiro/clones/tympanus/\`; it is not work in that folder.`
);

// 4. the lessons of wave 12, set before those of wave 11
const at11 = once('**Lessons of wave 11 (2026-12-18):**');
const lessons = `**Lessons of wave 12 (2026-12-18):** **The notes worked again: 33 of 48 rows passed both reads as written;** eleven came back from a read (four by one fix round, one by a second, three by a fix round and tunes of mine after it, three by a tune alone) and four were tuned by me from my own read. Card size after the swap: ${C.cards}. **Lay a brief's stills on the gate's capture times and its drive before ruling a row off brief, and read the drawing code's state logic before restaging it:** the match's stub lay beyond the gate's whole drag (44 and 366 px against a 320 px drag), the unboxing's slice fell between two stills, and its closed top and tape are drawn only while its long flaps are shut, so two restagings of mine misfired before I read that (the side flaps are outside that logic). A blade's flight keyed to a literal 2.3 s stayed on the floor when the cut moved. **The gate's captures land 30 to 120 ms late** (the petri row: 1028, 2519 and 4013 ms for 900, 2400 and 3900), so a beat keyed to one instant needs margin. **A mark of mine at a first read is a tune or a fixer, never a note I let go:** the candle's size came back from a second reader and cost a second fix round. **A reader's closing count can contradict its per-row verdicts** (ui-15: three rows with no defect and "0 of 3"): take the per-row verdicts and send the rows to a second reader all the same. **A fixer can be right about its defect and leave another** (the monitor wall's pip stack now rolled a label over another tile): read every frame of a fixed row as a first read; chips that ride moving panels are clipped to their panel and wait until its strip is clear. **A fixer can still be alive after its report** (the sticks fixer, twelve minutes after its row had passed both reads): stop it once the row is good and confirm the files' mtimes. **A fixer that ends with a staged one-constant remedy and its cap spent: read the frames, then apply it with margin of my own** (the dolly's top speed, 375 to 300 px a second, so the first capture falls inside the cruise; the first fixer of that row sat 33 minutes without touching a file and was stopped for a fresh one). **A jitter that averages to nothing is invisible in a still** (the dolly's viewfinder shook by four pixels and the second reader failed the brief's wobble): a wobble, a shake or a tremble needs a lean or a displacement a still can hold, eased by speed. **The close-out runs as one background job** (\`catalog-curate3/w12-closeout.sh\`: checks, the dry and the real swap, then \`close-w12.sh\`; times in \`w12-closeout.log\`, the retired ids in \`w12-retire-real.txt\`): read the swap time from the log before the README and memory edits, since the day can change under a wave (wave 12 swapped at 00:00 UTC on 2026-12-19). **The pick tool reads drops only from \`vet/w12/\`:** a drop written one folder up (\`vet/w12-drops.txt\`) came back in the next pick; write every drop to \`vet/w12/w<N>-drops.txt\` as well. **Re-running \`wavepick.mjs\` on an existing list rewrites the file with only the new rows:** to top a list up, pick into a scratch wave number (\`wavepick.mjs 999 <cat>=<n>\`), swap that line into the list by hand, and delete the scratch file and its backup. **A doubtful row of a sweep is not taken** (porpoising penguins beside a whale breach): the stock is deeper than the retire lists in every category but gl. **Small tunes of mine that worked, each for one re-gate (about a minute by the watcher), my read and a second reader:** two constants and a chip text (the match's burn), a card's max-width (the pondweed), a lede's measure (the unboxing), a scale bar with its lede (the lichen), a tab's colour range with its status line (the flight strip), a counter counting what is drawn (the basting), a break in a headline (the chronophotography), one scaling factor dropped (the jogger), an overlay clipped to its tile (the monitor wall). **zsh:** \`node tools/sheet.mjs --status $ids\` passes the whole string as one argument; an unquoted \`$(...)\` splits and a variable does not, and \`for id in $(cat file)\` works. **sips:** \`--cropOffset 0 0\` is a centred crop; use 1. **A first reader can go unlaunched by omission** (two rows of pointer-23 went seventy minutes without one): launch a file's reader in the same message that records my read of it. **An author that leaves a row broken and names the still saves a diagnosis** (the candle, the sticks, two one-line defects of image-13). **Costs:** authors 0.9M to 2.8M a file; fixers 0.39M to 2.83M (the match 2.83M, the dolly 2.78M, the petri dish 2.43M, the sticks 2.21M, the candle 1.29M and 0.55M); first readers 0.12M to 0.38M; second readers 0.09M to 0.25M for one to six rows; a pre-build sweep 0.6M to 1.7M.

`;
text = `${text.slice(0, at11)}${lessons}${text.slice(at11)}`;

if (!text.includes('[Current Memory]') || !text.includes('[Memory History]')) throw new Error('layout lost');
fs.writeFileSync(FILE, text);
console.log(`memory updated: ${text.length} chars`);
