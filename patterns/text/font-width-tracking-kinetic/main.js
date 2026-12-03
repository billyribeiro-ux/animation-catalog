/**
 * Kinetic width + tracking: each word takes a six-beat loop. On its beat a word snaps wide
 * (Mona Sans' wdth axis) while the letter-spacing loosens, then both settle back tight —
 * the negative right margin tracks the spacing so the centred line never drifts. Width and
 * tracking always move together, which is what keeps the rhythm legible.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BEAT = 0.55; // seconds between word beats
const SNAP = 0.22; // seconds of the wide snap
const SETTLE_TIME = 0.62; // seconds of the settle back
const WIDE = 125; // width (%) at the peak of a beat
const TIGHT = 92; // width (%) at rest
const TRACK_WIDE = 0.12; // em of extra tracking at the peak
const TRACK_TIGHT = -0.012; // em of tracking at rest
const HOLD = 0.9; // seconds the settled line holds before the loop restarts
const HOT = '#d9f24b'; // beat colour
const INK = '#f1efe6'; // resting colour
// ---------------------------------------------------------------------------------------------

const words = [...document.querySelectorAll('.w')];
const lamps = [...document.querySelectorAll('.beats i')];
const label = document.querySelector('[data-beat]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const rest = {
  fontStretch: `${TIGHT}%`,
  letterSpacing: `${TRACK_TIGHT}em`,
  marginRight: `${-TRACK_TIGHT}em`,
};
gsap.set(words, rest);

if (!reduced) {
  const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.2 });
  words.forEach((word, i) => {
    const at = i * BEAT;
    const peak = {
      fontStretch: `${WIDE}%`,
      letterSpacing: `${TRACK_WIDE}em`,
      marginRight: `${-TRACK_WIDE}em`,
    };
    tl.to(word, { ...peak, color: HOT, duration: SNAP, ease: 'power3.out' }, at).to(
      word,
      { ...rest, color: INK, duration: SETTLE_TIME, ease: 'power2.inOut' },
      at + SNAP
    );
    tl.fromTo(
      lamps[i],
      { backgroundColor: '#2a2b31' },
      { backgroundColor: HOT, duration: 0.15 },
      at
    );
    tl.call(
      () => {
        label.textContent = `beat 0${i + 1} / 06`;
      },
      null,
      at
    );
  });

  const endAt = (words.length - 1) * BEAT + SNAP + SETTLE_TIME + HOLD;
  tl.to(lamps, { backgroundColor: '#2a2b31', duration: 0.25 }, endAt);
}
