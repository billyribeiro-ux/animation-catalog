/**
 * Circular text. A ring of capitals sits on a circular textPath that fills the circumference
 * exactly — the phrase is measured with a canvas, repeated and then scaled to fit — and the
 * scroll scrubs the ring's rotation while a dashed inner rule runs counter to it.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the rotation trails the scroll
const SPIN_A = 340; // degrees the text ring turns over the full scroll
const SPIN_B = -220; // degrees the dashed rule turns (negative = counter)
const RING_SHARE = 0.38; // ring radius as a share of the smaller viewport side
const FONT_SHARE = 0.047; // base ring font size as a share of the smaller side
const PHRASE = 'TYPE IN ORBIT · TEXT FOLLOWS THE CURVE · ';
const SPACING_EM = 0.16; // letter-spacing of the ring, in em
const FIT_FUDGE = 1.004; // slight overlap so the ring's seam never opens
// ---------------------------------------------------------------------------------------------

const svg = document.querySelector('[data-svg]');
const ringA = document.querySelector('[data-ring-a]');
const ringB = document.querySelector('[data-ring-b]');
const ringPath = document.querySelector('[data-ring-path]');
const ringText = document.querySelector('[data-ring-text]');
const ride = document.querySelector('[data-ride]');
const outer = document.querySelector('[data-outer]');
const dash = document.querySelector('[data-dash]');
const hub = document.querySelector('[data-hub]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const ruler = document.createElement('canvas').getContext('2d');

const layout = () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * RING_SHARE;
  ringPath.setAttribute('d', `M ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy} A ${r} ${r} 0 1 1 ${cx - r} ${cy}`);
  outer.setAttribute('cx', cx);
  outer.setAttribute('cy', cy);
  outer.setAttribute('r', (r + 30).toFixed(1));
  dash.setAttribute('cx', cx);
  dash.setAttribute('cy', cy);
  dash.setAttribute('r', (r * 0.72).toFixed(1));

  // Fit the phrase to the circumference: measure once, repeat, then scale to close the ring.
  const font = Math.min(w, h) * FONT_SHARE;
  const spacing = font * SPACING_EM;
  ruler.font = `640 ${font.toFixed(1)}px "Mona Sans Var", "Inter Var", sans-serif`;
  const width = ruler.measureText(PHRASE).width + spacing * PHRASE.length;
  const circumference = 2 * Math.PI * r;
  const repeats = Math.max(1, Math.round(circumference / width));
  const fit = (circumference / (repeats * width)) * FIT_FUDGE;
  ride.textContent = PHRASE.repeat(repeats);
  ringText.setAttribute('font-size', (font * fit).toFixed(2));
  ringText.setAttribute('letter-spacing', (spacing * fit).toFixed(2));

  gsap.set([ringA, ringB], { svgOrigin: `${cx.toFixed(1)} ${cy.toFixed(1)}` });
};

document.fonts.ready.then(() => {
  layout();

  const timeline = gsap.timeline({
    defaults: { ease: 'none', duration: 1 },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent = `${String(Math.round(self.progress * SPIN_A)).padStart(3, '0')}°`;
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  });
  timeline.to(ringA, { rotation: SPIN_A }, 0);
  timeline.to(ringB, { rotation: SPIN_B }, 0);
  timeline.fromTo(hub, { scale: 0.96 }, { scale: 1.03 }, 0);
});

window.addEventListener('resize', layout);
