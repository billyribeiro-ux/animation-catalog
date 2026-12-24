# Inserts the curation paragraph into README.md's hand-written Status section (above the AUTO
# block) and refreshes its "Counts at" line. The build rewrites only the AUTO part, so this
# text stays.
#   python3 /tmp/catalog-curate/readme-status.py "<sent back>" "<HH:MM UTC on 2026-12-05>"
import sys

README = '/Users/billyribeiro/clones/animation-catalog/README.md'
sent_back, stamp = sys.argv[1], sys.argv[2]
text = open(README, encoding='utf-8').read()
anchor = "and what this review taught is in its list of bugs the gate keeps catching.\n"
assert anchor in text, 'anchor paragraph not found'
paragraph = f"""
Curation for strength came later the same day, after the owner asked for "literally the best of
your best patterns". The newest 100 of every category were read for repeats: a strength judge
graded each pattern, two more judges ruled pair by pair on every pair a text search raised, and
the pairs the two disagreed on were ruled by eye from the frames. 94 patterns were retired, 86
that repeated a better one and 8 too small to read (transition 43, text 12, canvas 9, ui 8, gl 7,
pointer 6, image 5, scroll 4), and each was replaced by a new idea, so every category stays at
600. One idea has one slot in the whole catalog: the namers had converged on one small pool of
mechanisms, 66 ideas were dropped as repeats before or after they were built, and where the
newer of two twins was the stronger, the older one was retired instead. The older 500 of each
category were not read for strength in this round. Every replacement was read by eye before it was kept; {sent_back} of the 94 went back to its author at least once, and the reasons that recurred are now in
the category notes. Fourteen further patterns that the strength judge called filler were rebuilt
in place, and three were renamed into the canonical id their retired twin had held
(`canvas.mandelbrot-zoom`, `canvas.confetti-cannon`, `ui.lightbox`). Two gate changes came out
of the round: the GSAP clock patch is applied only to patterns that load GSAP (intercepting a
CSS-only pattern's requests made its cross-document view transition abort in three runs of
four), and a scroll pattern is warned when two neighbouring stops differ by under 1%.
"""
start = text.index(anchor) + len(anchor)
assert 'Curation for strength' not in text, 'already inserted'
text = text[:start] + paragraph + text[start:]
old_counts = 'Counts at 13:45 UTC on 2026-12-05.'
assert old_counts in text, 'counts line not found'
text = text.replace(old_counts, f'Counts at {stamp}.')
open(README, 'w', encoding='utf-8').write(text)
print('README Status updated')
