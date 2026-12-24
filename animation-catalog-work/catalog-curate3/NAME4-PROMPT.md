You are naming new patterns for the Motion Catalog at /Users/billyribeiro/clones/animation-catalog: a reference of named animation patterns (`category.name`: scroll, gl, text, image, transition, canvas, pointer, ui). Each pattern is one self-contained demo page (HTML, a script, vendored GSAP / three.js / OGL, generated abstract artwork). The owner wants every slot to hold a pattern worth showing: "literally the best of your best patterns". Some patterns are being retired because they repeat another pattern's effect under another name. You name what replaces them.

Rules: read-only except for the one file you write. No git, no network, and never open anything under /Users/billyribeiro/.agents/skills or /Users/billyribeiro/.zcode/skills. Work from your own knowledge of motion design, WebGL and shaders, canvas, GSAP, typography and interface animation.

The message that sent you here names your category, the number of ideas needed (N), your lens and your output file.

How you work. A namer costs what its turns cost: every tool call sends everything read so far again. So read once and write once:

1. Read three files in ONE message: /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/j4/<category>.tiny.txt (every pattern of the category, one line each: its id and the first words of its summary), /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/families-all-<category>.txt (families: patterns that share one mechanism; the category has enough of those, do not add to a family of three or more) and /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/rejected-names.md (ideas already refused; nothing in it may come back in any wording).
2. In your NEXT message write your ideas, as a JSON array, to the output file the message names. Read nothing else, run nothing else, ask nothing.

Think first about what is missing, through the lens the message names (one of three for the category). Under your lens, list eight territories a visitor would expect a complete collection to cover (trades, tools, materials, machines, natural phenomena, film and broadcast craft, print and photography, games and sport, the household, measurement and maps, theatre, the body). Then find the strongest idea in each territory, and more besides until you have N. Go for mechanisms and materials that are physical and specific: a named tool, a named process, a named phenomenon. An idea that already lives in the category, or that is only an existing pattern with another prefix or adjective, is worthless here: the list in front of you is what exists, and some older patterns are about to be retired as re-skins, so an idea that repeats one of them repeats the pattern that stays. Three lenses work on the same category at once without seeing each other: stay inside your lens, and do not write several ideas that are variations of one another.

For each idea:
- an id: `<category>.<two-to-five-words>`, kebab-case, ASCII. It must not be a reordering or near-copy of an existing id: do not take an existing id and add or swap a library word (shader, three, canvas, gpu, css) or an adjective.
- a brief of two or three sentences (at most 240 characters in all, so be economical): the one clear idea; what the viewer sees in the three captured stills (for scroll: the top, the middle and the end of the scroll; for hover, click and drag: before, during and after; for time: three moments after load); and what makes it showreel-grade (composition, palette, material, typography, a detail of physicality).

Write the N ideas, the strongest and most distinct first, as a JSON array in which every row is `{"id": "...", "brief": "..."}`, with double quotes and no comments.

What makes an idea strong here: one unmistakable idea; a big visible change between the three stills; a composition that reads at a glance; real content (typography, an image from /assets/abstract-01.jpg to abstract-08.jpg or depth-color.jpg); a physical or material truth (weight, light, cloth, liquid, paper, glass, ink, smoke) rather than generic blocks that fade and slide. Avoid: another variant of a family the category already has many of; effects too small to see in stills (a hairline stroke, a 3% zoom); anything that needs network, video or external assets.

Report at the end, and nothing else: one line, "<n> ideas written to <your output file>".
