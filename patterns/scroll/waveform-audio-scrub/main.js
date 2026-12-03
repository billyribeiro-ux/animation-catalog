/**
 * Waveform audio scrub: illuminates a 72-bar audio waveform left-to-right behind a scrubbed
 * playhead, updating tabular timecode, dB meter, and chapter captions in sync with scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BAR_COUNT = 72;
const TOTAL_SECONDS = 204; // 03:24 total duration
const PLAYHEAD_BOOST = 0.28; // extra height multiplier directly around the playhead
const SCRUB = 0.8; // seconds the playhead lags behind scroll
// ---------------------------------------------------------------------------------------------

const CHAPTERS = [
  {
    at: 0,
    tag: 'Chapter 01 · 00:00',
    title: 'Sub-surface Fracture',
    desc: 'Hydrophones beneath the ice shelf capture low tectonic clicks before morning thaw begins.',
  },
  {
    at: 0.33,
    tag: 'Chapter 02 · 01:08',
    title: 'Meltwater Channel',
    desc: 'High-frequency current builds as turquoise runoff accelerates through carved basal tunnels.',
  },
  {
    at: 0.66,
    tag: 'Chapter 03 · 02:16',
    title: 'Cavern Resonance',
    desc: 'Standing waves swell inside the vaulted blue chamber, peaking near zero decibels.',
  },
  {
    at: 0.92,
    tag: 'Chapter 04 · 03:24',
    title: 'Drift Silence',
    desc: 'Evening frost seals the surface fissures and returns the glacier to a steady hum.',
  },
];

const shell = document.querySelector('[data-shell]');
const barsWrap = document.querySelector('[data-bars]');
const playhead = document.querySelector('[data-playhead]');
const timecodeEl = document.querySelector('[data-timecode]');
const dbEl = document.querySelector('[data-db]');
const capTag = document.querySelector('[data-cap-tag]');
const capTitle = document.querySelector('[data-cap-title]');
const capDesc = document.querySelector('[data-cap-desc]');
const chapterEls = gsap.utils.toArray('[data-ch]');

barsWrap.style.gridTemplateColumns = `repeat(${BAR_COUNT}, 1fr)`;

// Build deterministic organic amplitude profile for the 72 bars.
const bars = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const t = i / (BAR_COUNT - 1);
  const env =
    0.26 +
    0.42 * Math.sin(t * Math.PI) +
    0.22 * Math.abs(Math.sin(t * 17.3 + 0.6)) +
    0.16 * Math.abs(Math.cos(t * 31.7)) +
    0.18 * Math.exp(-(((t - 0.68) / 0.14) ** 2));
  const amp = Math.min(0.95, Math.max(0.14, env));

  const el = document.createElement('div');
  el.className = 'bar';
  el.style.height = `${Math.round(amp * 210)}px`;
  barsWrap.appendChild(el);
  bars.push({ el, amp, pos: t });
}

function formatTime(sec) {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

const state = { progress: 0 };

function render(p) {
  const width = shell.clientWidth;
  gsap.set(playhead, { x: p * (width - 2) });

  let peakAmp = 0.2;
  for (let i = 0; i < bars.length; i++) {
    const { el, amp, pos } = bars[i];
    const dist = pos - p;
    const proximity = Math.exp(-((dist / 0.045) ** 2));
    const played = pos <= p + 0.004;

    if (played) {
      el.style.backgroundColor = proximity > 0.45 ? '#ff9d66' : '#ff6238';
    } else {
      el.style.backgroundColor = '#282f3a';
    }
    el.style.transform = `scaleY(${(1 + proximity * PLAYHEAD_BOOST).toFixed(3)})`;
    if (proximity > 0.7) peakAmp = Math.max(peakAmp, amp);
  }

  timecodeEl.textContent = formatTime(p * TOTAL_SECONDS);
  const db = Math.round(-28 + peakAmp * 26);
  dbEl.textContent = `${db} dB`;

  let activeIdx = 0;
  for (let i = CHAPTERS.length - 1; i >= 0; i--) {
    if (p >= CHAPTERS[i].at) {
      activeIdx = i;
      break;
    }
  }
  const ch = CHAPTERS[activeIdx];
  capTag.textContent = ch.tag;
  capTitle.textContent = ch.title;
  capDesc.textContent = ch.desc;
  chapterEls.forEach((node, idx) => node.classList.toggle('active', idx <= activeIdx));
}

render(0);

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  progress: 1,
  onUpdate: () => render(state.progress),
});

window.addEventListener('resize', () => render(state.progress));
