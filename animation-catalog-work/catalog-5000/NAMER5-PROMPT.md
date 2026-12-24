# Naming ideas for the 5,000 round (new animation patterns for the Motion Catalog)

You propose ideas. You write no pattern and change nothing in the catalog.

The catalog at `/Users/billyribeiro/clones/animation-catalog` holds 4,800 patterns, 600 in each
of eight categories (`scroll`, `gl`, `text`, `image`, `transition`, `canvas`, `pointer`, `ui`).
It is growing to 5,000 with 200 new ones, and the bar for them is the highest the catalog has
had: patterns of the kind an award-winning site (site of the day, developer award) is built
around. Each must be a pattern **nobody can already find in the catalog**.

Your task names the category and your output file.

## What you read (once each)

1. `/Users/billyribeiro/clones/animation-catalog-work/catalog-5000/allnames.txt`: every id on
   disk, one a line. An idea that repeats one of these is wasted, so read it before you think.
2. `/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/AUTHOR-NOTES.md`: the eighty
   defects the eye review has sent back. A pattern that would fall to one is a weak idea.
3. Your category's section of `/Users/billyribeiro/clones/animation-catalog/CATEGORY-NOTES.md`.

## What a pattern is

One small self-contained page (about 150 to 300 lines: HTML, a module script, a `pattern.json`)
showing one motion technique in a real-looking site section. Libraries vendored: GSAP 3.15 with
its plugins (ScrollTrigger, SplitText, Flip, DrawSVG, ScrambleText, Draggable, InertiaPlugin,
MorphSVG, MotionPath, CustomEase, Observer, Physics2D), Lenis, three.js 0.180 (the core build and
its add-ons only) and OGL. Fonts: Inter, Mona Sans (weight and width axes), Lora. No network, no
images besides the catalog's own abstract artwork. The page must pass a quality gate in headless
Chromium 158 at 1280x720, which takes three stills: for `scroll` at the top, the middle and the
end of the scroll range; for `time` three moments after load; for `hover` about one and two
seconds after the pointer reaches its target; for `click` before the click, then about 1 and 2
seconds after (the author can set these gaps); for `drag` halfway and at the end of the drag; for
`type` half the text typed and all of it. The gallery also plays it inside a card 391 by 220.

## The bar an idea must clear

- **A signature moment.** One motion a visitor would remember, large in the frame: the subject
  stands about half the frame's height or more, a headline at least 8% of the frame's height.
- **A mechanism.** Something really happens (a fold, a pour, a stitch, a refraction, a reorder),
  not a fade, a slide or a parallax with new colours.
- **Three stills that are three pictures.** First, middle and last each show a different state
  of the subject; the last is the finished state.
- **Nothing on disk shows the same scene with the same action.** The same action in another skin
  is a repeat too (a fox's tongue beside a frog's). The same scene with another action is not.
- **Craft in the page around it.** Real typography, real copy, a palette chosen for the idea.

## Where the room is (2026-12-21)

The generic families are full: parallax and depth layers, scroll velocity skew and blur, every
kind of curtain, wipe, slat and tile reveal, split-flap boards, marquees, hover fills and button
micro-interactions, magnetic cursors and cursor trails, image trails, text scrambles and
split-text line reveals, the common WebGL post effects, the common shader families, and hundreds
of small craft and nature scenes. Do not add to a family unless the motion is plainly new.

Room that is real:

