/**
 * Chromatic echo marquee: two opposing bold horizontal marquee rails trail cyan and amber ghost
 * layers that split wider from the white primary ink during rhythmic Gaussian speed surges,
 * then pull cleanly back together between beats.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SPEED = 155; // resting marquee speed in px per second
const PULSE_BEAT = 1.95; // seconds between rhythmic speed pulses
const PULSE_WIDTH = 0.42; // Gaussian width of one speed pulse in seconds
const PULSE_BOOST = 2.2; // extra speed multiplier at the peak of each pulse
const ECHO_BASE = 7; // resting cyan/amber ghost offset in px
const ECHO_GAIN = 38; // additional ghost offset in px at peak velocity
// ---------------------------------------------------------------------------------------------

const rowEls = [...document.querySelectorAll('[data-row]')];
const pulseFill = document.querySelector('[data-pulse]');
const readout = document.querySelector('[data-readout]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const tracks = rowEls.map((rowEl, rowIndex) => {
  const phrase = rowEl.dataset.phrase;
  const cyan = document.createElement('div');
  const amber = document.createElement('div');
  const main = document.createElement('div');
  cyan.className = 'layer layer--cyan';
  amber.className = 'layer layer--amber';
  main.className = 'layer layer--main';
  cyan.setAttribute('aria-hidden', 'true');
  amber.setAttribute('aria-hidden', 'true');
  rowEl.append(cyan, amber, main);

  return {
    phrase,
    cyan,
    amber,
    main,
    unit: 800,
    x: rowIndex * 180,
    dir: rowIndex === 0 ? -1 : 1,
  };
});

function measure() {
  const probe = document.createElement('span');
  probe.className = 'layer layer--main';
  probe.style.visibility = 'hidden';
  probe.style.position = 'fixed';
  document.body.appendChild(probe);

  tracks.forEach((track) => {
    probe.textContent = track.phrase;
    const unit = Math.max(200, Math.ceil(probe.getBoundingClientRect().width));
    const repeats = Math.max(4, Math.ceil((window.innerWidth * 2.4) / unit) + 2);
    const full = track.phrase.repeat(repeats);
    track.unit = unit;
    track.cyan.textContent = full;
    track.amber.textContent = full;
    track.main.textContent = full;
  });

  probe.remove();
}

const startTime = performance.now();
let lastTime = startTime;

function pulseAt(sec) {
  // Offset phase slightly so early frames capture both calm travel and a vivid chromatic burst.
  const local = ((sec + 0.55) % PULSE_BEAT) - PULSE_BEAT * 0.5;
  return Math.exp(-((local / PULSE_WIDTH) ** 2));
}

function render(now) {
  const dt = Math.min(0.25, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  const elapsed = (now - startTime) / 1000;

  // Sub-step wall-clock integration so even low-fps software rendering advances accurately.
  const steps = Math.max(1, Math.ceil(dt / 0.016));
  const stepDt = dt / steps;
  let pulse = pulseAt(elapsed);

  if (!reduced) {
    for (let s = 0; s < steps; s++) {
      const sampleT = elapsed - dt + (s + 1) * stepDt;
      const p = pulseAt(sampleT);
      const speed = BASE_SPEED * (1 + PULSE_BOOST * p);
      for (let i = 0; i < tracks.length; i++) {
        tracks[i].x += tracks[i].dir * speed * stepDt;
      }
      pulse = p;
    }
  }

  const gap = ECHO_BASE + ECHO_GAIN * pulse;
  readout.textContent = `+${String(Math.round(pulse * PULSE_BOOST * 100)).padStart(3, '0')}%`;
  pulseFill.style.transform = `scaleX(${Math.min(1, 0.08 + pulse * 0.92).toFixed(3)})`;

  for (let i = 0; i < tracks.length; i++) {
    const track = tracks[i];
    const mod = ((track.x % track.unit) + track.unit) % track.unit;
    const base = mod - track.unit;
    const lag = -track.dir * gap;
    const lead = track.dir * gap * 0.72;

    track.cyan.style.transform = `translate3d(${(base + lag).toFixed(2)}px, -50%, 0)`;
    track.amber.style.transform = `translate3d(${(base + lead).toFixed(2)}px, -50%, 0)`;
    track.main.style.transform = `translate3d(${base.toFixed(2)}px, -50%, 0)`;
  }
}

document.fonts.ready.then(() => {
  measure();
  render(performance.now());
  window.addEventListener('resize', measure);
  gsap.ticker.add(() => render(performance.now()));
});
