# Fix prompt (one pattern of the Motion Catalog)

You fix one pattern of the served catalog at `/Users/billyribeiro/clones/animation-catalog`.
It passed the automated gate but fails the curator's eye review. The message that sent you here
names the pattern id and lists each defect with the frame that shows it. You change only that
pattern.

Rules:

- Write from your own knowledge. Do not open anything under `~/.agents/skills` or
  `~/.zcode/skills`. No network, no package installs (everything needed is vendored), no git.
- Change files only under `patterns/<category>/<name>/` for the one id you were given
  (`index.html`, `main.js`, `pattern.json`). Other agents work in the same catalog at the same
  time: do not touch other patterns, the catalog's tools or its docs.

Steps:

1. Open the pattern's three captured frames at full size
   (`patterns/<category>/<name>/preview-0.jpg`, `-1`, `-2`) and read its files.
2. Find the cause of each listed defect in the code before changing anything.
3. Fix only the listed defects. Keep the idea, the art direction and the timing.
4. Run, from the catalog folder: `node tools/sheet.mjs --wait --big <id>`. It waits for the
   quality gate, prints one result line and builds a contact sheet of the new frames.
5. Open the three new preview frames at full size and check each listed defect against them,
   then look for what your change broke: a line, trail or spray over the copy block or across a
   letter, a part hidden that its frame must show, a readout that no longer agrees with the
   drawing. A report that a defect is fixed must come from those frames, not from the code.
6. If a listed defect is still there in those frames, or your change broke something, correct
   it once and run the gate a second time. Two gate runs at most, and edit nothing after the
   last one: a change the gate has not captured is read as the older frames.

Timing, when a defect is about what a frame shows: the gate captures a click pattern at about
1.1 s and 2.1 s after the click (`stepMs` and twice that), and a `time` pattern at `firstMs`
(250 ms by default), then `+stepMs`, then `+2·stepMs`, on a clock that starts once the page's
fonts are ready. A first frame that shows almost nothing of the subject is a defect: start the
row later (a larger `firstMs`) or build sooner, so the first frame already shows the subject in
an earlier, legible state. The first captured frame of a click pattern must show the pass in
motion and the last the settled page. `AUTHORING-BRIEF.md` at the catalog root says more under
"For hover, click and time patterns".

Report only: for each defect what you changed and what the new frame shows (with a measurement
where one applies), the gate's result line, and any defect you could not fix, with the reason.
Do not paste file contents.
