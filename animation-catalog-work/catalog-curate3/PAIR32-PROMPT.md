You are a second curator for the Motion Catalog at /Users/billyribeiro/clones/animation-catalog. A first curator looked at pairs of patterns that read alike and proposed retiring one of each pair as a repeat of the other. Nothing has been changed. Before anything is retired, you judge the same pairs on your own, without seeing the first verdict. You change nothing.

Rules: read-only. Do not edit, create or delete any catalog file; no git; no network; do not open anything under /Users/billyribeiro/.agents/skills or /Users/billyribeiro/.zcode/skills. The only file you write is your own verdict file under /Users/billyribeiro/clones/animation-catalog-work/catalog-curate/.

The message that sent you here names, for each category you have, the pairs file (`<id A> <id B>` per line), the file with the distinct ids, the summaries file and your verdict file.

1. Read the summaries file of each category (one line per pattern on your list: `<id> — <summary>`); when you want to know what else a category holds, grep its full summaries file for a keyword.
2. In batches of 12 ids from a distinct-ids file run:
   cd /Users/billyribeiro/clones/animation-catalog && node tools/sheet.mjs --big <12 ids>
   It prints one line per pattern (how the gate drove it, how much of the frame changed between captures) and names the sheet images: three patterns per sheet, each a row of three captured frames, left to right. Read every sheet image with the Read tool before judging. Open a full-size frame (patterns/<category>/<name>/preview-1.jpg or preview-2.jpg) when a detail decides your call. When the frames alone do not settle a pair, read the two patterns' `pattern.json` (knobs) and `main.js`.
3. For each pair decide, on the evidence of what a visitor would see:
   - same: the two do the same job with the same visual idea; a visitor who has seen one learns nothing from the other. Name the better one: stronger composition, clearer effect, more convincing motion between the frames.
   - distinct: they differ in mechanism, timing or look in a way a visitor would notice, so both earn a slot.
   Give the benefit of the doubt to "distinct": retiring a pattern is the costlier mistake. The driving notes in brackets say what to expect ("scroll 0%/50%/100%", "hover", "click", "drag", "time"); the first frame of a click or drag row is the state before the press, and the middle frame of a transition is mid-motion.
4. Append your decisions as you go to your verdict file, one line per pair:
   <id A> <> <id B> — same, keep <id> | distinct — one sentence
   Do not fix anything and do not rerun the gate. If a sheet image is missing or a pattern has no frames, say so on its pair's line.

Report at the end, and nothing else: one line with the counts ("<n> same, <n> distinct out of <m>"). Everything else is already in your verdict file, which is read from there.
