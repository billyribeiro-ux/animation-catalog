/**
 * Grid to list flip. A Flip state is taken on the six entries, the collection
 * container switches its layout class, and Flip.from carries every entry from its
 * grid card rect to its list row rect (and back), so the two layouts read as one
 * continuous morph instead of a re-render. The segmented toggle's indicator
 * slides to whichever mode is active.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP = 2.2; // seconds the grid-to-list morph takes
const EASE = 'power3.inOut'; // shared morph curve
// ---------------------------------------------------------------------------------------------

const collection = document.querySelector('.collection');
const entries = gsap.utils.toArray('.entry');
const segs = gsap.utils.toArray('.seg');
const ind = document.querySelector('.ind');
let mode = 'grid';
let busy = false;

function placeInd(tween) {
  const seg = segs.find((s) => s.dataset.mode === mode);
  gsap.to(ind, {
    x: seg.offsetLeft,
    width: seg.offsetWidth,
    duration: tween ? 0.55 : 0,
    ease: 'power3.inOut',
  });
}

function request(next) {
  if (busy || next === mode) return;
  busy = true;
  mode = next;

  const state = Flip.getState(entries);
  collection.classList.toggle('grid', next === 'grid');
  collection.classList.toggle('list', next === 'list');

  segs.forEach((seg) => seg.classList.toggle('active', seg.dataset.mode === next));
  placeInd(true);

  if (next === 'list') {
    const descs = entries.map((entry) => entry.querySelector('.desc'));
    gsap.fromTo(descs, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.5, delay: 0.35, ease: 'power2.out', stagger: 0.05 });
  }

  Flip.from(state, {
    duration: FLIP,
    ease: EASE,
    absolute: true,
    onComplete() {
      busy = false;
    },
  });
}

segs.forEach((seg) => seg.addEventListener('click', () => request(seg.dataset.mode)));
document.fonts.ready.then(() => placeInd(false));
