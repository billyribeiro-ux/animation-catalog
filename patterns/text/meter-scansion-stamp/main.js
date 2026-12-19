/**
 * Meter scansion stamp. "Shall I compare thee to a summer's day?" scans itself: over each
 * syllable a breve (offbeat) or macron (downbeat) mark taps down in iambic waves, paced by
 * a swinging metronome whose five lamps light on the stresses. Each stressed syllable inks
 * dark as its macron lands, and a verdict chip stamps in once the line is fully scanned.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FIRST_TAP = 850;   // ms to the first breve
const FOOT = 650;        // ms per iambic foot (the metronome's beat)
const OFF = 300;         // ms from an offbeat breve to its stressed macron
const TAP = 260;         // ms of one mark's tap-down
const SQUASH = 60;       // ms the mark stays squashed on impact
const VERDICT_LAG = 280; // ms after the last stamp before the verdict lands
const SWING = 19;        // degrees the pendulum travels to each side
// ---------------------------------------------------------------------------------------------

const syls = [...document.querySelectorAll('.syl')];
const lamps = [...document.querySelectorAll('[data-lamps] i')];
const needle = document.querySelector('[data-needle]');
const verdict = document.querySelector('[data-verdict]');
const countEl = document.querySelector('[data-count]');
let marks = 0;
const bump = () => {
  marks += 1;
  countEl.textContent = `${marks} / ${syls.length}`;
};

document.fonts.ready.then(() => {
  requestAnimationFrame(() => {
    // The pendulum reaches an extreme on every downbeat: swing period = FOOT.
    gsap.set(needle, { svgOrigin: '66 34', rotation: -SWING });
    gsap.to(needle, { svgOrigin: '66 34', rotation: SWING, duration: FOOT / 1000, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 0.5 });

    const tl = gsap.timeline();
    syls.forEach((el, i) => {
      const stressed = el.dataset.s === 's';
      const foot = Math.floor(i / 2);
      const tB = FIRST_TAP + foot * FOOT; // offbeat breve of this foot
      const t = stressed ? tB + OFF : tB; // macron lands OFF after its breve
      const svg = el.querySelector(stressed ? '.m-mac' : '.m-breve');
      const b = el.querySelector('b');
      tl.fromTo(svg, { opacity: 0 }, { opacity: 1, duration: 0.1, ease: 'power1.out' }, t / 1000);
      tl.fromTo(svg, { y: -22 }, { y: 0, duration: TAP / 1000, ease: 'power3.in' }, t / 1000);
      tl.to(svg, { scaleY: 0.84, duration: SQUASH / 1000 }, (t + TAP) / 1000);
      tl.to(svg, { scaleY: 1, duration: 0.14, ease: 'power2.out' }, (t + TAP + SQUASH) / 1000);
      tl.to(b, { color: stressed ? '#14161d' : '#565d68', duration: 0.18 }, t / 1000);
      tl.call(bump, [], t / 1000);
      if (stressed) {
        const lamp = lamps[foot];
        tl.set(lamp, { backgroundColor: '#2b46b8', borderColor: '#2b46b8' }, (tB + OFF) / 1000);
        tl.fromTo(lamp, { scale: 1.6 }, { scale: 1, duration: 0.35, ease: 'back.out(3)', immediateRender: false }, (tB + OFF) / 1000);
      }
    });
    const lastFoot = Math.floor((syls.length - 1) / 2);
    const lastTap = FIRST_TAP + lastFoot * FOOT + OFF + TAP;
    tl.fromTo(verdict, { opacity: 0, scale: 1.35, rotation: 2 }, { opacity: 1, scale: 1, rotation: -2, duration: 0.24, ease: 'power3.in' }, (lastTap + VERDICT_LAG) / 1000);
  });
});
