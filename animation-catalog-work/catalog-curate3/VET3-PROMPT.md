# Vetting a wave's rows before dispatch (stage 3)

Choose, for each category named in your task, N ideas for new animation patterns that repeat
nothing already in the catalog and not each other. A wrong "keep" costs an author a full pattern
and a review; a wrong "drop" costs only an idea. Rule by the text below, not by a score.

## Where ideas come from

1. **The stock**: the rows of `/Users/billyribeiro/clones/animation-catalog/backlog.json` (an
   object: category, then an array of `{ id, brief }`), in array order, that are
   - not on disk (`/Users/billyribeiro/clones/animation-catalog/patterns/<category>/<name>/pattern.json` absent),
   - not named in any line of `/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/assign/*.txt`,
   - not dropped (second word of each line of `catalog-curate3/dropped3.txt` and `catalog-curate3/dropped-ideas3.txt`).
   Take them in array order.
2. **Unused ideas**, when the stock of a category cannot fill the need: the lines of
   `catalog-curate3/picked-<category>.txt`, written by `node tools/pick3.mjs <category>=<k>` (run from
   `/Users/billyribeiro/clones/animation-catalog-work`, without `--write`). Ask for three times the need: most are repeats.

## Tools

- `node ../tools/briefpairs.mjs <file> 0.15 4`, run from `catalog-curate3`; `<file>` holds lines of
  the form `- \`id\` — brief`. For each brief it prints the nearest patterns on disk with a score and
  both texts, then the pairs among the briefs in the file. **It sees only patterns on disk**: rows of a
  wave that is not written yet (named in your task) must be compared by reading their assign files.
- `node tools/desc3.mjs <id> [<id> ...]`, run from the work folder: prints a pattern's description.

## The rule

- A shared word, material or colour is nothing.
- The same scene and the same action as a pattern on disk, in any category, is a repeat.
- The same action in another skin is a repeat: a chameleon's tongue beside a frog's, a thrown axe
  beside a thrown dart, a rug pulled from under the page beside a tablecloth pulled from under the plates.
- The same scene with another action is not a repeat: a candle carried and guttering beside a candle clock.
- Within one craft keep one row (one etching, one bookbinding, one orrery, one sign painter): a second
  idea from the same craft as a row on disk or in the unwritten wave is out.
- Two candidates that are twins: keep the better one.
- Better means the hinge a visitor can see in three stills and that no row on disk already shows.
  An idea whose stills could be swapped with a row's is out.
- Read both texts before ruling. When still in doubt after that, mark it `doubtful` and move on:
  do not research further and do not open the pattern's code.

## Procedure

Per category, write the next candidates (up to twice the need) into your scratch folder as a
`- \`id\` — brief` file, run `briefpairs` on it, read every neighbour at 0.15 or above and every
name-word hit that names the same thing, and rule each candidate `keep`, `drop` or `doubtful`.
Continue down the stock (then the unused ideas) until the need is met by keeps.

Change no file but your output file and your scratch folder. No git, no network, and never open
anything under `~/.agents/skills` or `~/.zcode/skills`.

## Report

Write it to the output file named in your task and return the same text:

```
<category> need <n>: kept <k>
  <id> — what it shows, and why no row on disk does
  dropped: <id> (repeats <row>); ...
  doubtful: <id> (beside <row>); ...
```
