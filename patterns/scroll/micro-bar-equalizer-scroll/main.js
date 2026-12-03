/**
 * Micro Bar Equalizer Scroll.
 *
 * Twenty-four vertical equalizer bars ripple in a traveling Gaussian-windowed sine crest
 * coupled directly to scroll progress, lifting peak-hold indicator caps and shifting band
 * color into signal orange along the active crest.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.4; // seconds the equalizer crest lags behind scroll
const BAR_COUNT = 24; // number of vertical equalizer bands
const CREST_WIDTH = 3.2; // half-width of the traveling sine crest in bars
const RIPPLE_FREQ = 0.52; // spatial sine frequency for secondary harmonic ripple
const REST_COLOR = '#20242a'; // resting bar tone
const PEAK_COLOR = '#ff4f1f'; // active crest bar tone
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-bars]');
const freqEl = document.querySelector('[data-freq]');
const dbEl = document.querySelector('[data-db]');
const phaseEl = document.querySelector('[data-phase]');
const sweepFill = document.querySelector('[data-sweep]');

const mixColor = gsap.utils.interpolate(REST_COLOR, PEAK_COLOR);

const bars = Array.from({ length: BAR_COUNT }, (_, i) => {
  const col = document.createElement('div');
  col.className = 'bar-col';

  const track = document.createElement('div');
  track.className = 'bar-track';

  const fill = document.createElement('div');
  fill.className = 'bar-fill';

  const cap = document.createElement('div');
  cap.className = 'bar-cap';

  const idx = document.createElement('span');
  idx.className = 'bar-idx';
  idx.textContent = i % 2 === 0 ? String(i + 1).padStart(2, '0') : '';

  track.appendChild(fill);
  col.append(track, cap, idx);
  wrap.appendChild(col);
  return { col, track, fill, cap };
});

function formatFreq(index) {
  const hz = Math.round(60 * Math.pow(220, index / (BAR_COUNT - 1)));
  return hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${hz} Hz`;
}

function render(progress) {
  // Sweep crest cleanly from band 3 at 0%, across center at 50%, to band 21 at 100%.
  const center = 2.6 + progress * (BAR_COUNT - 6.2);
  const trackHeight = bars[0].track.clientHeight || 260;

  let maxAmp = 0;

  bars.forEach(({ fill, cap }, i) => {
    const dist = (i - center) / CREST_WIDTH;
    const envelope = Math.exp(-(dist ** 2));
    const harmonic = 0.14 + 0.08 * Math.sin(i * RIPPLE_FREQ - progress * Math.PI * 4.5);
    const waveShape = Math.cos(Math.min(Math.PI * 0.5, Math.abs(dist) * 0.85));
    const amp = Math.max(0.08, Math.min(0.96, harmonic + envelope * (0.76 * waveShape + 0.1)));
    if (amp > maxAmp) maxAmp = amp;

    gsap.set(fill, { scaleY: amp });
    fill.style.backgroundColor = mixColor(Math.min(1, envelope * 1.15));

    const capY = -(amp * trackHeight + 6);
    gsap.set(cap, { y: capY });
    cap.style.opacity = (0.35 + envelope * 0.65).toFixed(2);
  });

  const activeIdx = Math.round(center);
  freqEl.textContent = formatFreq(activeIdx);
  const db = (-18 * (1 - maxAmp) - 0.6).toFixed(1);
  dbEl.textContent = `${db} dB`;
  phaseEl.textContent = `${String(Math.round(progress * 360)).padStart(3, '0')}°`;
  gsap.set(sweepFill, { scaleX: progress });
}

render(0);

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    ease: 'none',
    onUpdate() {
      render(state.progress);
    },
  },
  0,
);

window.addEventListener('resize', () => render(state.progress));
