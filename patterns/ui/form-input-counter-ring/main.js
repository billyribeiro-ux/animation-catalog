/**
 * Character counter ring: an SVG circular progress gauge and input-corner ring sweep
 * smoothly around the stroke circumference as text is typed, shifting through safe,
 * warning, and near-limit color thresholds with a subtle pulse near the cap.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_CHARS = 140; // maximum character limit
const WARN_AT = 0.65; // fraction of limit where the ring shifts to amber
const DANGER_AT = 0.88; // fraction of limit where the ring shifts to rose-red and pulses
const RING_SMOOTH = 0.28; // seconds for the SVG arc to catch up to typed characters
const DRAFT_DURATION = 1.65; // seconds to stream the sample editorial bio when clicked
const SAMPLE_BIO =
  'Spatial designer & type critic based in Copenhagen. Editor of Form & Timber and visiting lecturer in architectural signage at KADK.';
const COLORS = {
  safe: '#a78bfa',
  warn: '#f59e0b',
  danger: '#f43f5e',
};
// ---------------------------------------------------------------------------------------------

const input = document.querySelector('[data-input]');
const draftBtn = document.querySelector('[data-draft]');
const ringBox = document.querySelector('[data-ring-box]');
const mainArc = document.querySelector('[data-ring-arc]');
const miniArc = document.querySelector('[data-mini-arc]');
const remainingEl = document.querySelector('[data-remaining]');
const miniNumEl = document.querySelector('[data-mini-num]');
const ratioTextEl = document.querySelector('[data-ratio-text]');
const statusLabelEl = document.querySelector('[data-status-label]');
const toneDotEl = document.querySelector('[data-tone-dot]');
const toneCopyEl = document.querySelector('[data-tone-copy]');
const barFillEl = document.querySelector('[data-bar-fill]');
const frameEl = document.querySelector('[data-frame]');

const MAIN_CIRC = 2 * Math.PI * 28;
const MINI_CIRC = 2 * Math.PI * 14;

mainArc.setAttribute('stroke-dasharray', String(MAIN_CIRC));
miniArc.setAttribute('stroke-dasharray', String(MINI_CIRC));

const meter = { progress: 0 };
let lastZone = 'safe';
let streamTween = null;

function zoneFor(ratio) {
  if (ratio >= DANGER_AT) return 'danger';
  if (ratio >= WARN_AT) return 'warn';
  return 'safe';
}

function paintArcs() {
  const clamped = Math.max(0, Math.min(1, meter.progress));
  mainArc.setAttribute('stroke-dashoffset', String(MAIN_CIRC * (1 - clamped)));
  miniArc.setAttribute('stroke-dashoffset', String(MINI_CIRC * (1 - clamped)));
  gsap.set(barFillEl, { scaleX: clamped });
}

function syncFromText(animate = true) {
  const len = input.value.length;
  const remaining = MAX_CHARS - len;
  const ratio = Math.min(1, len / MAX_CHARS);
  const zone = zoneFor(ratio);
  const color = COLORS[zone];

  remainingEl.textContent = String(remaining);
  miniNumEl.textContent = String(remaining);
  ratioTextEl.textContent = `${len} / ${MAX_CHARS}`;

  if (zone === 'danger') {
    statusLabelEl.textContent = remaining < 0 ? 'Over limit' : 'Near limit';
    toneCopyEl.textContent =
      remaining < 0
        ? `${Math.abs(remaining)} characters over print column limit`
        : `Only ${remaining} characters left before line wrap`;
  } else if (zone === 'warn') {
    statusLabelEl.textContent = 'Tightening';
    toneCopyEl.textContent = `${remaining} characters left · approaching column width`;
  } else {
    statusLabelEl.textContent = 'Comfortable';
    toneCopyEl.textContent = `${remaining} characters remaining for print column`;
  }

  mainArc.style.stroke = color;
  miniArc.style.stroke = color;
  toneDotEl.style.backgroundColor = color;
  barFillEl.style.backgroundColor = color;
  frameEl.style.background = `linear-gradient(135deg, ${color}55, rgba(243, 239, 249, 0.08))`;

  if (zone !== lastZone && zone === 'danger') {
    gsap.fromTo(ringBox, { scale: 1.14 }, { scale: 1, duration: 0.45, ease: 'elastic.out(1, 0.45)' });
  }
  lastZone = zone;

  if (!animate) {
    meter.progress = ratio;
    paintArcs();
    return;
  }

  gsap.to(meter, {
    progress: ratio,
    duration: RING_SMOOTH,
    ease: 'power2.out',
    overwrite: true,
    onUpdate: paintArcs,
  });
}

input.addEventListener('input', () => {
  if (streamTween) streamTween.kill();
  syncFromText(true);
});

draftBtn.addEventListener('click', () => {
  if (streamTween) streamTween.kill();
  const startLen = input.value.length >= SAMPLE_BIO.length - 4 ? 0 : input.value.length;
  const cursor = { chars: startLen };
  streamTween = gsap.to(cursor, {
    chars: SAMPLE_BIO.length,
    duration: DRAFT_DURATION,
    ease: 'none',
    onUpdate() {
      const nextText = SAMPLE_BIO.slice(0, Math.round(cursor.chars));
      if (nextText !== input.value) {
        input.value = nextText;
        syncFromText(true);
      }
    },
  });
});

syncFromText(false);
