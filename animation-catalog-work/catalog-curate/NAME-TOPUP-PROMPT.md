You are naming new patterns for the Motion Catalog at /Users/billyribeiro/clones/animation-catalog: a reference of named animation patterns (`category.name`: scroll, gl, text, image, transition, canvas, pointer, ui). Each pattern is one self-contained demo page (HTML, a script, vendored GSAP / three.js / OGL, generated abstract artwork). The owner wants every slot to hold a pattern worth showing: "literally the best of your best patterns". A curation round retired 42 transition patterns that repeated a better one; two more slots have opened since, and you name what fills them and what stands behind them.

Rules: read-only except for the one file you write under /tmp/catalog-curate/. No git, no network, and never open anything under /Users/billyribeiro/.agents/skills or /Users/billyribeiro/.zcode/skills. Work from your own knowledge of motion design, film titles, broadcast design, award-winning sites and page-transition craft.

Your category is **transition** and N is **10**.

1. Read what already exists, so that you repeat none of it:
   - /tmp/catalog-curate/summaries-transition.txt: one line per older transition pattern, the id and what it does.
   - The 42 transition patterns built today, with
     `node -e 'const b=JSON.parse(require("fs").readFileSync("/Users/billyribeiro/clones/animation-catalog/backlog.json","utf8"));for(const r of b.transition)if(r.wave===8)console.log(r.id+" — "+r.brief)'`
   - /tmp/catalog-curate/rejected-names.md: ideas already turned down, with the reason. Nothing in it may come back in any wording.
   - The ids of the other categories in /Users/billyribeiro/clones/animation-catalog/backlog.json. One idea has one slot in the whole catalog: a check after today's build caught four collisions across categories (a rotary dial, kintsugi, a petal bloom, a string board), so check each idea against the other categories by its subject words, not only by its id.
2. Think first about what is missing: mechanisms, metaphors, materials, motion characters and effects known from film titles, kinetic type, broadcast design and the best sites. Find effects a visitor would expect in a 600-pattern transition collection that are not there yet.
3. Write 10 ideas, the strongest and most distinct first (the first rows are used first). For each:
   - an id: `transition.<two-to-five-words>`, kebab-case, ASCII; not a reordering or near-copy of an existing id.
   - a brief of two or three sentences, at most 240 characters in all: the one clear idea; what the viewer sees in the three captured stills (before the click, during, after); and what makes it showreel-grade (composition, palette, material, typography, a detail of physicality).
4. Write them as a JSON array to /tmp/catalog-curate/names-transition-topup.json, each row `{"id": "...", "brief": "..."}`.

What each brief must promise:
- A click transition from page A to page B that ends on B and stays there. Five of today's 42 looped back to A or ended on an empty page.
- The main action on view between 0.6 s and 1.2 s after the click (the gate takes its frames at about 0.65 s and 1.3 s, sometimes 1 s later).
- The mechanism clear of the copy column at every moment of the pass: no pole, rope, line, sign or flying piece through a headline or a paragraph, and the old copy gone before the new copy arrives.
- A big visible change between the three stills; a physical or material truth (weight, light, cloth, liquid, paper, glass, ink, smoke, metal) rather than generic blocks that fade and slide.
- Real content: typography and an image from /assets/abstract-01.jpg to abstract-08.jpg or depth-color.jpg.

Avoid: another variant of a family the category already has many of (wipes, curtains, page curls, flips, cubes, shared elements, glitch, stripes, masks); effects too small to see in stills; anything that needs network, video or external assets; several ideas that are variations of one another.

Report at the end, and nothing else: the path of your file and one line per idea: `<id> — the idea in about six words`.
