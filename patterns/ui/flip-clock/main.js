/**
 * Split-flap clock. Each digit is four layers: the settled top and bottom halves, and two flaps.
 * On a change the settled top already shows the new digit; the old top half (a flap) falls away
 * on its hinge, then the new bottom half drops in. A ticker aligned to the wall clock drives it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HALF = 0.28; // seconds for each half of a flip
const TOP_EASE = 'power2.in'; // the old top flap falls away
const BOTTOM_EASE = 'power2.out'; // the new bottom flap drops in
const BLINK = true; // dip the colons on each second
// ---------------------------------------------------------------------------------------------

const clock = document.querySelector('[data-clock]');
const date = document.querySelector('[data-date]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const digits = [];
const colons = [];

// Four layers per digit: `top` and `bottom` are the settled halves, `leafTop` and `leafBottom` turn.
function makeDigit() {
  const digit = document.createElement('span');
  digit.className = 'digit';
  digit.innerHTML =
    '<span class="half half--top"><b>0</b></span>' +
    '<span class="half half--bottom"><b>0</b></span>' +
    '<span class="half half--top leaf leaf--top"><b>0</b></span>' +
    '<span class="half half--bottom leaf leaf--bottom"><b>0</b></span>';
  const [top, bottom, leafTop, leafBottom] = digit.querySelectorAll('b');
  return { digit, top, bottom, leafTop, leafBottom, value: '0' };
}

['hours', 'minutes', 'seconds'].forEach((unit, index) => {
  if (index) {
    const colon = document.createElement('span');
    colon.className = 'colon';
    colon.setAttribute('aria-hidden', 'true');
    colon.innerHTML = '<i></i><i></i>';
    clock.append(colon);
    colons.push(colon);
  }
  const group = document.createElement('span');
  group.className = 'group';
  group.setAttribute('aria-hidden', 'true');
  group.dataset.unit = unit;
  for (let i = 0; i < 2; i++) {
    const state = makeDigit();
    group.append(state.digit);
    digits.push(state);
  }
  clock.append(group);
});

function flip(state, value) {
  const old = state.value;
  if (old === value) return;
  state.value = value;
  if (reduced) {
    state.top.textContent = state.bottom.textContent = value;
    return;
  }
  state.top.textContent = value; // already shows what is arriving
  state.leafTop.textContent = old; // the old top half, about to fall
  state.leafBottom.textContent = value; // the new bottom half, waiting to drop
  gsap
    .timeline()
    .set(state.leafTop, { rotationX: 0 })
    .set(state.leafBottom, { rotationX: 90 })
    .to(state.leafTop, { rotationX: -90, duration: HALF, ease: TOP_EASE }, 0)
    .to(state.leafBottom, { rotationX: 0, duration: HALF, ease: BOTTOM_EASE }, HALF)
    .add(() => {
      state.bottom.textContent = value;
    });
}

function tick() {
  const now = new Date();
  const text = [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((part) => String(part).padStart(2, '0'))
    .join('');
  digits.forEach((state, index) => flip(state, text[index]));
  if (BLINK && !reduced) {
    gsap.fromTo(colons, { opacity: 0.25 }, { opacity: 1, duration: 0.55, ease: 'power2.out', overwrite: true });
  }
  date.textContent = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

// Fire on each wall-clock second so the flaps stay in step with the time.
function loop() {
  tick();
  setTimeout(loop, 1000 - (Date.now() % 1000));
}
loop();
