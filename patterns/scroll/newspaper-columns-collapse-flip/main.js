/**
 * Broadside collapses into a single column with a FLIP transition.
 *
 * The article is laid out as a three-column broadside. Once fonts are ready the grid is
 * switched to one centered readable column and FLIP records the difference; a scrubbed
 * ScrollTrigger plays the Flip timeline as the section travels into focus, so the blocks
 * fly from their column positions into the stacked layout with a stagger. The fold also
 * fades the column rules out and grows the body type from newspaper scale to reading
 * scale. Because the class switch happens once at load, the document height never
 * changes while the scrub runs.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(ScrollTrigger, Flip);

// --- Tunables ---------------------------------------------------------------------------------
const STAGGER = 0.06; // seconds between blocks starting their flight
const FOLD_EASE = 'power2.inOut';
const FOLD_START = 'top 60%'; // section position where the fold begins
const FOLD_END = 'top -10%'; // section position where the fold completes
const SCRUB = 0.6; // seconds the fold lags behind the scroll
const TYPE_FROM = '12.4px'; // newspaper body size
const TYPE_TO = '15px'; // single-column reading size
// ---------------------------------------------------------------------------------------------

document.fonts.ready.then(() => {
  const broadside = document.querySelector('.broadside');
  const items = gsap.utils.toArray('.broadside > *');
  const colTexts = gsap.utils.toArray('.broadside .col p');
  const cols = gsap.utils.toArray('.broadside .col');

  const state = Flip.getState(items);
  broadside.classList.add('single');

  const tl = gsap.timeline();
  tl.add(
    Flip.from(state, {
      targets: items,
      duration: 1,
      ease: FOLD_EASE,
      stagger: STAGGER,
    }),
    0
  );
  tl.to(
    cols,
    {
      borderLeftColor: 'rgba(32, 29, 23, 0)',
      duration: 0.45,
      ease: 'power1.out',
    },
    0.1
  );
  tl.fromTo(
    colTexts,
    { fontSize: TYPE_FROM, lineHeight: 1.62 },
    { fontSize: TYPE_TO, lineHeight: 1.7, duration: 1, ease: FOLD_EASE },
    0
  );

  ScrollTrigger.create({
    trigger: '.broadside',
    start: FOLD_START,
    end: FOLD_END,
    scrub: SCRUB,
    animation: tl,
  });
});
