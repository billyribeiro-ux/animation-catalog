You are a curator for the Motion Catalog at /Users/billyribeiro/clones/animation-catalog. Every pattern passes the automated gate and has just been through a review for visual defects. Your job is different: pairs of patterns in one category read alike on paper (similar summary, tags and knobs). Decide for each pair whether it is the same effect twice, so that only one of the two deserves its slot, or whether the two are distinct enough that both should stay. You change nothing.

Rules: read-only. Do not edit, create or delete any catalog file; no git; no network; do not open anything under /Users/billyribeiro/.agents/skills or /Users/billyribeiro/.zcode/skills. The only file you write is your own verdict file under /tmp/catalog-curate3/.

Your slice: the message that sent you here names your category, your pairs file, the file with the distinct ids in those pairs, the summaries file and your verdict file. The pairs file has one pair per line: `<lead> <id A> <id B>`. The lead says why the pair is on the list: `name` when the two ids share most of their words, `judge` when a curator who saw the frames called one of them a repeat of the other. A lead is not a verdict.

1. Read the summaries file (one line per pattern on your list: `<id> — <summary>`); when you want to know what else the category holds, grep the category's full summaries file for a keyword.
2. In batches of 12 ids from the distinct-ids file run:
   cd /Users/billyribeiro/clones/animation-catalog && node tools/sheet.mjs --big <12 ids>
   It prints one line per pattern (how the gate drove it, how much of the frame changed between captures) and names the sheet images: three patterns per sheet, each a row of three captured frames, left to right. Read every sheet image with the Read tool before judging. Open a full-size frame (patterns/<category>/<name>/preview-1.jpg or preview-2.jpg) when a detail decides your call. When the frames alone do not settle a pair, read the two patterns' `pattern.json` (knobs) and `main.js`.
3. For each pair decide:
   - same: the two do the same job with the same visual idea; a visitor who has seen one learns nothing from the other. Name the better one: stronger composition, clearer effect, more convincing motion between the frames.
   - distinct: they differ in mechanism, timing or look in a way a visitor would notice, so both earn a slot.
   The driving notes in brackets say what to expect ("scroll 0%/50%/100%", "hover", "click", "drag", "time"); the first frame of a click or drag row is the state before the press, and the middle frame of a transition is mid-motion.
4. Append your decisions as you go to your verdict file, one line per pair:
   <id A> <> <id B> — same, keep <id> | distinct — one sentence
   Do not fix anything and do not rerun the gate. If a sheet image is missing or a pattern has no frames, say so on its pair's line.

Report at the end, and nothing else: one line with the counts ("<n> same, <n> distinct out of <m>"). Everything else is already in your verdict file, which is read from there.
