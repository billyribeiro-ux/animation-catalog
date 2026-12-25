/**
 * Etymology root tree: a scroll-scrubbed timeline inks a word's family tree into an SVG.
 * Branches draw outward from the Proto-Indo-European root, dated nodes arrive as their lines
 * reach them, and the modern English headword lands last, under the finished tree.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the ink lags behind the scroll
// ---------------------------------------------------------------------------------------------

const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const era = document.querySelector('[data-era]');

// Draw-on strokes: measure once, park each path at full offset.
const drawables = [...document.querySelectorAll('[data-draw]')];
drawables.forEach((path) => {
  const length = path.getTotalLength();
  path.style.strokeDasharray = `${length}`;
  path.style.strokeDashoffset = `${length}`;
});

// Timeline spans 0–1 so scroll progress maps onto it directly. Every node label finishes its
// arrival before progress 0.5, so the middle capture always lands on settled text.
const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: p });
      era.textContent =
        p < 0.16 ? 'c. 4500 BCE · the root alone'
        : p < 0.5 ? 'branches put out · 1400 BCE – 800 CE'
        : p < 0.72 ? 'old French hands the line on · c. 1150'
        : 'the word lands · c. 1300';
    },
  },
});

const nodeIn = (id, at) =>
  tl.fromTo(id, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.08, ease: 'power2.out' }, at);

tl.to('#b-latin', { strokeDashoffset: 0, duration: 0.18 }, 0.02)
  .to('#b-sanskrit', { strokeDashoffset: 0, duration: 0.2 }, 0.06)
  .to('#b-of', { strokeDashoffset: 0, duration: 0.16 }, 0.2)
  .to('#b-frankish', { strokeDashoffset: 0, duration: 0.2 }, 0.22);
nodeIn('#n-latin', 0.14);
nodeIn('#n-sanskrit', 0.2);
nodeIn('#n-of', 0.3);
nodeIn('#n-frankish', 0.36);
tl.to('#p-royal', { strokeDashoffset: 0, duration: 0.14 }, 0.52)
  .fromTo('#hw-halo', { opacity: 0, scale: 0.85, transformOrigin: '380px 800px' }, { opacity: 1, scale: 1, duration: 0.16, ease: 'power2.out' }, 0.68)
  .fromTo('#headword', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.14, ease: 'power3.out' }, 0.72)
  .to('#hw-underline', { strokeDashoffset: 0, duration: 0.08 }, 0.86)
  .fromTo('#headmeta', { opacity: 0 }, { opacity: 1, duration: 0.08 }, 0.88);
