/**
 * Cursor marker highlight: a chisel-tip highlighter cursor follows the pointer and sweeps warm
 * fluorescent ink under every word it crosses, interpolating fast pointer jumps so strokes stay
 * continuous across the essay.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_LERP = 0.26; // smoothing factor per frame for the marker nib
const HIT_PADDING_X = 16; // horizontal touch tolerance around each word in px
const HIT_PADDING_Y = 14; // vertical touch tolerance around each word in px
const SAMPLE_STEP = 12; // px spacing used to interpolate fast pointer moves
// ---------------------------------------------------------------------------------------------

const essay = document.querySelector('[data-essay]');
const marker = document.querySelector('[data-marker]');
const countEl = document.querySelector('[data-count]');
const clearBtn = document.querySelector('[data-clear]');

// Wrap each word inside markable blocks while preserving natural whitespace and line breaks.
const wordSpans = [];
document.querySelectorAll('[data-markable]').forEach((block) => {
  const tokens = block.textContent.trim().split(/(\s+)/);
  block.textContent = '';
  tokens.forEach((token) => {
    if (!token) return;
    if (/^\s+$/.test(token)) {
      block.appendChild(document.createTextNode(' '));
      return;
    }
    const span = document.createElement('span');
    span.className = 'word';
    span.textContent = token;
    block.appendChild(span);
    wordSpans.push(span);
  });
});

let boxes = [];
let markedCount = 0;

function measureWords() {
  boxes = wordSpans.map((el) => {
    const r = el.getBoundingClientRect();
    return { el, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
  });
}

function updateCounter() {
  countEl.textContent = String(markedCount).padStart(2, '0');
}

function markAt(x, y) {
  let hitAny = false;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (
      x >= b.left - HIT_PADDING_X &&
      x <= b.right + HIT_PADDING_X &&
      y >= b.top - HIT_PADDING_Y &&
      y <= b.bottom + HIT_PADDING_Y
    ) {
      hitAny = true;
      if (!b.el.classList.contains('is-marked')) {
        b.el.classList.add('is-marked');
        markedCount++;
      }
    }
  }
  if (hitAny) updateCounter();
  return hitAny;
}

const state = {
  targetX: window.innerWidth * 0.28,
  targetY: window.innerHeight * 0.11,
  x: window.innerWidth * 0.28,
  y: window.innerHeight * 0.11,
  prevPointerX: null,
  prevPointerY: null,
};

window.addEventListener('pointermove', (event) => {
  const x = event.clientX;
  const y = event.clientY;
  state.targetX = x;
  state.targetY = y;

  let touched = false;
  if (state.prevPointerX !== null) {
    const dx = x - state.prevPointerX;
    const dy = y - state.prevPointerY;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / SAMPLE_STEP));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      if (markAt(state.prevPointerX + dx * t, state.prevPointerY + dy * t)) touched = true;
    }
  } else {
    touched = markAt(x, y);
  }

  marker.classList.toggle('is-drawing', touched);
  state.prevPointerX = x;
  state.prevPointerY = y;
});

clearBtn.addEventListener('click', () => {
  wordSpans.forEach((el) => el.classList.remove('is-marked'));
  markedCount = 0;
  updateCounter();
});

new ResizeObserver(measureWords).observe(essay);
document.fonts.ready.then(measureWords);
measureWords();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.08, (now - lastTime) / 1000);
  lastTime = now;

  const factor = 1 - Math.pow(1 - FOLLOW_LERP, dt * 60);
  state.x += (state.targetX - state.x) * factor;
  state.y += (state.targetY - state.y) * factor;
  marker.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0)`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
