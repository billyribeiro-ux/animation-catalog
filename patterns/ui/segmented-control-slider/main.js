/**
 * Segmented Control Slider.
 * A 3-way segmented control glides an inset floating thumb across options, morphs the mode
 * emblem with MorphSVGPlugin, and interpolates live status readouts and metric bars.
 */
import gsap from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(MorphSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE_DURATION = 1.25; // seconds for the inset thumb to glide across segments
const METRIC_DURATION = 1.65; // seconds for status readouts and bars to finish transitioning
const MODES = [
  {
    chip: 'Edge Active',
    chipBg: '#eef6ff',
    chipInk: '#1d4ed8',
    accent: '#2563eb',
    title: 'Edge Fast Routing',
    desc: 'Zero-cold-start isolates replicated across 38 edge PoPs for low-latency reads.',
    path: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z',
    latency: 18,
    rps: 640,
    sla: 99.9,
    bars: [0.36, 0.28, 0.62],
  },
  {
    chip: 'Balanced Pool',
    chipBg: '#ecfdf5',
    chipInk: '#047857',
    accent: '#059669',
    title: 'Balanced Auto-Scale',
    desc: 'Adaptive regional pools balance sustained concurrency with predictable spend.',
    path: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z',
    latency: 9,
    rps: 2450,
    sla: 99.96,
    bars: [0.68, 0.62, 0.82],
  },
  {
    chip: 'Dedicated Mesh',
    chipBg: '#fff3ed',
    chipInk: '#c2410c',
    accent: '#ea580c',
    title: 'Dedicated Bare-Metal',
    desc: 'Single-tenant NVMe clusters with pinned cores and deterministic tail latency.',
    path: 'M12 3l8 4v5c0 5-3.4 8.5-8 9-4.6-.5-8-4-8-9V7l8-4z',
    latency: 3,
    rps: 4820,
    sla: 99.99,
    bars: [0.95, 0.94, 0.98],
  },
];
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const thumb = document.querySelector('[data-thumb]');
const buttons = [...document.querySelectorAll('[data-seg]')];
const chip = document.querySelector('[data-chip]');
const chipText = document.querySelector('[data-chip-text]');
const titleEl = document.querySelector('[data-title]');
const descEl = document.querySelector('[data-desc]');
const badge = document.querySelector('[data-badge]');
const morphPath = document.querySelector('[data-morph-path]');
const latencyEl = document.querySelector('[data-latency]');
const rpsEl = document.querySelector('[data-rps]');
const slaEl = document.querySelector('[data-sla]');
const bars = [...document.querySelectorAll('[data-bar]')];

let current = 0;
const numeric = {
  latency: MODES[0].latency,
  rps: MODES[0].rps,
  sla: MODES[0].sla,
};

function measureSegment(index) {
  const trackRect = track.getBoundingClientRect();
  const btnRect = buttons[index].getBoundingClientRect();
  return {
    x: btnRect.left - trackRect.left - 6,
    width: btnRect.width,
  };
}

function positionThumbImmediate(index) {
  const { x, width } = measureSegment(index);
  gsap.set(thumb, { x, width });
}

function renderNumbers() {
  latencyEl.textContent = `${Math.round(numeric.latency)} ms`;
  rpsEl.textContent = `${Math.round(numeric.rps).toLocaleString('en-US')} req/s`;
  slaEl.textContent = `${numeric.sla.toFixed(2)}%`;
}

function selectMode(index, animate = true) {
  current = index;
  const mode = MODES[index];
  const { x, width } = measureSegment(index);

  buttons.forEach((btn, idx) => {
    const active = idx === index;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  if (!animate) {
    gsap.set(thumb, { x, width });
    gsap.set(bars, {
      scaleX: (i) => mode.bars[i],
      backgroundColor: mode.accent,
    });
    renderNumbers();
    return;
  }

  const tl = gsap.timeline({ overwrite: 'auto' });

  tl.to(
    thumb,
    {
      x,
      width,
      duration: GLIDE_DURATION,
      ease: 'power2.inOut',
    },
    0
  )
    .to(
      morphPath,
      {
        morphSVG: mode.path,
        duration: GLIDE_DURATION * 0.9,
        ease: 'power2.inOut',
      },
      0.08
    )
    .fromTo(
      badge,
      { scale: 0.9, rotation: -8 },
      { scale: 1, rotation: 0, duration: 0.95, ease: 'back.out(2)' },
      0.15
    )
    .to(
      chip,
      {
        backgroundColor: mode.chipBg,
        color: mode.chipInk,
        duration: 0.8,
        ease: 'power2.out',
      },
      0.15
    )
    .to(
      numeric,
      {
        latency: mode.latency,
        rps: mode.rps,
        sla: mode.sla,
        duration: METRIC_DURATION,
        ease: 'power2.out',
        onUpdate: renderNumbers,
      },
      0.05
    );

  bars.forEach((bar, idx) => {
    tl.to(
      bar,
      {
        scaleX: mode.bars[idx],
        backgroundColor: mode.accent,
        duration: METRIC_DURATION,
        ease: 'power2.inOut',
      },
      0.05 + idx * 0.08
    );
  });

  tl.call(
    () => {
      chipText.textContent = mode.chip;
      titleEl.textContent = mode.title;
      descEl.textContent = mode.desc;
    },
    null,
    0.45
  );
}

buttons.forEach((btn, idx) => {
  btn.addEventListener('click', () => {
    if (idx !== current) selectMode(idx, true);
  });
});

window.addEventListener('resize', () => positionThumbImmediate(current));

selectMode(0, false);
