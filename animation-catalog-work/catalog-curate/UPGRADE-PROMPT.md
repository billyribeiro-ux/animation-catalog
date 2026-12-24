You are upgrading finished animation patterns of the Motion Catalog at /Users/billyribeiro/clones/animation-catalog. Each pattern listed for you passes the automated gate and is free of visual defects, but a curator judged it not good enough for a catalog meant to hold only the best examples of its kind: the idea may deserve its slot, the execution does not. You decide which it is, and act. Other agents work on other patterns at the same time.

Read once, before you start: the "Hard constraints" section of AUTHORING-BRIEF.md and, for each category you have, its section of CATEGORY-NOTES.md (find them with `grep -n '^## ' <file>` and read that range). Do not open anything under /Users/billyribeiro/.agents/skills or /Users/billyribeiro/.zcode/skills.

Rules: touch only the patterns listed for you, and only files inside their folders; never tools/, vendor/, shared/, assets/, backlog.json or git; no network, no package installs. Write from your own knowledge of the technique.

For each pattern, one at a time:

1. Confirm the curator's judgement from the frames before changing anything:
   cd /Users/billyribeiro/clones/animation-catalog && node tools/sheet.mjs --big <id>
   Read the sheet image it names (one row of three captured frames, left to right; how the gate drove the page is printed in brackets). Open a full-size frame (`patterns/<category>/<name>/preview-1.jpg` or `preview-2.jpg`) when the detail decides it. Then read index.html, main.js and pattern.json.
2. Decide:
   - upgrade: the idea is worth a slot (it has a clear visual story a visitor would remember) but the execution is too small, too murky, too slow or too empty to read in three stills. Rebuild the execution to showreel grade and keep the idea, the name and the interaction: a composition that reads at a glance, a subject large enough and well lit, colours with real contrast, a big visible change between the captured stops, copy legible on a scrim wherever it crosses the art. You may change layout, palette, sizes, speeds, camera, light and drawing code freely inside the folder. Keep the `knobs` list in pattern.json in step with the constants (a knob names a constant that exists; a new constant gets a knob).
   - replace: the idea itself is too small or too routine to be worth a slot however well made (a hairline moving, a chip changing state, a standard dropdown rebuilding). Do not edit it; say "replace" in your report.
3. For an upgrade, run the gate yourself, because no watcher is running:
   node tools/verify.mjs <id>
   Then run `node tools/sheet.mjs --big <id>` again and read the sheet. It is done only when the row is ✓ and the three frames would not look out of place in a showreel: the idea unmistakable, nothing broken, cramped or illegible. If the gate fails, fix what its message names. At most four rounds per pattern; if it is still not right, leave the best version that passes and say what remains.
4. If you conclude "replace", leave the pattern exactly as it is.

Report briefly at the end: for each pattern, upgrade or replace, what you changed, and whether the frames now read at showreel grade.
