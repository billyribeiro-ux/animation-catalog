/**
 * View Transitions API circular clip reveal.
 *
 * Calls document.startViewTransition() to snapshot the outgoing and incoming views, then
 * animates ::view-transition-new(root) with a Web Animations API clip-path circle expanding
 * from the click coordinates out to the farthest corner of the viewport.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2200; // milliseconds for the circle to sweep to the farthest corner
const EASING = 'cubic-bezier(0.45, 0, 0.55, 1)'; // even radial velocity across mid-flight
// ---------------------------------------------------------------------------------------------

const VIEWS = {
  solstice: {
    editionLabel: 'Edition 01 · Solstice Daylight',
    kicker: 'Daylight Monograph',
    heading: 'Solar <em>archive</em>',
    lede: 'High-noon coastal exposures printed on warm cotton rag. Switch editions to reveal the nocturnal issue expanding radially from the exact point of contact.',
    btnLabel: 'Reveal Eclipse Edition →',
    caption: 'Plate I · Amber Dunes · 12:14 UTC',
    coords: 'Azimuth 178° · Elevation 64°',
  },
  eclipse: {
    editionLabel: 'Edition 02 · Eclipse Nocturne',
    kicker: 'Nocturnal Monograph',
    heading: 'Lunar <em>archive</em>',
    lede: 'Long-exposure twilight studies recorded under deep indigo horizons. Trigger the button again to expand the daylight issue back across the viewport.',
    btnLabel: 'Return to Solstice Edition →',
    caption: 'Plate II · Deep Horizon · 02:48 UTC',
    coords: 'Azimuth 312° · Elevation 19°',
  },
};

const root = document.documentElement;
const trigger = document.querySelector('[data-circle-trigger]');
const editionLabel = document.querySelector('[data-edition-label]');
const kicker = document.querySelector('[data-kicker]');
const heading = document.querySelector('[data-heading]');
const lede = document.querySelector('[data-lede]');
const btnLabel = document.querySelector('[data-btn-label]');
const caption = document.querySelector('[data-caption]');
const coords = document.querySelector('[data-coords]');

let current = 'solstice';
let busy = false;

function applyView(next) {
  const data = VIEWS[next];
  root.dataset.edition = next;
  editionLabel.textContent = data.editionLabel;
  kicker.textContent = data.kicker;
  heading.innerHTML = data.heading;
  lede.textContent = data.lede;
  btnLabel.textContent = data.btnLabel;
  caption.textContent = data.caption;
  coords.textContent = data.coords;
  current = next;
}

function transitionToNext(event) {
  if (busy) return;
  const next = current === 'solstice' ? 'eclipse' : 'solstice';

  if (!document.startViewTransition) {
    applyView(next);
    return;
  }

  busy = true;
  const rect = trigger.getBoundingClientRect();
  const x = event.clientX || rect.left + rect.width / 2;
  const y = event.clientY || rect.top + rect.height / 2;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  const vt = document.startViewTransition(() => {
    applyView(next);
  });

  vt.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`],
        },
        {
          duration: DURATION,
          easing: EASING,
          fill: 'both',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    })
    .catch(() => {});

  vt.finished.finally(() => {
    busy = false;
  });
}

trigger.addEventListener('click', transitionToNext);
