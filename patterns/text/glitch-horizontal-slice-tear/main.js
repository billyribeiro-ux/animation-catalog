/**
 * Horizontal slice tear. The headline is cut into horizontal windows, each clipping its
 * own band of the type. A repeating schedule picks a random set of slices and shoves
 * them sideways in hard stepped jumps; each slice returns on its own beat, so the tear
 * reads as independent registration errors rather than one rigid block.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLICES = 6; // horizontal windows cut across the headline
const LOOP = 2.8; // seconds for one pass of the tear schedule
// Tears follow one another almost without a gap and each holds for about half a second, so
// any two moments show different slices out of register.
const TEARS = [
  // at: start in the loop; count: slices that move; reach: max sideways shove in px
  { at: 0.15, count: 4, reach: 18 },
  { at: 0.85, count: 3, reach: 11 },
  { at: 1.55, count: 5, reach: 22 },
  { at: 2.25, count: 2, reach: 13 },
];
const HOLD = 0.46; // seconds a slice stays out of register before it snaps back
const STEPS = 'steps(2)';
// ---------------------------------------------------------------------------------------------

const h1 = document.querySelector('[data-tear]');
const countEl = document.querySelector('[data-count]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const text = h1.textContent.trim();
  h1.setAttribute('aria-label', text);

  // One clip window per slice; each holds a full copy of the headline rolled up so the
  // window frames its own band of the type.
  const windows = [];
  const step = 100 / SLICES;
  for (let i = 0; i < SLICES; i++) {
    const win = document.createElement('div');
    win.className = 'slice';
    win.setAttribute('aria-hidden', 'true');
    win.style.top = i * step + '%';
    win.style.height = step + '%';
    const band = document.createElement('span');
    band.className = 'band';
    band.textContent = text;
    win.appendChild(band);
    h1.appendChild(win);
    gsap.set(band, { yPercent: -i * step });
    windows.push(win);
  }
  h1.classList.add('sliced');

  if (reduced) return;

  let tears = 0;
  const order = gsap.utils.shuffle(windows.map((_, i) => i));
  const tl = gsap.timeline({ repeat: -1 });
  TEARS.forEach((tear) => {
    const picks = order.slice(0, tear.count);
    picks.forEach((idx, k) => {
      const win = windows[idx];
      const dir = Math.random() < 0.5 ? -1 : 1;
      const dist = dir * tear.reach * (0.45 + Math.random() * 0.55);
      const start = tear.at + k * 0.014;
      const hold = HOLD * (0.9 + Math.random() * 0.2);
      // out in one hard step, a second smaller step partway through the hold, then back
      tl.to(win, { x: dist, duration: 0.07, ease: STEPS }, start)
        .to(win, { x: dist * 0.55, duration: 0.05, ease: STEPS }, start + hold * 0.45)
        .to(win, { x: 0, duration: 0.06, ease: STEPS }, start + hold);
    });
    tl.call(
      () => {
        tears += 1;
        countEl.textContent = 'TEAR ' + String(tears).padStart(3, '0');
      },
      null,
      tear.at,
    );
  });
});
