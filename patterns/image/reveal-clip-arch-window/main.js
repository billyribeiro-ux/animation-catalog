/**
 * Arch window reveal. A hairline outline of the vault draws itself first, then a clipped
 * layer blooms from a single point at the centre of the sheet until the arch meets the
 * outline. The opening is one inset() clip whose top corner radius is always half the
 * current width, so it stays a true semicircular vault at every point of the bloom, and a
 * terracotta rim layer runs a few beats ahead of the photograph to give the opening an edge.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the bloom lags behind the scroll
const OUTLINE_DRAW = 0.12; // share of the timeline spent drawing the hairline arch
const BLOOM_START = 0.08; // where the clip bloom begins on the timeline
const BLOOM_DURATION = 0.56; // share of the timeline the bloom takes
const RIM_LEAD = 0.18; // how far the terracotta rim leads the photograph, as a share of progress
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const arch = document.querySelector('[data-arch]');
const clipEl = document.querySelector('[data-clip]');
const rim = document.querySelector('[data-rim]');
const photo = document.querySelector('[data-photo]');
const seed = document.querySelector('[data-seed]');
const archPath = document.querySelector('[data-arch-path]');
const readout = document.querySelector('[data-readout]');

let timeline = null;

// The clip is built by hand from a single progress value: GSAP will not reliably interpolate
// an inset() string that carries a round clause, so every tick recomputes the opening. The
// top corner radius is always half the current width, which keeps the vault semicircular.
function build() {
  if (timeline) {
    timeline.scrollTrigger.kill();
    timeline.kill();
  }
  const width = arch.clientWidth;
  const height = arch.clientHeight;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const archClip = (p) => {
    const insetY = (height / 2) * (1 - p);
    const insetX = (width / 2) * (1 - p);
    const radius = (width / 2) * p;
    return `inset(${insetY.toFixed(1)}px ${insetX.toFixed(1)}px ${insetY.toFixed(1)}px ${insetX.toFixed(1)}px round ${radius.toFixed(1)}px ${radius.toFixed(1)}px 0px 0px)`;
  };

  const bloom = { p: 0 };
  const apply = () => {
    const clipP = easeInOut(bloom.p);
    const rimP = easeInOut(Math.min(1, bloom.p * (1 + RIM_LEAD)));
    rim.style.clipPath = archClip(rimP);
    clipEl.style.clipPath = archClip(clipP);
  };

  // Starting states live outside the scrubbed timeline so the first frame never flashes them.
  gsap.set(photo, { scale: 1.07, transformOrigin: '50% 55%' });
  gsap.set(archPath, { drawSVG: '0%' });
  apply();

  timeline = gsap.timeline({
    defaults: { duration: 1, ease: 'none' },
    scrollTrigger: {
      trigger: hero,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      },
    },
  });

  timeline
    .fromTo(archPath, { drawSVG: '0%' }, { drawSVG: '100%', duration: OUTLINE_DRAW, ease: 'power2.inOut' }, 0)
    .fromTo(bloom, { p: 0 }, { p: 1, duration: BLOOM_DURATION, ease: 'none', onUpdate: apply }, BLOOM_START)
    .to(photo, { scale: 1, duration: BLOOM_DURATION, ease: 'power2.out' }, BLOOM_START)
    .to(seed, { autoAlpha: 0, duration: 0.06, ease: 'none' }, BLOOM_START + 0.04);
}

build();

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 150);
});
