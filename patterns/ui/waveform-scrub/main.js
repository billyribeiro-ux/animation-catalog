/**
 * Waveform scrub. The bars are drawn once and shown three times: a muted base, the played
 * range clipped up to the playhead, and a lighter tint that fills the gap between the playhead
 * and the pointer while it hovers, with a guide line and a time bubble on the spot. Press and
 * drag (or tap) to seek, arrow keys step, markers jump. The episode keeps playing and a sheen
 * sweeps the played bars, so the highlight stays alive under the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BARS = 112; // bars in the waveform
const DURATION = 204; // seconds of audio
const START = 45; // seconds: where the episode sits when the page opens
const BAR_MIN = 14; // shortest bar, in viewBox units
const BAR_MAX = 140; // tallest bar
const FADE = 0.2; // seconds for the scrub highlight to fade in and out
const BUBBLE = 0.28; // seconds for the time bubble to pop in
const BUBBLE_EASE = 'back.out(2.4)';
const SEEK = 0.55; // seconds for the playhead to travel when a marker or key seeks
const STEP = 5; // seconds the arrow keys move
const SHEEN = 2.8; // seconds for one sweep of light across the played bars
// ---------------------------------------------------------------------------------------------

const wave = document.querySelector('[data-wave]');
const played = document.querySelector('[data-played]');
const preview = document.querySelector('[data-preview]');
const guide = document.querySelector('[data-guide]');
const bubble = document.querySelector('[data-bubble]');
const pin = document.querySelector('[data-pin]');
const elapsed = document.querySelector('[data-elapsed]');
const remaining = document.querySelector('[data-remaining]');
const play = document.querySelector('[data-play]');
const markers = gsap.utils.toArray('[data-marker]');
const markerTimes = markers.map((marker) => Number(marker.dataset.marker));

// --- The shape. A fixed seed gives the same waveform on every load ----------------------------
const HEIGHT = 160;
const pitch = 1120 / BARS;
let seed = 23;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
let shape = '';
for (let index = 0; index < BARS; index++) {
  const passage = 0.5 + 0.5 * Math.sin(index * 0.19) * Math.sin(index * 0.057 + 0.8); // loud, then quiet
  const height = BAR_MIN + (BAR_MAX - BAR_MIN) * (0.18 + 0.82 * passage) * (0.4 + 0.6 * random());
  const x = (index * pitch + pitch / 2).toFixed(1);
  shape += `M${x} ${((HEIGHT - height) / 2).toFixed(1)}L${x} ${((HEIGHT + height) / 2).toFixed(1)}`;
}
gsap.utils.toArray('[data-bars]').forEach((path) => path.setAttribute('d', shape));

// A band of light drifts across the played bars while the episode plays.
gsap.fromTo(
  '#sheen',
  { attr: { gradientTransform: 'translate(-120 0)' } },
  { attr: { gradientTransform: 'translate(1360 0)' }, duration: SHEEN, repeat: -1, ease: 'none' },
);

// --- State ------------------------------------------------------------------------------------
let time = START;
let playing = true;
let ended = false;
let hover = null; // pointer position as a fraction of the width; null once it has left
let dragging = false;
let travel = null; // the tween of a seek in flight
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

gsap.set(bubble, { xPercent: -50 });

function render() {
  const p = time / DURATION;
  played.style.clipPath = `inset(0 ${((1 - p) * 100).toFixed(2)}% 0 0)`;
  if (hover !== null) {
    const from = Math.min(p, hover);
    const to = Math.max(p, hover);
    preview.style.clipPath = `inset(0 ${((1 - to) * 100).toFixed(2)}% 0 ${(from * 100).toFixed(2)}%)`;
    guide.style.left = bubble.style.left = `${(hover * 100).toFixed(2)}%`;
    bubble.textContent = clock(hover * DURATION);
  }
  pin.style.left = `${(p * 100).toFixed(3)}%`;
  elapsed.textContent = clock(time);
  remaining.textContent = `−${clock(DURATION - time)}`;
  wave.setAttribute('aria-valuenow', String(Math.round(time)));
  wave.setAttribute('aria-valuetext', `${clock(time)} of ${clock(DURATION)}`);
  const current = markerTimes.reduce((found, at, index) => (at <= time ? index : found), 0);
  markers.forEach((marker, index) => marker.classList.toggle('is-current', index === current));
}

function updatePlay() {
  play.classList.toggle('is-paused', !playing);
  play.setAttribute('aria-label', playing ? 'Pause' : 'Play');
}

function setTime(next) {
  time = gsap.utils.clamp(0, DURATION, next);
  if (time >= DURATION) {
    ended = true;
    if (playing) {
      playing = false;
      updatePlay();
    }
  } else if (ended) {
    // Seeking back from the end starts playback again.
    ended = false;
    playing = true;
    updatePlay();
  }
  render();
}

function seek(target, instant) {
  travel?.kill();
  travel = null;
  if (instant) return setTime(target);
  const from = time;
  const ride = { n: 0 };
  travel = gsap.to(ride, {
    n: 1,
    duration: SEEK,
    ease: 'power3.out',
    onUpdate: () => setTime(from + (target - from) * ride.n),
    onComplete: () => (travel = null),
  });
}

// The ticker reports the time since the last tick in milliseconds.
gsap.ticker.add((_, delta) => {
  if (playing && !travel) setTime(time + delta / 1000);
});

// --- Pointer ----------------------------------------------------------------------------------
const at = (event) => {
  const box = wave.getBoundingClientRect();
  return gsap.utils.clamp(0, 1, (event.clientX - box.left) / box.width);
};

wave.addEventListener('pointerenter', () => {
  gsap.to([preview, guide], { opacity: 1, duration: FADE });
  gsap.fromTo(bubble, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: BUBBLE, ease: BUBBLE_EASE });
});
wave.addEventListener('pointermove', (event) => {
  hover = at(event);
  if (dragging) seek(hover * DURATION, true);
  render();
});
wave.addEventListener('pointerleave', () => {
  if (dragging) return;
  hover = null;
  gsap.to([preview, guide, bubble], { opacity: 0, duration: FADE });
});
wave.addEventListener('pointerdown', (event) => {
  dragging = true;
  wave.setPointerCapture(event.pointerId);
  seek(at(event) * DURATION, true);
});
['pointerup', 'pointercancel'].forEach((type) =>
  wave.addEventListener(type, (event) => {
    dragging = false;
    if (wave.hasPointerCapture(event.pointerId)) wave.releasePointerCapture(event.pointerId);
  }),
);

// --- Keyboard and controls -------------------------------------------------------------------
wave.addEventListener('keydown', (event) => {
  const moves = { ArrowLeft: -STEP, ArrowRight: STEP };
  if (event.key in moves) seek(time + moves[event.key]);
  else if (event.key === 'Home') seek(0);
  else if (event.key === 'End') seek(DURATION);
  else return;
  event.preventDefault();
});

play.addEventListener('click', () => {
  if (!playing && time >= DURATION) setTime(0);
  playing = !playing;
  updatePlay();
});
gsap.utils.toArray('[data-skip]').forEach((button) => button.addEventListener('click', () => seek(time + Number(button.dataset.skip))));
markers.forEach((marker) => marker.addEventListener('click', () => seek(Number(marker.dataset.marker))));

updatePlay();
render();
