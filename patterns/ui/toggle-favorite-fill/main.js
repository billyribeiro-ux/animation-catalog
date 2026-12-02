/**
 * Favorite toggle filling from the bottom.
 *
 * A dual-wave liquid group clipped to the heart silhouette rises smoothly from bottom to top
 * while undulating horizontally, finishing with a subtle elastic heart pulse and ring burst.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FILL_DURATION = 1.8; // seconds for the liquid level to rise from empty to full
const WAVE_TRAVEL = 80; // px horizontal wave shift during the fill
const BASE_COUNT = 248; // initial collector bookmark count
const PEAK_SCALE = 1.1; // elastic pop scale when the heart fills to the top
// ---------------------------------------------------------------------------------------------

const toggle = document.querySelector('[data-toggle]');
const stage = document.querySelector('[data-stage]');
const heartWrap = document.querySelector('[data-heart-wrap]');
const outline = document.querySelector('[data-outline]');
const liquid = document.querySelector('[data-liquid]');
const waveFront = document.querySelector('[data-wave-front]');
const waveBack = document.querySelector('[data-wave-back]');
const ring = document.querySelector('[data-ring]');
const sparks = [...document.querySelectorAll('[data-spark]')];
const label = document.querySelector('[data-label]');
const sub = document.querySelector('[data-sub]');
const meter = document.querySelector('[data-meter]');
const countEl = document.querySelector('[data-count]');

gsap.set(heartWrap, { transformOrigin: '50px 50px' });
gsap.set(ring, { transformOrigin: '50px 50px', scale: 0.55, opacity: 0 });
gsap.set(liquid, { y: 84 });

let favorited = false;
let activeTl = null;

function setFavorite(next) {
  favorited = next;
  toggle.setAttribute('aria-pressed', String(favorited));
  if (activeTl) activeTl.kill();

  const tl = gsap.timeline();
  activeTl = tl;

  if (favorited) {
    label.textContent = 'Filling favorite...';
    sub.textContent = 'Adding edition to your saved shelf';

    // Liquid rises cleanly from bottom (y: 84) to completely full (y: -8).
    tl.to(liquid, { y: -8, duration: FILL_DURATION * 0.82, ease: 'power1.inOut' }, 0)
      .fromTo(waveFront, { x: 0 }, { x: -WAVE_TRAVEL, duration: FILL_DURATION * 0.85, ease: 'sine.inOut' }, 0)
      .fromTo(waveBack, { x: -24 }, { x: WAVE_TRAVEL * 0.75, duration: FILL_DURATION * 0.85, ease: 'sine.inOut' }, 0)
      .to(meter, { scaleX: 1, duration: FILL_DURATION * 0.82, ease: 'power1.inOut' }, 0)
      .to(outline, { stroke: '#d63847', duration: FILL_DURATION * 0.6, ease: 'power2.out' }, 0.15)
      .to(toggle, { borderColor: '#e8a2a9', backgroundColor: '#fff5f6', duration: FILL_DURATION * 0.7, ease: 'power2.out' }, 0.1)
      .to(stage, { backgroundColor: '#f9ebec', borderColor: '#ecc5c9', duration: FILL_DURATION * 0.7, ease: 'power2.out' }, 0.1)
      .to(heartWrap, { scale: PEAK_SCALE, duration: 0.22, ease: 'power2.out' }, FILL_DURATION * 0.72)
      .to(heartWrap, { scale: 1, duration: 0.36, ease: 'elastic.out(1.2, 0.45)' }, FILL_DURATION * 0.84)
      .fromTo(
        ring,
        { scale: 0.65, opacity: 0.75 },
        { scale: 1.18, opacity: 0, duration: 0.55, ease: 'power2.out' },
        FILL_DURATION * 0.72,
      )
      .fromTo(
        sparks,
        { scale: 0, opacity: 1 },
        { scale: 1.25, opacity: 0, duration: 0.5, stagger: 0.03, ease: 'power2.out', transformOrigin: '50% 50%' },
        FILL_DURATION * 0.74,
      )
      .call(
        () => {
          label.textContent = 'Saved to collection';
          sub.textContent = 'Edition 05 is pinned to your favorites';
          countEl.textContent = `${BASE_COUNT + 1} COLLECTORS`;
        },
        null,
        FILL_DURATION * 0.8,
      );
  } else {
    tl.to(liquid, { y: 84, duration: FILL_DURATION * 0.65, ease: 'power2.inOut' }, 0)
      .to(waveFront, { x: 0, duration: FILL_DURATION * 0.65, ease: 'sine.inOut' }, 0)
      .to(meter, { scaleX: 0, duration: FILL_DURATION * 0.65, ease: 'power2.inOut' }, 0)
      .to(outline, { stroke: '#c6bbae', duration: 0.45, ease: 'power2.out' }, 0.1)
      .to(toggle, { borderColor: '#d9d0c0', backgroundColor: '#ffffff', duration: 0.45 }, 0)
      .to(stage, { backgroundColor: '#f4efe6', borderColor: '#e4ddd0', duration: 0.45 }, 0)
      .call(
        () => {
          label.textContent = 'Save to collection';
          sub.textContent = 'Tap the heart to fill and bookmark';
          countEl.textContent = `${BASE_COUNT} COLLECTORS`;
        },
        null,
        FILL_DURATION * 0.55,
      );
  }
}

toggle.addEventListener('click', () => setFavorite(!favorited));
