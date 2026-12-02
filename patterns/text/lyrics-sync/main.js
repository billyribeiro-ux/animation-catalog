/**
 * Synchronized lyric lines locked to a music playhead.
 *
 * Each lyric line declares its timestamp on the track clock. When the playhead crosses into
 * a new line, the lyric stack glides via GSAP so the active line centers on the fixed playhead
 * rail, scales up softly, and fills its inline progress bar. Clicking any line or the scrub bar
 * jumps straight to that timestamp.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LYRICS = [
  { at: 0.0, text: 'Harbor bells ring out through the mist' },
  { at: 1.2, text: 'Lanterns drift across the breakwater' },
  { at: 2.4, text: 'Salt on the cedar rail, cold in the wind' },
  { at: 3.6, text: 'Every compass needle leans toward the tide' },
  { at: 4.8, text: 'Keep the radio tuned to channel nine' },
  { at: 6.0, text: 'Where the night boats answer from the sound' },
  { at: 7.2, text: 'Blue meridian rising past the pier' },
  { at: 8.4, text: 'And the shoreline disappears in amber glow' },
];
const TRACK_DURATION = 9.8; // clip duration in seconds before looping
const VERSE_OFFSET = 72; // display clock offset in seconds (01:12)
const START_TIME = 1.55; // initial seconds so line 2 is anchored on load
const SCROLL_DURATION = 0.55; // seconds for lyric list to glide to the active line
const ANCHOR_RATIO = 0.4; // vertical fraction of the lyric pane where the active line locks
// ---------------------------------------------------------------------------------------------

const pane = document.querySelector('[data-pane]');
const list = document.querySelector('[data-list]');
const guide = document.querySelector('[data-guide]');
const rail = document.querySelector('[data-rail]');
const railFill = document.querySelector('[data-rail-fill]');
const railThumb = document.querySelector('[data-rail-thumb]');
const elapsedEl = document.querySelector('[data-elapsed]');
const totalEl = document.querySelector('[data-total]');
const lineBadgeEl = document.querySelector('[data-line-badge]');
const toggleBtn = document.querySelector('[data-toggle]');
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
guide.style.top = `${ANCHOR_RATIO * 100}%`;

function formatMMSS(totalSec) {
  const whole = Math.floor(totalSec);
  const mins = String(Math.floor(whole / 60)).padStart(2, '0');
  const secs = String(whole % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

totalEl.textContent = formatMMSS(VERSE_OFFSET + TRACK_DURATION);

const rows = LYRICS.map((line, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'lyric-row';
  button.dataset.state = 'upcoming';

  const ts = document.createElement('span');
  ts.className = 'lyric-ts';
  ts.textContent = formatMMSS(VERSE_OFFSET + line.at);

  const body = document.createElement('span');
  body.className = 'lyric-body';

  const text = document.createElement('span');
  text.className = 'lyric-text';
  text.textContent = line.text;

  const meter = document.createElement('span');
  meter.className = 'lyric-meter';
  const fill = document.createElement('span');
  fill.className = 'lyric-meter-fill';
  meter.appendChild(fill);

  body.append(text, meter);
  button.append(ts, body);

  button.addEventListener('click', () => {
    elapsed = line.at + 0.02;
    lastTick = performance.now();
    sync(elapsed, false);
  });

  list.appendChild(button);
  return { button, fill, line, index };
});

let playing = true;
let elapsed = START_TIME;
let lastTick = performance.now();
let activeIndex = -1;

toggleBtn.addEventListener('click', () => {
  playing = !playing;
  toggleBtn.textContent = playing ? 'Pause' : 'Play';
  lastTick = performance.now();
});

prevBtn.addEventListener('click', () => {
  const target = Math.max(0, activeIndex - 1);
  elapsed = LYRICS[target].at + 0.02;
  lastTick = performance.now();
  sync(elapsed, false);
});

nextBtn.addEventListener('click', () => {
  const target = (activeIndex + 1) % LYRICS.length;
  elapsed = LYRICS[target].at + 0.02;
  lastTick = performance.now();
  sync(elapsed, false);
});

rail.addEventListener('click', (event) => {
  const rect = rail.getBoundingClientRect();
  const frac = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  elapsed = frac * TRACK_DURATION;
  lastTick = performance.now();
  sync(elapsed, false);
});

function findActiveLine(sec) {
  let found = 0;
  for (let i = 0; i < LYRICS.length; i++) {
    if (sec >= LYRICS[i].at) found = i;
  }
  return found;
}

function centerRow(index, immediate) {
  const rowEl = rows[index]?.button;
  if (!rowEl) return;
  const anchorY = pane.clientHeight * ANCHOR_RATIO;
  const rowCenter = rowEl.offsetTop + rowEl.offsetHeight * 0.45;
  const targetY = anchorY - rowCenter;

  if (immediate || reduced) {
    gsap.set(list, { y: targetY });
  } else {
    gsap.to(list, {
      y: targetY,
      duration: SCROLL_DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }
}

function sync(sec, immediate = false) {
  const index = findActiveLine(sec);
  if (index !== activeIndex) {
    activeIndex = index;
    rows.forEach((row, i) => {
      const state = i < index ? 'past' : i === index ? 'active' : 'upcoming';
      row.button.dataset.state = state;
      const scale = i === index ? 1.035 : 0.96;
      const xShift = i === index ? 6 : 0;
      if (immediate || reduced) {
        gsap.set(row.button, { scale, x: xShift });
      } else {
        gsap.to(row.button, {
          scale,
          x: xShift,
          duration: 0.42,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
    });
    centerRow(index, immediate);
  }

  // Update per-line fill meter for the active line and clear/complete siblings.
  for (let i = 0; i < rows.length; i++) {
    const start = LYRICS[i].at;
    const end = i < LYRICS.length - 1 ? LYRICS[i + 1].at : TRACK_DURATION;
    const p = i < index ? 1 : i > index ? 0 : Math.max(0, Math.min(1, (sec - start) / (end - start)));
    rows[i].fill.style.transform = `scaleX(${p.toFixed(4)})`;
  }

  // Update left playhead rail and telemetry.
  const norm = Math.max(0, Math.min(1, sec / TRACK_DURATION));
  railFill.style.transform = `scaleX(${norm.toFixed(4)})`;
  railThumb.style.left = `${(norm * 100).toFixed(2)}%`;
  elapsedEl.textContent = formatMMSS(VERSE_OFFSET + sec);
  lineBadgeEl.textContent = `LINE ${String(index + 1).padStart(2, '0')} / ${String(LYRICS.length).padStart(2, '0')}`;
}

window.addEventListener('resize', () => {
  if (activeIndex >= 0) centerRow(activeIndex, true);
});

document.fonts.ready.then(() => {
  sync(elapsed, true);
});
sync(elapsed, true);

function frame(now) {
  const dt = Math.max(0, (now - lastTick) / 1000);
  lastTick = now;
  if (playing) {
    elapsed = (elapsed + dt) % TRACK_DURATION;
    sync(elapsed, false);
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
