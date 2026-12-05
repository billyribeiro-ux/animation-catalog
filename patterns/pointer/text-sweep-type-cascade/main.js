/**
 * Sweep type cascade. The pointer's x across the line is a caret position: letters the
 * caret has passed stand typed (risen, inked, slightly tilted like hand-set sorts) and
 * letters behind a receding caret fall back to faint ghost sorts. A block caret glides
 * along the line and blinks like a light-table cursor.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LINE = 'SWEEP TO SET TYPE';
const CARET_EASE = 14; // how fast the caret glides to the pointer
// ---------------------------------------------------------------------------------------------

const galley = document.querySelector('[data-galley]');
const line = document.querySelector('[data-line]');
const caret = document.querySelector('[data-caret]');
const count = document.querySelector('[data-count]');

const chars = [];
for (const ch of LINE) {
  const span = document.createElement('span');
  span.className = 'ch';
  span.textContent = ch === ' ' ? '\u00A0' : ch;
  span.style.setProperty('--tilt', `${(Math.random() * 2.4 - 1.2).toFixed(2)}deg`);
  line.appendChild(span);
  chars.push(span);
}

let typed = 0;
function setTyped(n) {
  n = Math.max(0, Math.min(LINE.length, n));
  if (n === typed) return;
  if (n > typed) {
    for (let i = typed; i < n; i++) chars[i].classList.add('on');
  } else {
    for (let i = n; i < typed; i++) chars[i].classList.remove('on');
  }
  typed = n;
  count.textContent = `${typed} / ${LINE.length} ems set`;
}

let rect = null;
function measure() {
  rect = line.getBoundingClientRect();
}
document.fonts.ready.then(measure);

const pointer = { x: null, u: 0.5 };
window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
});

let caretX = null;
let last = 0;
function loop(now) {
  const dt = last ? Math.min(0.033, (now - last) / 1000) : 0.016;
  last = now;
  if (rect) {
    if (pointer.x !== null) {
      pointer.u = Math.max(0, Math.min(1, (pointer.x - rect.left) / rect.width));
    }
    setTyped(Math.round(pointer.u * LINE.length));
    const atEnd = typed >= LINE.length;
    const slot = chars[Math.min(typed, LINE.length - 1)];
    const target = atEnd ? slot.offsetLeft + slot.offsetWidth - 2 : slot.offsetLeft;
    if (caretX === null) caretX = target;
    caretX += (target - caretX) * (1 - Math.exp(-CARET_EASE * dt));
    caret.style.transform = `translate3d(${caretX.toFixed(1)}px, 0, 0)`;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', measure);
