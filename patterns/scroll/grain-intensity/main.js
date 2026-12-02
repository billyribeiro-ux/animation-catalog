/**
 * Grain intensity: a fixed film-grain layer grows from a whisper to heavy, coarse grit as
 * the page scrolls. Opacity, grain size and a slow drift of the noise sheet all follow
 * scroll progress, and a stock/ISO readout counts the "film speed" up with it, so the page
 * visibly darkens in texture as the story moves.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the grain lags behind the scroll
const GRAIN_MIN = 0.05; // layer opacity at the top of the page
const GRAIN_MAX = 0.5; // layer opacity at the end
const SIZE_FROM = 320; // noise tile size in px at the top (fine grain)
const SIZE_TO = 140; // noise tile size at the end (finer, denser grain)
const DRIFT = 140; // px the noise sheet drifts diagonally over the full scroll
const ISO_FROM = 200; // displayed film speed at the top
const ISO_TO = 6400; // displayed film speed at the end
// ---------------------------------------------------------------------------------------------

const grain = document.querySelector('[data-grain]');
const iso = document.querySelector('[data-iso]');
const amount = document.querySelector('[data-amount]');
const fill = document.querySelector('[data-fill]');

const lerp = (a, b, t) => a + (b - a) * t;

function apply(progress) {
  grain.style.opacity = lerp(GRAIN_MIN, GRAIN_MAX, progress).toFixed(3);
  grain.style.backgroundSize = `${Math.round(lerp(SIZE_FROM, SIZE_TO, progress))}px`;
  grain.style.backgroundPosition = `${Math.round(progress * DRIFT)}px ${Math.round(-progress * DRIFT * 0.6)}px`;
  const speed = Math.round(lerp(ISO_FROM, ISO_TO, progress) / 100) * 100;
  iso.textContent = `ISO ${String(speed).padStart(4, '0')}`;
  amount.textContent = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;
}

const state = { progress: 0 };
gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '.content',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
}).to(state, { progress: 1, onUpdate: () => apply(state.progress) }, 0);
apply(0);
