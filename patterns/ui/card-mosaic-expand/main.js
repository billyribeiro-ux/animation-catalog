/**
 * Card mosaic expand: clicking any tile expands it to a 2x2 span within a dense CSS Grid
 * mosaic while GSAP Flip smoothly reflows every sibling tile around it and reveals the
 * expanded card's technical specifications.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.55; // seconds for the grid tiles to expand and reflow
const EASE = 'power2.inOut'; // curve keeping mid-reflow mosaic movement unmistakable
const DETAIL_DELAY = 0.42; // seconds after expansion begins before specs fade into view
// ---------------------------------------------------------------------------------------------

const mosaic = document.querySelector('[data-mosaic]');
const tiles = [...document.querySelectorAll('[data-mosaic-card]')];

let expandedTile = null;
let animating = false;

function toggleTile(tile) {
  if (animating) return;
  animating = true;

  const state = Flip.getState(tiles);
  const opening = expandedTile !== tile;

  if (expandedTile) expandedTile.classList.remove('is-expanded');
  if (opening) {
    tile.classList.add('is-expanded');
    mosaic.classList.add('has-expanded');
    expandedTile = tile;
  } else {
    mosaic.classList.remove('has-expanded');
    expandedTile = null;
  }

  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
    nested: true,
    onComplete: () => {
      animating = false;
    },
  });

  if (opening) {
    const details = tile.querySelectorAll('.tile-detail, .tile-specs, .tile-close');
    gsap.fromTo(
      details,
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: DURATION * 0.55, stagger: 0.08, delay: DETAIL_DELAY, ease: 'power2.out' },
    );
  }
}

tiles.forEach((tile) => {
  tile.addEventListener('click', () => toggleTile(tile));
});
