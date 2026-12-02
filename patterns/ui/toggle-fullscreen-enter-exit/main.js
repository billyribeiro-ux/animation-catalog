/**
 * Fullscreen enter and exit toggle.
 *
 * GSAP Flip captures the framed viewer rect before toggling it to fixed full-viewport bounds,
 * animating position, size and border-radius seamlessly while the four SVG corner brackets
 * rotate 180 degrees to invert between expand and compress glyphs.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.75; // seconds for the viewport expand/collapse transition
const EASE = 'power2.inOut'; // smooth symmetrical curve keeping mid-flight clear
const CORNER_SHIFT = 2.4; // px inward travel of each SVG bracket as it inverts
const IMAGE_ZOOM = 1.09; // subtle image zoom during fullscreen immersion
// ---------------------------------------------------------------------------------------------

const viewer = document.querySelector('[data-viewer]');
const art = document.querySelector('[data-art]');
const meta = document.querySelector('[data-meta]');
const toggle = document.querySelector('[data-toggle]');
const label = document.querySelector('[data-label]');
const hudState = document.querySelector('[data-hud-state]');
const hudSize = document.querySelector('[data-hud-size]');
const modeReadout = document.querySelector('[data-mode-readout]');

const corners = {
  tl: document.querySelector('[data-corner="tl"]'),
  tr: document.querySelector('[data-corner="tr"]'),
  bl: document.querySelector('[data-corner="bl"]'),
  br: document.querySelector('[data-corner="br"]'),
};

gsap.set([corners.tl, corners.tr, corners.bl, corners.br], { transformOrigin: '50% 50%' });

let expanded = false;

function setFullscreen(next) {
  expanded = next;
  toggle.setAttribute('aria-pressed', String(expanded));

  const state = Flip.getState(viewer, { props: 'borderRadius' });
  viewer.classList.toggle('is-fullscreen', expanded);

  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    scale: false,
    simple: true,
    onUpdate() {
      const rect = viewer.getBoundingClientRect();
      const pct = Math.round((rect.width / window.innerWidth) * 100);
      hudState.textContent = expanded ? `FULLSCREEN · ${pct}%` : `STAGE VIEW · ${pct}%`;
      hudSize.textContent = `${Math.round(rect.width)} × ${Math.round(rect.height)} px · ${expanded ? 'Edge to Edge' : 'Framed Canvas'}`;
    },
  });

  gsap.to(art, {
    scale: expanded ? IMAGE_ZOOM : 1.03,
    duration: DURATION,
    ease: EASE,
  });

  gsap.to(meta, {
    autoAlpha: expanded ? 0.15 : 1,
    x: expanded ? -28 : 0,
    duration: DURATION * 0.65,
    ease: 'power2.out',
  });

  // Invert the four corner brackets from outward expand chevrons to inward compress chevrons.
  const rot = expanded ? 180 : 0;
  const shift = expanded ? CORNER_SHIFT : 0;
  gsap.to(corners.tl, { rotation: rot, x: shift, y: shift, duration: DURATION * 0.85, ease: EASE });
  gsap.to(corners.tr, { rotation: rot, x: -shift, y: shift, duration: DURATION * 0.85, ease: EASE });
  gsap.to(corners.bl, { rotation: rot, x: shift, y: -shift, duration: DURATION * 0.85, ease: EASE });
  gsap.to(corners.br, { rotation: rot, x: -shift, y: -shift, duration: DURATION * 0.85, ease: EASE });

  label.textContent = expanded ? 'Exit Fullscreen' : 'Fullscreen';
  modeReadout.textContent = expanded ? 'FULLSCREEN' : 'FRAMED';
}

toggle.addEventListener('click', () => setFullscreen(!expanded));

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && expanded) setFullscreen(false);
});
