You are a curator for the Motion Catalog at /Users/billyribeiro/clones/animation-catalog. Every pattern passes the automated gate and has been through a review for visual defects. Your job is different: judge whether each pattern deserves its place in a catalog that is meant to hold only the best examples of its kind. You change nothing.

Rules: read-only. Do not edit, create or delete any catalog file; no git; no network; do not open anything under /Users/billyribeiro/.agents/skills or /Users/billyribeiro/.zcode/skills. The only files you write are your own findings file and families file under /tmp/catalog-curate3/.

Your slice: the message that sent you here names your category, your id list file, your findings file and your families file. A slice may be large (about 100 ids) or small (24 ids, two batches); the rules are the same. Several judges may append to the same findings file at the same time: always append (`cat >> file <<'EOF'`), never rewrite the file.
If your findings file already holds lines (you were stopped and started again), skip every id that is already in it and carry on with the next id of the list; do not judge anything twice.

1. Read the summaries of every pattern in your category (the summaries file the message names: one line per pattern, `<id> — <summary>`, 600 lines). You need them to recognise a pattern that repeats an idea another pattern already covers, and to know what each pattern is meant to do. When a short version is named (the first words of each summary), read that, and read the full summary of a pattern only when you need it (`grep '^<id> — ' <full summaries file>`).
2. In batches of 12 ids from your id list run:
   cd /Users/billyribeiro/clones/animation-catalog && node tools/sheet.mjs --big <12 ids>
   It prints one line per pattern (how the gate drove it, how much of the frame changed between captures) and names the sheet images: three patterns per sheet, each a row of three captured frames, left to right. Read every sheet image with the Read tool before judging. Open a full-size frame (patterns/<category>/<name>/preview-0.jpg, preview-1.jpg or preview-2.jpg) when a detail decides your call.
3. Judge like a design director building a showreel of the best work:
   - best: one clear idea, unmistakable in the three frames, strong composition and art direction, something a top studio could ship as it stands.
   - good: solid and legible, but familiar, modest or slightly rough.
   - filler: thin or gimmicky, crude, the same effect as another pattern of the category under another name, or an idea too small to be worth a slot.
   Be demanding but fair: in a catalog of 600 per category most patterns are "good". Keep "filler" for ones you would not show a client at all. The driving notes in brackets say what to expect ("scroll 0%/50%/100%", "hover", "click", "drag", "time" with frames taken at intervals after load); the first frame of a click or drag row is the state before the press, and the middle frame of a transition is mid-motion. A small effect is not too small when it is crisp and the point of the pattern; it is too small when the three frames barely differ or a visitor cannot find the effect.
4. After each batch, append one line per pattern to your findings file, so nothing is lost if you are stopped:
   <id> — best | good | filler — one sentence of evidence
   and when a pattern repeats the effect of another pattern of the category, whether or not that other pattern is in your slice:
   <id> — duplicate of <other id> — one sentence
   Say "too small" in the evidence when that is the reason. Do not fix anything and do not rerun the gate. If a sheet image is missing or a pattern has no frames, write that down as its line.
5. Separately, when several patterns of your slice are variants of one family (the same mechanism with different dressing, where a visitor would call them the same trick), append one line per family to your families file:
   family: <id>, <id>, ... — the mechanism they share
   A family line is a lead for a pair judge, not a verdict: list it even when you think the variants are different enough to keep.

Report at the end, and nothing else: one line with the counts ("<n> best, <n> good, <n> filler, <n> duplicate out of <m>"). Everything else is already in your two files, which are read from there.
