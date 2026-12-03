/**
 * Layered curtain parallax: three translucent colored veil layers slide upward at distinct
 * scroll speeds, progressively uncovering a bright editorial centerpiece beneath them.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the veils lag behind scroll
const VEIL_STARTS = [0, -8, -16]; // initial yPercent offsets so all three rims show at scroll 0
const VEIL_DURATIONS = [1.0, 0.84, 0.68]; // shorter duration = faster upward parallax exit
const VEIL_END_Y = -108; // yPercent once a veil clears the top edge of the viewport
const CENTERPIECE_SCALE_FROM = 0.92; // subtle zoom-in on the centerpiece as curtains part
// ---------------------------------------------------------------------------------------------

const veils = gsap.utils.toArray('[data-veil]');
const centerpiece = document.querySelector('[data-centerpiece]');
const hud = document.querySelector('[data-hud]');

veils.forEach((veil, index) => {
  gsap.set(veil, { yPercent: VEIL_STARTS[index] ?? 0 });
});
gsap.set(centerpiece, { scale: CENTERPIECE_SCALE_FROM, y: 26 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      hud.textContent = `REVEAL ${String(Math.round(self.progress * 100)).padStart(2, '0')}%`;
    },
  },
});

const track = { value: 0 };
timeline.to(track, { value: 1, duration: 1 }, 0);

veils.forEach((veil, index) => {
  timeline.to(veil, { yPercent: VEIL_END_Y, duration: VEIL_DURATIONS[index] ?? 1 }, 0);
});

timeline.to(centerpiece, { scale: 1, y: 0, duration: 1, ease: 'power1.out' }, 0);
