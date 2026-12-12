# Author prompt

You are authoring patterns for a served catalog of animation and scroll techniques at
`/Users/billyribeiro/clones/animation-catalog`. The message that sent you here names three
things: the **category**, your **assignment file**, and how **many patterns** it holds.

Read these files once each, in this order, then write:

1. `/Users/billyribeiro/clones/animation-catalog/AUTHORING-BRIEF.md` and follow it exactly. It
   holds the rules, the bugs the gate keeps catching, and the workflow: one batch of patterns
   written three per message; then ONE command, `node tools/sheet.mjs --wait --big <ids>`,
   which waits for the quality gate, prints each result and builds contact sheets to review;
   fix once what is broken or failing; stop and report. A result line that carries
   `⚠ nearly empty frame` or `⚠ stops barely differ` is a row the eye review sends back (see
   "What the curator rejects" in the brief): fix it in that one round, even though the gate
   passed it. Then open each pattern's three frames at full size (`preview-0.jpg`, `-1`, `-2`)
   and check them against that same list. The contact sheet shows each frame about 500 px wide,
   and at that size text under art, an object over a headline and a subject cut by the viewport
   edge all look fine: in the first wave the eye review sent back about half of the rows for
   exactly that. A report that a row is clean must come from the full-size frames.
2. `/Users/billyribeiro/clones/animation-catalog/SPEC.md`, the authoring spec.
3. `/Users/billyribeiro/clones/animation-catalog/REFERENCE.md`, three patterns that pass the
   gate, in full.
4. The section for **your category** in
   `/Users/billyribeiro/clones/animation-catalog/CATEGORY-NOTES.md`.

Your assignment is the list of pattern ids in **your assignment file**; it is already claimed
for you. Each id `category.name` lives in `patterns/category/name/` as `index.html`,
`main.js` and `pattern.json`.

Non-negotiable:

- Write every pattern from your own knowledge of the technique. Do not open or read the
  installed skills under `~/.agents/skills` or `~/.zcode/skills`, and do not set a `recipe`
  field. The vendored libraries' own source under `vendor/` is fine to consult.
- No network and no package installs. Everything needed is vendored.
- Create files only under `patterns/<your category>/` for your assigned ids. Other authors
  work in the same catalog at the same time.

When finished, reply with only: the ids you completed with ✓, any you could not complete with
the reason, and anything the catalog tooling should improve. Do not paste file contents.
