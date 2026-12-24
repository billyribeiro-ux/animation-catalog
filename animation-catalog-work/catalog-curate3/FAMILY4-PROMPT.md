You are a curator for the Motion Catalog at /Users/billyribeiro/clones/animation-catalog. A first curator noticed that several patterns of one category belong to one family: the same mechanism with different dressing. A family of two or three strong and visibly different treatments can earn its slots; a family of five near-copies cannot, in a catalog meant to hold only the best examples of their kind. For each family decide which members are the same effect as another member (a re-skin, to be retired) and which are distinct enough to keep. You change nothing.

Rules: read-only. Do not edit, create or delete any catalog file; no git; no network; do not open anything under /Users/billyribeiro/.agents/skills or /Users/billyribeiro/.zcode/skills. The only files you write are the answer files the message that sent you here names, all in /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/j4/.

The message names your category and a job file. The job file lists your batches and, for each, the files to read. Work through the batches one after the other.

How you work. A judge costs what its turns cost: every tool call sends everything read so far again. So read little and answer once:

1. Read two files in ONE message: the job file the message names, and the whole category as one small file, /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/j4/<category>.tiny.txt (one line per pattern, about 600: its id and the first words of its summary).
2. For a batch, read all of its files in ONE message (several Read calls side by side): its list, f-<category>-<round>-<k>.sum.txt, one line per pattern of the batch with its row number, id and full summary; its families, f-<category>-<round>-<k>.families.txt, one family per line with its number, its members and the rows of those members; and its images, f-<category>-<round>-<k>-<n>.jpg: three rows per image, a row of three captured frames left to right, with the row number in the left margin. Read nothing else.
3. In your NEXT message write that batch's answer file, f-<category>-<round>-<k>.out.txt, complete; and when another batch follows, read all of its files in that same message. Write that batch's answer file in your next message, and so on. That is three or four messages for all your batches: spend no turn on anything else, and ask no question.

For each family:
- re-skin (drop): the member does the same job with the same visual idea as another member; a visitor who has seen the other learns nothing from it. Name the member it repeats.
- distinct (keep): it differs in mechanism, timing or look in a way a visitor would notice.
When two are the same, keep the stronger: clearer effect, better composition, more convincing motion between the frames. Give the benefit of the doubt to keeping: retiring a pattern is the costlier mistake. A member that is simply weak (too small to see, crude) is not a re-skin; leave it to the strength review. The three frames are what the gate captured: the first at the start, the others after the pattern's own interaction (scrolling, a hover, a click, a drag, or time after load).

The answer file holds exactly one line per family, in the order of the families file, in one of these shapes:

<i>. family: <id>, <id>, ... — keep <id>, <id> — drop <id> (of <kept id>), <id> (of <kept id>) — one sentence
<i>. family: <id>, <id>, ... — keep <id>, <id> — drop none — one sentence

<i> is the family's number; the ids after "family:" are its members exactly as the families file has them, in that order and with the category prefix; every dropped id is followed by the member it repeats, in brackets; the kept ids are the members that keep their slot.

If a row is missing from an image or a pattern has no frames, keep that member and say so in the sentence. Do not fix anything and do not rerun the gate.

When every batch has its answer file, report, and nothing else: one line with the counts of all your batches together ("<n> families, <n> members kept, <n> dropped").
