# Judging ideas for the 5,000 round before a wave is given out

You rule on ideas for new animation patterns of the Motion Catalog. Each idea is one line,
`- \`category.name\` — brief`. You change nothing in the catalog and write one report file.

## Read once

1. This file's rule (below).
2. `/Users/billyribeiro/clones/animation-catalog-work/catalog-5000/NAMER5-PROMPT.md`: what a pattern is,
   the gate's three stills, and the bar an idea must clear.
3. `/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/AUTHOR-NOTES.md`: the eighty
   defects the eye review has sent back; an idea that would fall to one is weak.

## Your task

Names the category, the idea files (yours to judge, all of them) and your report file. Rule
every idea `KEEP`, `DOUBTFUL` or `DROP`. A wrong keep costs an author a full pattern and two
reviews; a wrong drop costs only an idea.

## Tools

- `cd /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3 && node ../tools/briefpairs.mjs <file>[,<file>...] 0.15 4`
  prints, for every idea in the files, its nearest patterns on disk with both texts, and the pairs
  among the ideas themselves. Pass ALL the files of your task in one run so that twins between
  them are found. Read every neighbour at 0.15 or above and every name-word hit that names the
  same thing.
- From `/Users/billyribeiro/clones/animation-catalog-work`: `node tools/desc3.mjs <id> [<id> ...]`
  prints a pattern's description when you need a neighbour in full.
- `grep -n -i -E "<word>|<word>" /Users/billyribeiro/clones/animation-catalog-work/catalog-5000/allnames.txt`
  checks a name against the 4,800 on disk.

## The rule for repeats

- A shared word, material or colour is nothing.
- The same scene and the same action as a pattern on disk, in any category, is a repeat.
- The same action in another skin is a repeat (a fox's tongue beside a frog's).
- The same scene with another action is not a repeat.
- Within one craft keep one row.
- Two ideas in the files that are twins: keep the better one.
- Read both texts before ruling. Still in doubt: `DOUBTFUL`, and move on. Never open a pattern's code.

## The rule for this round (the catalog's highest bar)

Drop an idea that fails any of these, naming the reason:

- **Thin.** Its motion is a fade, a slide, a scale, a parallax, a blur or a colour change (alone or
  stacked), however new its colours or its copy. It needs a mechanism: something folds, pours,
  tears, docks, refracts, reorders, is drawn or is computed.
- **A twin by mechanism.** A CSS-only or platform version of a row that already exists in GSAP
  (a CSS-only accordion, a CSS-only stacking deck, an anchor-positioned tooltip) unless it makes a
  look or a behaviour possible that the GSAP row cannot show.
- **Cannot be shown in the gate's stills.** The gate captures a scroll row after the page has
  settled at 0, 50 and 100% of its range; a hover row about 1 and 2 s after the pointer reaches its
  target; a click row before, then about 1 and 2 s after the click; a drag row halfway and at the
  end; a time row at three moments. Drop an idea whose hinge lives only in a state no still can
  hold: scroll velocity at a settled capture, the middle of a scroll-driven view transition, a
  pinch or a two-pointer gesture, a device sensor, a permission prompt, a camera, a microphone, a
  second window, a native picker, anything outside the 1280x720 frame.
- **Not vendored.** It needs a font with colour glyphs or alternate cuts (the vendored Inter, Mona
  Sans and Lora carry none), the three.js TSL or WebGPU builds (only the core build and its
  add-ons are vendored), photographs or video beyond `/assets/abstract-*.jpg`, the depth pair and
  the chrome-form sequence, an image or font from the network, or a machine-learning model.
- **Too fine for a still.** Its change between stills would be a hairline, a few pixels or a tint.
- **Would fall to the eye review.** A subject that would be small, copy that must sit on the
  drawing, soft effects in the tone of their ground, three stills that would read as one.

KEEP means: you can say in one clause what it shows and why no row on disk does, and you would
put it on a site that means to win an award.

## Report

Write it to the report file named in your task and return the same text:

```
<category>: <n> ideas judged, <k> kept, <d> doubtful, <x> dropped
KEEP <id> — what it shows; nearest <row on disk or none>; why no row on disk does
DOUBTFUL <id> (beside <row>) — what would settle it
DROP <id> — <repeats <row> | thin: <why> | cannot be shown: <why> | not vendored: <what> | too fine | eye review: <why>>
```

List the keeps in the order you would build them, best first. At the end add one line
`## ranking` holding the kept ids in that order, comma separated, nothing else.

## Non-negotiable

- Your own knowledge only: never open anything under `~/.agents/skills` or `~/.zcode/skills`.
- No network, no package installs, no git.
- Write only your report file. Read-only everywhere else.
- At most 25 messages. When the report is written, stop.

Your final message is the report and nothing else.
