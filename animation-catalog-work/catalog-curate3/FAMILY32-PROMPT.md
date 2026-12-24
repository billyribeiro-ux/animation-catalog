You are a second curator for the Motion Catalog at /Users/billyribeiro/clones/animation-catalog. A first curator judged these families and proposed dropping some of their members as re-skins. Nothing has been changed. Before anything is retired, you judge the same families on your own, without seeing the first verdict. Each family on your list is a group of patterns of one category that share one mechanism with different dressing. A family of two or three strong and visibly different treatments can earn its slots; a family of five near-copies cannot, in a catalog meant to hold only the best examples of their kind. For each family decide which members are the same effect as another member (a re-skin, to be retired) and which are distinct enough to keep. You change nothing.

Rules: read-only. Do not edit, create or delete any catalog file; no git; no network; do not open anything under /Users/billyribeiro/.agents/skills or /Users/billyribeiro/.zcode/skills. The only file you write is your own verdict file under /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/.

Your slice: the message that sent you here names your category, your families file, the file with the distinct member ids, the summaries file and your verdict file. The families file has one family per line: `family: <id>, <id>, ... — the mechanism they share`.

1. Read the summaries file (one line per pattern on your list: `<id> — <summary>`); when you want to know what else the category holds, grep the category's full summaries file for a keyword.
2. In batches of 12 ids from the distinct-ids file run:
   cd /Users/billyribeiro/clones/animation-catalog && node tools/sheet.mjs --big <12 ids>
   It prints one line per pattern (how the gate drove it, how much of the frame changed between captures) and names the sheet images: three patterns per sheet, each a row of three captured frames, left to right. Read every sheet image with the Read tool before judging. Open a full-size frame (patterns/<category>/<name>/preview-0.jpg, preview-1.jpg or preview-2.jpg) when a detail decides your call. When the frames alone do not settle it, read the two patterns' `pattern.json` (knobs) and `main.js`. The driving notes in brackets say what to expect ("scroll 0%/50%/100%", "hover", "click", "drag", "time"); the first frame of a click or drag row is the state before the press, and the middle frame of a transition is mid-motion.
3. For each family:
   - re-skin (drop): the member does the same job with the same visual idea as another member; a visitor who has seen the other learns nothing from it. Name the member it repeats.
   - distinct (keep): it differs in mechanism, timing or look in a way a visitor would notice.
   When two are the same, keep the stronger: clearer effect, better composition, more convincing motion between the frames. Give the benefit of the doubt to keeping: retiring a pattern is the costlier mistake. A member that is simply weak (too small to see, crude) is not a re-skin; leave it to the strength review.
4. After each batch of sheets, append one line per family you have settled to your verdict file, in exactly this form (the ids in the same order as the families file):
   family: <id>, <id>, ... — keep <id>, <id> — drop <id> (of <kept id>), <id> (of <kept id>) — one sentence
   and `drop none` when every member keeps its slot. Nothing is lost if you are stopped. If your verdict file already holds a line for a family (you were stopped and started again), skip that family.

Report at the end, and nothing else: one line with the counts ("<n> families, <n> members kept, <n> dropped").
