/**
 * Glitch. A title breaks up like a bad signal in short bursts, then snaps clean. During a
 * burst the title's three stacked copies are each clipped to a horizontal slice and slid
 * sideways, individual characters are swapped for stand-in glyphs and knocked off their
 * baseline, and a magenta and cyan fringe widens. Between bursts it rests.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const START = 0.15; // seconds into each cycle when a burst begins
const ON = 0.8; // seconds a burst lasts
const GAP = 0.05; // seconds of clean signal before the next burst
const STEPS = 11; // distinct frames of noise per burst; more reads as flicker
const SHIFT = 0.09; // how far a slice can slide sideways, in em
const SPLIT = [0.03, 0.07]; // range of the colour fringe during a burst, in em
const REST_SPLIT = 0.012; // the faint fringe that remains between bursts, in em
const SWAP = 0.22; // chance per character per frame of showing a stand-in glyph
const JITTER = 0.3; // chance per character per frame of jumping off its baseline
const LIFT = 0.08; // how far a character can jump, in em
const GLYPHS = '!<>_/\\|#@$%&*+=?';
// ---------------------------------------------------------------------------------------------

const title = document.querySelector('[data-glitch]');
const layers = gsap.utils.toArray('[data-layer]');
const status = document.querySelector('[data-status]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Without motion the title simply stays clean.
if (!reduced) {
  document.fonts.ready.then(() => {
    const text = layers[0].textContent;
    SplitText.create(layers[0], { type: 'chars', charsClass: 'char', aria: 'none' });
    layers.slice(1).forEach((layer) => {
      layer.innerHTML = layers[0].innerHTML;
    });
    const copies = layers.map((layer) => gsap.utils.toArray('.char', layer));
    const random = gsap.utils.random;

    const noise = () => {
      // Two cut positions split the title into three slices.
      const upper = random(22, 42);
      const lower = random(55, 78);
      const slices = [[-12, upper], [upper, lower], [lower, 112]];
      layers.forEach((layer, index) => {
        const [top, bottom] = slices[index];
        const slide = Math.random() < 0.75 ? random(-SHIFT, SHIFT) : 0;
        gsap.set(layer, { x: `${slide}em`, clipPath: `polygon(0% ${top}%, 100% ${top}%, 100% ${bottom}%, 0% ${bottom}%)` });
      });
      title.style.setProperty('--split', `${random(SPLIT[0], SPLIT[1])}em`);

      Array.from(text).forEach((character, index) => {
        const glyph = Math.random() < SWAP ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)] : character;
        const lift = Math.random() < JITTER ? `${random(-LIFT, LIFT)}em` : 0;
        copies.forEach((set) => {
          set[index].textContent = glyph;
          gsap.set(set[index], { y: lift });
        });
      });
      status.textContent = 'Signal unstable';
    };

    const clear = () => {
      layers.forEach((layer) => gsap.set(layer, { clearProps: 'clipPath,transform' }));
      copies.forEach((set) => set.forEach((character, index) => {
        character.textContent = text[index];
        gsap.set(character, { clearProps: 'transform' });
      }));
      title.style.setProperty('--split', `${REST_SPLIT}em`);
      status.textContent = 'Signal stable';
    };

    // One cycle: a burst of stepped noise, then a moment of clean signal.
    const clock = { frame: 0 };
    let shown = -1;
    gsap
      .timeline({ repeat: -1 })
      .to(
        clock,
        {
          frame: 1,
          duration: ON,
          ease: `steps(${STEPS})`,
          onUpdate() {
            const step = Math.round(clock.frame * STEPS);
            if (step !== shown) {
              shown = step;
              noise();
            }
          },
        },
        START,
      )
      .call(clear)
      .to({}, { duration: GAP });
  });
}
