/**
 * Ticker caption. The plate's caption normally sits still on a translucent strip along the
 * bottom edge; on hover the strip fills with paper and the caption becomes a marquee that
 * rolls the title and its exposure notes like a stock ticker. The track holds two identical
 * halves, so an xPercent -50 loop with repeat wraps seamlessly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 150; // px per second while the ticker runs
const RAMP_UP = 0.45; // seconds to reach full speed on enter
const RAMP_DOWN = 0.7; // seconds to ease back to a stop on leave
const PHRASE = 'North Dunes · 35 mm · ISO 100 · f/8 · 1/250 s · Tri-X 400 · Plate 07 · ';
// ---------------------------------------------------------------------------------------------

const feature = document.querySelector('[data-feature]');
const strip = document.querySelector('[data-strip]');
const track = document.querySelector('[data-track]');

let roll = null;

function build() {
  const probe = document.createElement('span');
  probe.style.visibility = 'hidden';
  probe.textContent = PHRASE;
  track.appendChild(probe);
  const phraseWidth = Math.max(120, probe.getBoundingClientRect().width);
  probe.remove();

  const needed = strip.clientWidth + phraseWidth;
  const reps = Math.max(2, Math.ceil(needed / phraseWidth));
  const half = PHRASE.repeat(reps);
  track.textContent = half + half;

  if (roll) roll.kill();
  gsap.set(track, { xPercent: 0 });
  roll = gsap.to(track, {
    xPercent: -50,
    ease: 'none',
    duration: (phraseWidth * reps) / SPEED,
    repeat: -1,
    paused: true,
  });
}

build();
document.fonts.ready.then(build);

feature.addEventListener('pointerenter', () => {
  feature.classList.add('is-hot');
  if (!roll) return;
  roll.play();
  gsap.to(roll, { timeScale: 1, duration: RAMP_UP, overwrite: true });
});

feature.addEventListener('pointerleave', () => {
  feature.classList.remove('is-hot');
  if (!roll) return;
  gsap.to(roll, {
    timeScale: 0,
    duration: RAMP_DOWN,
    overwrite: true,
    onComplete: () => roll.pause(),
  });
});
