/**
 * Voice message with a living waveform. While the note plays, a gsap.ticker blends each bar
 * from its static profile into a smooth per-bar oscillation, sweeps the played colour across
 * the clip and counts the remaining time down; the play glyph morphs into a pause glyph.
 * Pausing melts the bars back to their static profile.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAR_COUNT = 26; // bars in the waveform
const DURATION = 14; // seconds of audio the clip holds
const BAR_MIN = 5; // px height of the quietest bar
const BAR_MAX = 29; // px height of the loudest bar
const WAVE_SPEED = 5.2; // base rad/s of the oscillation
const MELT = 6; // how fast bars blend in/out of motion (per second)
// ----------------------------------------------------------------------------------------------

const button = document.querySelector('[data-play]');
const iconPlay = button.querySelector('[data-icon-play]');
const iconPause = button.querySelector('[data-icon-pause]');
const barsHost = document.querySelector('[data-bars]');
const timer = document.querySelector('[data-timer]');

// Build the waveform from a fixed profile so the static clip always looks the same.
const bars = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const bar = document.createElement('i');
  barsHost.appendChild(bar);
  bars.push(bar);
}
const profile = bars.map((_, i) => BAR_MIN + (BAR_MAX - BAR_MIN) * (0.32 + 0.68 * Math.abs(Math.sin(i * 0.83 + 0.4))));
const speed = bars.map((_, i) => WAVE_SPEED * (0.5 + ((i * 7) % 10) / 10));
const phase = bars.map((_, i) => i * 1.07);

const PLAYED = '#0e7a55';
const IDLE = '#d8d0c2';

const fmt = (s) => `0:${String(Math.max(0, Math.min(59, Math.round(s)))).padStart(2, '0')}`;

let playing = false;
let elapsed = 0;
let amp = 0; // 0 = static profile, 1 = fully alive
let last = 0;
let playedShown = -1;

gsap.set(iconPause, { autoAlpha: 0, scale: 0.4, rotation: 50, transformOrigin: '50% 50%' });
gsap.set(iconPlay, { transformOrigin: '50% 50%' });

const syncIcon = (on) => {
  gsap.to(iconPlay, {
    autoAlpha: on ? 0 : 1,
    scale: on ? 0.4 : 1,
    rotation: on ? -50 : 0,
    duration: 0.24,
    ease: on ? 'power2.in' : 'back.out(1.6)',
    overwrite: true,
  });
  gsap.to(iconPause, {
    autoAlpha: on ? 1 : 0,
    scale: on ? 1 : 0.4,
    rotation: on ? 0 : 50,
    duration: 0.3,
    ease: on ? 'back.out(1.8)' : 'power2.in',
    overwrite: true,
  });
};

button.addEventListener('click', () => {
  playing = !playing;
  button.setAttribute('aria-pressed', String(playing));
  syncIcon(playing);
});

gsap.ticker.add((time) => {
  const dt = Math.min(0.05, time - last);
  last = time;
  if (playing) {
    elapsed += dt;
    if (elapsed >= DURATION) {
      elapsed = 0;
      playing = false;
      button.setAttribute('aria-pressed', 'false');
      syncIcon(false);
    }
  }
  amp += ((playing ? 1 : 0) - amp) * Math.min(1, dt * MELT);
  const progress = playing || amp > 0.02 ? Math.min(1, elapsed / DURATION) : 0;
  const played = Math.round(progress * BAR_COUNT);

  bars.forEach((bar, i) => {
    const osc = 0.5 + 0.5 * Math.sin(time * speed[i] + phase[i]);
    const live = profile[i] * (0.5 + 0.58 * osc);
    const h = Math.min(32, profile[i] + (live - profile[i]) * amp);
    bar.style.height = `${h.toFixed(1)}px`;
    if (played !== playedShown) bar.style.background = i < played ? PLAYED : IDLE;
  });
  playedShown = played;

  const shown = playing || amp > 0.02 ? DURATION - elapsed : DURATION;
  const text = fmt(shown);
  if (timer.textContent !== text) timer.textContent = text;
});