1. **The current platform, which the catalog barely uses.** Proven in the gate's own Chromium
   (158): View Transitions (class groups, `types`, `::view-transition-group()` keyframes, the
   Navigation API with `pagereveal` and `pageswap`), `@starting-style` with
   `transition-behavior: allow-discrete` (CSS-only enter and exit animations for popovers,
   dialogs, menus), scroll-state container queries (`@container scroll-state(stuck: top)`),
   CSS anchor positioning (anchor-name, `anchor()`, `anchor-center`, `position-try-fallbacks`),
   `corner-shape` (squircle, scoop, notch, bevel, `superellipse()`, animatable, per corner),
   `clip-path: shape()`, `clip-path` interpolation between function types, scroll-driven
   animations (`animation-timeline: scroll()` and `view()` with `animation-range` entry, cover,
   exit; `timeline-scope`), `::scroll-marker`, `::scroll-button`, `scroll-marker-group`,
   `:target-current`, customizable `<select>` (`appearance: base-select`, `::picker(select)`,
   `::checkmark`), `::details-content` with `interpolate-size` and `calc-size()`,
   `field-sizing: content`, typed `attr()`, `sibling-index()` and `sibling-count()`,
   `linear()` easing, `text-wrap: balance` and `pretty`, `text-box`, `zoom` as an animated
   property, `background-clip: border-area`, `string-set` and `target-counter()`, the Typed
   OM (`CSS.px`), `Element.moveBefore()`, Houdini paint worklets (`CSS.paintWorklet` with
   `@property`), Web Audio worklets, `requestVideoFrameCallback`, `getPredictedEvents`, the
   `scrollsnapchange`, `scrollsnapchanging` and `scrollend` events, `light-dark()`, `color-mix()`
   and relative colours. Use one only where it makes a look or a behaviour possible that the
   library route cannot: a CSS twin of a GSAP row is a repeat.
2. **Choreography.** A specific, named sequence across several elements with its own timing
   (what leads, what follows, what overlaps), for a page moment: the hero arriving, a menu, a
   gallery, a product, a story, a detail view.
3. **The looks of the last two years on award sites.** For example refractive "liquid glass"
   surfaces over moving colour, film halation, sprite stacking, parallax-occlusion relief, line
   boil, typographic lockups that rebreak, elastic tethers and threads between things.
4. **Scenes with a true mechanism**, where the eye reads a real process (a machine, a natural
   event, a craft) and a still can show it large. Use them sparingly, and only where no row on
   disk shows that craft or event.

## The rule for repeats (learned the hard way)

- A shared word, material or colour is nothing.
- The same scene and the same action as a pattern on disk, in any category, is a repeat.
- The same action in another skin is a repeat.
- The same scene with another action is not a repeat.
- Within one craft keep one row.
- When in doubt, leave the idea out: a wrong idea costs an author a full pattern and two
  reviews.

## Tools

- `cd /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3 && node ../tools/briefpairs.mjs ../catalog-5000/namer/<category>.txt 0.15 4`
  scores each brief in your file against the summary and tags of every pattern on disk and
  prints the nearest ones with both texts. Run it on your draft, read every neighbour at 0.15 or
  above, and cut or change every idea whose nearest row shows the same scene and action.
- From `/Users/billyribeiro/clones/animation-catalog-work`: `node tools/desc3.mjs <id> [<id> ...]`
  prints a pattern's description, to read a neighbour in full.
- To check a name: `grep -n -i -E "<word>|<word>" /Users/billyribeiro/clones/animation-catalog-work/catalog-5000/allnames.txt`.

## Output

Write your ideas to the output file named in your task, one a line, in this exact form (it is the
catalog's assignment format; a later tool reads the id from it):

```
- `category.name-in-kebab-case` — <drive>. <the site section, in a clause>. <the motion, specific
  and large, and what drives it>. Stills: <first>; <middle>; <last>. <palette and type in a clause>.
```

Each brief is 50 to 80 words on one line (no line breaks inside a line). Name the drive first
(`Scroll`, `Time`, `Hover`, `Click`, `Drag right`, `Type`). The three stills must be three states
of the subject, in the order the gate captures them. Put your best ideas first.

Write 45 to 55 lines. Then append to the same file a block that starts with the line `## why`
holding, for each id, one line: `<id> | nearest: <id on disk or none> | <one clause: what it shows
that no row on disk does>`.

## Non-negotiable

- Ideas from your own knowledge only. Never open anything under `~/.agents/skills` or
  `~/.zcode/skills`.
- No network, no package installs, no git.
- Write only your output file and files under `/Users/billyribeiro/clones/animation-catalog-work/catalog-5000/namer/`.
- Do not read pattern source files; the names, the descriptions and the notes are enough.
- At most 30 messages. When your file is written, stop.

Your final message is the `## why` block and nothing else.
