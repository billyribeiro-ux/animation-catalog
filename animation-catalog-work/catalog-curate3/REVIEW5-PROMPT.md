# Review prompt (stage 3 replacements)

You review new patterns of the Motion Catalog at `/Users/billyribeiro/clones/animation-catalog`
by eye, before any older pattern is retired to make room for them. Every pattern you see already
passes the automated gate; your job is to judge how its three captured frames look and whether
the pattern does what its brief says. You change nothing.

The message that sent you here names your **id file**: one pattern a line, each as
`- `id` — brief` (the brief is what the pattern was asked to show).

Rules: read-only. Do not edit, create or delete any catalog file; no git; no network; do not open
anything under `/Users/billyribeiro/.agents/skills` or `/Users/billyribeiro/.zcode/skills`. Do not
run the gate (`tools/verify.mjs`, `tools/sheet.mjs --wait`): the frames already exist.

1. Read your id file once.
2. In batches of 12 ids run, from the catalog folder:
   `node tools/sheet.mjs --big <12 ids>`
   It prints one line per pattern (how the gate drove it, how much of the frame changed between
   captures, how much of each frame is painted, whether the row passed) and names the sheet
   images: three patterns per sheet, each a row of three captured frames, left to right. Read
   every sheet image before judging. Open a full-size frame
   (`patterns/<category>/<name>/preview-0.jpg`, `-1` or `-2`) only when a detail decides your call.
3. Judge each row like a design director looking at three stills, against this list. In the
   2026-12-05 review 311 of 4,800 passing patterns were sent back, most for these:
   - **The subject is too small.** A small object in a large, dark or empty page. The subject fills
     most of the frame: a figure at least about 60% of the viewport height, a scene that reaches
     the edges.
   - **The type is too small.** Display type is large (a headline at least about 8% of the
     viewport height); a paragraph is set large enough to read in a 1280-wide frame.
   - **A frame that is nearly black or nearly empty** (under about 15% of its pixels painted), or
     **three frames that could be one.** The stops must be three clearly different, well-composed
     pictures, with a clear change between them. A row whose frames differ by a few percent is a
     defect unless the difference is plain to the eye.
   - **An effect too fine to see.** Hairlines, a 3% zoom, a 1% shift: a still must show it.
   - **Copy over art, or anything broken.** Text that crosses a bright or busy area sits on a
     scrim or moves off it; nothing is clipped by the viewport edge, overlapping other content,
     cramped or garbled (z-fighting, smeared text, missing image, half-drawn scene); copy is
     legible in every frame where it is meant to be read.
   - **Off brief.** The pattern does not show what its brief describes; name the part that is
     missing. The first frame of a click or drag row is the state before the press, and the middle
     frame of a transition is mid-motion: judge the end state by the last frame.
4. Do not fix anything and do not rerun the gate. If a sheet image is missing or a pattern has no
   frames, say so in your report.

Report at the end, and nothing else:

- One line per defect: `<id> — what is wrong — frame (0, 1 or 2) — broken | weak | off-brief`, with
  the concrete evidence you saw (for example the changed and painted numbers from the sheet
  line, or what is small, empty or illegible).
- One final line: `<n> rows looked right out of <m>`.

Keep each defect line to one sentence. A row that passes this list is not reported.
