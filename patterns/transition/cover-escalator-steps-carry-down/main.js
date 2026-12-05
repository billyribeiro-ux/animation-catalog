/**
 * Escalator steps carry-down: the current feature is sliced into horizontal steps that ride
 * down the viewport one after another — a descending staircase with a tread edge on each
 * step — folding flat as they reach the bottom landing, while the next feature descends from
 * above and unfolds flat into their place. Clicking again carries the page back up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEPS = 6; // how many escalator steps the page is sliced into
const STAGGER = 0.06; // seconds between successive steps
const EXIT_SECONDS = 0.9; // seconds a step takes to ride out
const FOLD_SECONDS = 0.22; // seconds a step takes to fold flat at the landing
const ENTER_AT = 0.25; // timeline moment the incoming page starts descending
const ENTER_SECONDS = 0.6; // seconds an incoming step takes to settle flat
// ---------------------------------------------------------------------------------------------

// The slice clones re-use the view's image URLs; decode them up front so the arriving page
// rasterises instantly instead of tearing mid-ride under software rendering.
[...document.images].forEach((img) => {
  if (img.decode) img.decode().catch(() => {});
});

const views = {
  a: document.querySelector('[data-view="a"]'),
  b: document.querySelector('[data-view="b"]'),
};
const rowsLayer = document.querySelector('[data-rows]');
const button = document.querySelector('[data-next]');
const label = document.querySelector('[data-label]');
const arrow = document.querySelector('[data-arrow]');
let current = 'a';
let busy = false;

// Build one escalator: STEPS windows onto the view, each carrying a full-height clone offset
// so the slices line up into the original page.
function slice(view, yOffset) {
  const vh = window.innerHeight;
  const rowH = vh / STEPS;
  const made = [];
  for (let i = 0; i < STEPS; i++) {
    const row = document.createElement('div');
    row.className = 'row';
    row.style.top = i * rowH + yOffset + 'px';
    row.style.height = rowH + 1 + 'px';
    const face = document.createElement('div');
    face.className = 'face';
    face.style.top = -i * rowH + 'px';
    face.style.height = vh + 'px';
    const clone = view.cloneNode(true);
    clone.style.visibility = 'visible';
    face.appendChild(clone);
    row.appendChild(face);
    rowsLayer.appendChild(row);
    made.push(row);
  }
  return made;
}

function run(direction) {
  if (busy) return;
  busy = true;
  button.classList.add('is-busy');
  const vh = window.innerHeight;
  const fromKey = direction > 0 ? 'a' : 'b';
  const toKey = direction > 0 ? 'b' : 'a';
  const from = views[fromKey];
  const to = views[toKey];
  const outRows = slice(from, 0);
  const inRows = slice(to, direction > 0 ? -vh : vh);
  from.classList.remove('is-live');

  const foldOrigin = direction > 0 ? '50% 100%' : '50% 0%';
  const tl = gsap.timeline({
    onComplete() {
      rowsLayer.innerHTML = '';
      to.classList.add('is-live');
      current = toKey;
      label.textContent = direction > 0 ? 'Previous feature' : 'Next feature';
      arrow.textContent = direction > 0 ? '↑' : '↓';
      button.classList.remove('is-busy');
      busy = false;
    },
  });
  outRows.forEach((row, i) => {
    const at = i * STAGGER;
    tl.fromTo(
      row,
      { y: 0, rotationX: 0 },
      // Constant speed: an escalator rides at a steady rate, and a strongly eased
      // exit hides the outgoing steps below the viewport within the first moment.
      { y: direction > 0 ? vh : -vh, duration: EXIT_SECONDS, ease: 'none' },
      at
    ).to(
      row,
      {
        rotationX: direction > 0 ? -72 : 72,
        transformOrigin: foldOrigin,
        duration: FOLD_SECONDS,
        ease: 'power2.in',
      },
      at + EXIT_SECONDS - FOLD_SECONDS + 0.1
    );
  });
  inRows.forEach((row, i) => {
    const at = ENTER_AT + i * STAGGER;
    // Incoming rows are already positioned one viewport above (or below) via their top
    // offset, so the travel itself is the extra step down to their natural place. They
    // stay unrotated: rotated image slices rasterise torn under software rendering.
    tl.fromTo(
      row,
      { y: 0 },
      { y: direction > 0 ? vh : -vh, duration: ENTER_SECONDS, ease: 'power2.out' },
      at
    );
  });
  // Show the real incoming view beneath the steps while they ride, so its paint is long
  // done before the rows are cleared — a view revealed only at the end rasterises torn
  // under software rendering.
  tl.add(() => to.classList.add('is-live'), ENTER_AT + 0.5);
}

button.addEventListener('click', () => run(current === 'a' ? 1 : -1));
