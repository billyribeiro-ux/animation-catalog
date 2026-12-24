// Wave 15 boundary, 2026-12-19: rewrites the stage 3 memory's description and state paragraph and
// adds the lessons of wave 15 before those of wave 14. Each marker must occur once.
//   node memory-update-w15.mjs --dry '{...}'   checks the markers and prints the new description, writes nothing
//   node memory-update-w15.mjs '{...}'          writes the memory
// {time, commit, n15, good, gallery, drops, remainN, remain, cards, w16, notes, fixers, lessons}
import fs from 'node:fs';

const FILE = `${process.env.HOME}/.zcode/cli/memories/projects/tympanus-98c67d38ac76bbba/memory/project-stage3-replacement-run.md`;
const args = process.argv.slice(2);
const dry = args[0] === '--dry';
const C = JSON.parse((dry ? args[1] : args[0]) || '{}');
for (const key of ['time', 'commit', 'n15', 'good', 'gallery', 'drops', 'remainN', 'remain', 'cards', 'w16', 'notes', 'fixers', 'lessons']) {
  if (C[key] === undefined || C[key] === '') throw new Error(`config lacks ${key}`);
}
const swapped = 579 + Number(C.n15);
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
const description = `description: State, recipe and tooling of stage 3 of the Motion Catalog (replacing 766 weak or repeated older patterns with new ones, wave by wave); waves 1 to 15 done (${swapped} swapped; wave 15 closed 2026-12-19 ${C.time} UTC), wave 16 (92 rows) picked to finish the lists and the last wave, ${C.remainN} rows left on the retire lists, all of them wave 16's; the loop runs until every retire list is empty, then comes the final pass`;

// 2. state paragraph
const state = `**The loop the user asked for on 2026-12-18 ("continue on a loop until everything is done") runs wave after wave until every retire list is empty, with no check-ins; it stops only at a wave boundary if the allowance runs out.** State at ${C.time} UTC on 2026-12-19: **wave 15 closed ${C.time} UTC** (${C.n15} rows swapped in and as many retired, every one good on both reads, commit \`${C.commit}\` on \`main\`, nothing pushed; \`good3.txt\` ${C.good}; ${C.gallery}). ${C.drops} The parked gl row, \`gl.tufting-gun-yarn-punch\`, stays the first gl reserve (\`catalog-curate3/parked/\`, \`parked3.txt\`, tool \`park-row.mjs\`), since every id on gl's retire list is retired and gl stays at 600. **The lists end in wave 16 (92 rows: text 18, pointer 15, scroll 14, canvas 15, image 14, ui 16; list \`catalog-curate3/vet/w12/w16-final.txt\`), picked by \`wavepick\` with no overlap and already swept** (reports \`vet/w16-sweep-a.txt\` and \`vet/w16-sweep-b.txt\` next to wave 15's; one drop in \`vet/w12/w16-drops.txt\`: ui.boiler-safety-valve-steam-lift, a twin of the Bourdon gauge of wave 14; its replacement ui.geiger-click-rate-climb was read against its neighbours and swapped in by node, backup \`vet/w12/backup-w16-final-before-topup.txt\`), so wave 16 needs only its build when wave 15 closes: \`node catalog-curate3/w16-build.mjs --claim\` (written from \`w15-build.mjs\` by \`make-w16-build.mjs\`; thirty-two files: text-42 to 47, pointer-37 to 41, scroll-36 to 40, canvas-24 to 28, image-24 to 28, ui-25 to 30; a claim goes stale after three hours); ids in \`catalog-curate3/w16-ids.txt\`; every file dispatched is entered in \`catalog-curate3/dispatched.txt\`; the running record is \`catalog-curate3/lead-read-w16.md\`, which names every file dispatched and reported: read it first after a restart, then \`dispatched.txt\`. **After wave 15, ${C.remainN} rows remain on the retire lists** (${C.remain}): all of them are wave 16's, so wave 16 is the last unless a row is dropped in review (then top the list up with \`wavepick 17 <category>=<n>\` from the spare stock: text 17, pointer 20, scroll 26, canvas 18, image 27, ui 20, transition 26 in \`vet/w12/final-<category>.txt\`). **Wave 16's close-out scripts are written from wave 15's by a \`make-w16-closeout.mjs\`** (retire call \`text=18,pointer=15,scroll=14,canvas=15,image=14,ui=16\`, counts 92; check every count against the id list before the first run), and its README and memory scripts from \`readme-w15.mjs\` and \`memory-update-w15.mjs\`. **When wave 16 is closed the retire lists are empty and stage 3's last step is the final pass:** a fresh-eye read of every new row of stage 3 across categories (the cross-category neighbour list owed to the user, draft in \`catalog-curate3/cross-category-list.md\`), the gallery end to end, the README's status per category, one commit; then this memory is rewritten as the story of a finished stage. **Every wave's list gets a pre-build sweep by read-only agents before any author is dispatched** (briefpairs from \`catalog-curate3\`, every neighbour's description with \`tools/desc3.mjs\`, a keyword sweep of \`allnames.txt\`, rulings by \`VET3-PROMPT.md\`: the same scene and the same action is a twin; it may start as soon as every row of the running wave is on disk). **Authors read \`catalog-curate3/AUTHOR-NOTES.md\` before writing** (${C.notes} notes); add to it what a wave's reads teach. **Run about six authors at a time** (see the lessons of wave 13). **Servers and watchers:** the gallery on 4174, a second server on 4199 for \`e2e3phone\` (run \`lsof -nP -iTCP:4199 -sTCP:LISTEN\` before \`close-w<N>.sh\` and start \`node tools/serve.mjs 4199\` if nothing listens), four gate watchers; a restart kills them all ([[reference-interrupt-kills-background-work]]). **The weekly reset is Thursdays about 19:36 UTC; the next is 2026-12-25** ([[reference-weekly-token-allowance]]). A stray scratch folder \`vet/w11\` (13 December) sits in \`/Users/billyribeiro/clones/tympanus/\`; it is not work in that folder.`;

// 3. the lessons of wave 15, set before those of wave 14
const at14 = once('**Lessons of wave 14 (2026-12-19):**');
const lessons = `${C.lessons.trim()}

`;

if (dry) {
  console.log(`dry run: the markers are unique; nothing written\n${description}`);
} else {
  text = `${text.slice(0, d0)}${description}${text.slice(d1)}`;
  swapSpan(
    '**The loop the user asked for on 2026-12-18',
    '\n\nStage 3 of [[project-animation-pattern-catalog-goal]]',
    state
  );
  const at = once('**Lessons of wave 14 (2026-12-19):**');
  text = `${text.slice(0, at)}${lessons}${text.slice(at)}`;
  if (!text.includes('[Current Memory]') || !text.includes('[Memory History]')) throw new Error('layout lost');
  fs.writeFileSync(FILE, text);
  console.log(`memory updated: ${text.length} chars`);
}
