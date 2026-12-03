/**
 * Running stopwatch. The readout is driven by the wall clock every frame, centiseconds
 * included, and every LAP_EVERY seconds a split is recorded: the new lap slides into the top
 * of the list, the LAP chip flashes, laps beyond the visible window scroll out, and the
 * fastest lap so far is marked.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LAP_EVERY = 1.1; // seconds between recorded splits
const LAP_ROWS = 7; // splits kept in the list
// -----------------------------------------------------------------------------------------------

const msEl = document.querySelector('[data-ms]');
const csEl = document.querySelector('[data-cs]');
const lapsEl = document.querySelector('[data-laps]');
const chip = document.querySelector('[data-lapchip]');

const pad2 = (n) => String(n).padStart(2, '0');
const fmt = (t) => `${Math.floor(t / 60)}:${pad2(Math.floor(t) % 60)}.${pad2(Math.floor(t * 100) % 100)}`;

const start = performance.now();
let lapStart = start;
let lastRecord = start;
let count = 0;
const splits = [];

function record(now) {
  const total = (now - start) / 1000;
  const split = (now - lapStart) / 1000;
  lapStart = now;
  count += 1;
  splits.push({ n: count, split });

  const li = document.createElement('li');
  li.innerHTML = `<span class="n">LAP ${pad2(count)}</span><span class="t">${fmt(split)}</span><span class="tot">${fmt(total)}</span>`;
  lapsEl.prepend(li);
  gsap.from(li, { y: -16, autoAlpha: 0, duration: 0.45, ease: 'power3.out' });

  // mark the fastest lap so far
  const best = splits.reduce((a, b) => (b.split < a.split ? b : a));
  [...lapsEl.children].forEach((el) => el.classList.remove('best'));
  const bestIndex = count - best.n;
  if (lapsEl.children[bestIndex]) lapsEl.children[bestIndex].classList.add('best');

  // keep the list to LAP_ROWS rows, easing the overflow out
  while (lapsEl.children.length > LAP_ROWS) {
    const last = lapsEl.lastElementChild;
    gsap.to(last, {
      autoAlpha: 0,
      height: 0,
      paddingTop: 0,
      paddingBottom: 0,
      duration: 0.35,
      ease: 'power2.in',
      onComplete: () => last.remove(),
    });
  }

  gsap.fromTo(chip, { scale: 1.16 }, { scale: 1, duration: 0.45, ease: 'power3.out' });
}

function frame(now) {
  const t = (now - start) / 1000;
  msEl.textContent = `${pad2(Math.floor(t / 60))}:${pad2(Math.floor(t) % 60)}`;
  csEl.textContent = `.${pad2(Math.floor(t * 100) % 100)}`;
  if (now - lastRecord >= LAP_EVERY * 1000) {
    lastRecord += LAP_EVERY * 1000;
    record(now);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
