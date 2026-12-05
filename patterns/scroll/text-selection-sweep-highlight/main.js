/**
 * Faux text selection sweep. The article's words are wrapped in spans; scroll progress
 * slides a fixed-width selection window across them, native-style drag handles ride the
 * first and last word of the window, and a small action menu follows the selection end.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WINDOW_WORDS = 12; // words held by the travelling selection
// -----------------------------------------------------------------------------------------------

const doc = document.querySelector('[data-doc]');
const hStart = document.querySelector('[data-hstart]');
const hEnd = document.querySelector('[data-hend]');
const menu = document.querySelector('[data-menu]');
const words = [];
let first = -1;

document.fonts.ready.then(() => {
  for (const el of document.querySelectorAll('[data-sweep]')) {
    const parts = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    parts.forEach((word, index) => {
      if (index) el.append(' ');
      const span = document.createElement('span');
      span.className = 'w';
      span.textContent = word;
      el.append(span);
      words.push(span);
    });
  }
  update(true);
});

function place(handle, span, atStart) {
  const docBox = doc.getBoundingClientRect();
  const box = span.getBoundingClientRect();
  if (atStart) {
    handle.style.left = (box.left - docBox.left - 6) + 'px';
    handle.style.top = (box.top - docBox.top - 24) + 'px';
  } else {
    handle.style.left = (box.right - docBox.left - 7) + 'px';
    handle.style.top = (box.bottom - docBox.top - 12) + 'px';
  }
}

function update(force) {
  if (words.length === 0) return;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  const start = Math.round(p * (words.length - WINDOW_WORDS));
  if (start === first && !force) return;
  if (first >= 0) {
    for (let i = first; i < first + WINDOW_WORDS; i++) words[i].classList.remove('sel');
  }
  for (let i = start; i < start + WINDOW_WORDS; i++) words[i].classList.add('sel');
  first = start;
  place(hStart, words[start], true);
  place(hEnd, words[start + WINDOW_WORDS - 1], false);
  const docBox = doc.getBoundingClientRect();
  const endBox = words[start + WINDOW_WORDS - 1].getBoundingClientRect();
  menu.style.left = Math.round(endBox.right - docBox.left - menu.offsetWidth / 2) + 'px';
  menu.style.top = Math.round(endBox.top - docBox.top - 52) + 'px';
  hStart.classList.add('show');
  hEnd.classList.add('show');
  menu.classList.add('show');
}

let lastY = -1;
function tick() {
  if (window.scrollY !== lastY) {
    lastY = window.scrollY;
    update(false);
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

window.addEventListener('resize', () => update(true));
