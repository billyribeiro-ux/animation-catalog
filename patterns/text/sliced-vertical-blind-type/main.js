/**
 * Sliced Vertical Blind Type.
 *
 * A bold display word is partitioned into eight exact pixel-aligned vertical blind slots.
 * Each slot clips a counter-shifted clone of the headline, staggering upward from beneath
 * its mask before locking with zero seam into one solid wordmark, holding, then cycling cleanly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLICE_COUNT = 8; // number of vertical louver slices partitioning the word
const WORD = 'KINETIC'; // bold display headline
const ENTER_DURATION = 0.88; // seconds for one vertical slice to rise and lock
const EXIT_DURATION = 0.62; // seconds for one slice to clear upward at cycle end
const STAGGER = 0.21; // seconds between successive vertical blinds
const HOLD = 1.25; // seconds the seamlessly locked word holds before resetting
const ENTER_EASE = 'power3.out';
const EXIT_EASE = 'power3.in';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const measure = document.querySelector('[data-measure]');
const slicesLayer = document.querySelector('[data-slices]');
const indicesBar = document.querySelector('[data-indices]');
const statusOut = document.querySelector('[data-status]');

measure.textContent = WORD;

let timeline = null;
const blades = [];
const guides = [];
const labels = [];

function buildSlices() {
  slicesLayer.innerHTML = '';
  indicesBar.innerHTML = '';
  blades.length = 0;
  guides.length = 0;
  labels.length = 0;

  const totalW = Math.round(measure.offsetWidth);
  for (let i = 0; i < SLICE_COUNT; i++) {
    const left = Math.round((i * totalW) / SLICE_COUNT);
    const right = Math.round(((i + 1) * totalW) / SLICE_COUNT);
    const width = right - left;

    const slot = document.createElement('div');
    slot.className = 'slice-slot';
    slot.style.left = `${left}px`;
    slot.style.width = `${width}px`;

    const guide = document.createElement('div');
    guide.className = 'slice-guide';

    const blade = document.createElement('div');
    blade.className = 'slice-blade';

    const text = document.createElement('div');
    text.className = 'slice-word';
    text.textContent = WORD;
    text.style.left = `${-left}px`;

    blade.appendChild(text);
    slot.append(blade, guide);
    slicesLayer.appendChild(slot);

    const idx = document.createElement('span');
    idx.textContent = `0${i + 1}`;
    indicesBar.appendChild(idx);

    blades.push(blade);
    guides.push(guide);
    labels.push(idx);
  }

  runTimeline();
}

function runTimeline() {
  if (timeline) timeline.kill();

  const enterEnd = ENTER_DURATION + STAGGER * (SLICE_COUNT - 1);
  const exitStart = enterEnd + HOLD;
  const exitEnd = exitStart + EXIT_DURATION + STAGGER * (SLICE_COUNT - 1);
  const totalDur = exitEnd + 0.35;

  // Set starting offset outside the repeating timeline so frame 0 is never stuck hidden.
  gsap.set(blades, { yPercent: 108, opacity: 0.35 });
  gsap.set(guides, { opacity: 1 });

  timeline = gsap.timeline({ repeat: -1 });

  blades.forEach((blade, i) => {
    const enterAt = i * STAGGER;
    const exitAt = exitStart + i * (STAGGER * 0.65);

    timeline
      .fromTo(
        blade,
        { yPercent: 108, opacity: 0.35 },
        {
          yPercent: 0,
          opacity: 1,
          duration: ENTER_DURATION,
          ease: ENTER_EASE,
          immediateRender: false,
        },
        enterAt
      )
      .to(
        guides[i],
        { opacity: 0, duration: 0.35, ease: 'power2.out' },
        enterAt + ENTER_DURATION * 0.72
      )
      .to(
        guides[i],
        { opacity: 1, duration: 0.25, ease: 'power2.in' },
        exitAt - 0.08
      )
      .to(
        blade,
        { yPercent: -108, opacity: 0.2, duration: EXIT_DURATION, ease: EXIT_EASE },
        exitAt
      );
  });

  const tracker = { p: 0 };
  timeline.fromTo(
    tracker,
    { p: 0 },
    {
      p: 1,
      duration: totalDur,
      ease: 'none',
      onUpdate() {
        const t = timeline.time();
        let locked = 0;
        for (let i = 0; i < SLICE_COUNT; i++) {
          const isLocked = t >= i * STAGGER + ENTER_DURATION * 0.85 && t < exitStart + i * (STAGGER * 0.65);
          labels[i].classList.toggle('locked', isLocked);
          if (isLocked) locked++;
        }
        statusOut.textContent =
          locked === SLICE_COUNT
            ? 'LOCKED · 08 / 08'
            : `ALIGNING · 0${locked} / 0${SLICE_COUNT}`;
      },
    },
    0
  );

  // Start slightly into the rise so slices are immediately caught mid-stagger on load.
  timeline.time(0.28);
}

document.fonts.ready.then(() => {
  buildSlices();
  new ResizeObserver(buildSlices).observe(stage);
});
