/**
 * Equalizer bars. One ticker drives every bar from a few layered sine waves whose phase
 * drifts along the row, so neighbours rise and fall together the way frequency bands do:
 * a slow swell, a faster ripple running the other way, a flicker in the highs, and a kick
 * that thumps the bass on the beat. Heights go through quickSetter, so a frame allocates
 * nothing, and pausing tweens one level from full to idle instead of stopping dead.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BARS = 44;
const BEAT = 0.46; // seconds between kicks (about 130 bpm)
const DECAY = 0.13; // seconds a kick takes to fade
const KICK = 0.55; // how much a kick adds to the lowest bars
const SWELL = 0.9; // hertz of the slow wave that travels along the row
const RIPPLE = 0.37; // hertz of the wave that runs back the other way
const FLICKER = 5.6; // hertz of the fast ripple, heard only in the highs
const IDLE = 0.07; // height of every bar while paused
const FOLD = 0.7; // seconds the bars take to sink to idle or stand back up
const LENGTH = 245; // track length in seconds, for the timeline under the bars
// ---------------------------------------------------------------------------------------------

const player = document.querySelector('[data-player]');
const spectrum = document.querySelector('[data-spectrum]');
const toggle = document.querySelector('[data-toggle]');
const elapsedLabel = document.querySelector('[data-elapsed]');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

// Build the bars once; each keeps its place in the row and its own setter.
const places = [];
const write = [];
for (let i = 0; i < BARS; i++) {
  const bar = document.createElement('i');
  bar.style.setProperty('--u', (i / (BARS - 1)).toFixed(3));
  spectrum.append(bar);
  places.push(i / (BARS - 1));
  write.push(gsap.quickSetter(bar, 'scaleY'));
}
const line = gsap.quickSetter('[data-fill]', 'scaleX');

const level = { live: 1 }; // 1 is playing, 0 is paused; tweened, never set
const playhead = { seconds: 72 };
let playing = true;
let shown = -1;

function frame(time, deltaTime) {
  const live = level.live;
  const kick = Math.exp(-((time % BEAT) / DECAY));
  for (let i = 0; i < BARS; i++) {
    const u = places[i];
    const bass = 1 - u;
    const wave =
      0.5 +
      0.5 *
        (Math.sin(TAU * (SWELL * time + u * 1.6)) * 0.55 +
          Math.sin(TAU * (RIPPLE * time - u * 2.4) + 1.3) * 0.3 +
          Math.sin(TAU * (FLICKER * time + u * 11)) * 0.15 * u);
    // Loud at the bass end, with a bump where voices sit, quiet in the highs.
    const envelope = 0.16 + 0.84 * Math.pow(bass, 1.7) + 0.28 * Math.exp(-(((u - 0.28) / 0.13) ** 2));
    const height = Math.min(1, envelope * (0.2 + 0.8 * wave) + bass * bass * kick * KICK);
    write[i](IDLE + live * (height - IDLE));
  }

  if (playing) playhead.seconds = (playhead.seconds + deltaTime / 1000) % LENGTH;
  const second = Math.floor(playhead.seconds);
  if (second !== shown) {
    shown = second;
    elapsedLabel.textContent = clock(second);
  }
  line(playhead.seconds / LENGTH);
}

toggle.addEventListener('click', () => {
  playing = !playing;
  player.classList.toggle('is-paused', !playing);
  toggle.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  gsap.to(level, { live: playing ? 1 : 0, duration: FOLD, ease: 'power2.out' });
});

if (calm) {
  frame(0, 0); // one still frame of the shape, and the bars stay put
} else {
  gsap.ticker.add(frame);
}
