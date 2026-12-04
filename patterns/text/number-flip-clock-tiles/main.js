/**
 * Split-flap clock. Every digit is a card cut into a fixed top half and a fixed
 * bottom half. On a change the next digit's top flap falls to horizontal around
 * the middle hinge, then its bottom flap stands up — the Solari board mechanic.
 * Multiple digits cascade a beat apart; the colons blink on their own rhythm.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_IN = 0.26; // seconds the top flap takes to fall to horizontal
const FLIP_OUT = 0.26; // seconds the bottom flap takes to stand up
const CASCADE = 0.055; // extra delay per card when several flip at once
const CHECK_MS = 120; // how often the board reads the wall clock
// ---------------------------------------------------------------------------------------------

const clock = document.querySelector('[data-clock]');
const GROUPS = 3;
const PER_GROUP = 2;

function makeHalf(cls) {
  const half = document.createElement('div');
  half.className = 'half ' + cls;
  const glyph = document.createElement('span');
  half.appendChild(glyph);
  return half;
}

function makeCard() {
  const card = document.createElement('div');
  card.className = 'card';
  const top = makeHalf('top');
  const bottom = makeHalf('bottom');
  const ft = makeHalf('flip ft');
  const fb = makeHalf('flip fb');
  const seam = document.createElement('div');
  seam.className = 'seam';
  card.append(top, bottom, ft, fb, seam);
  gsap.set(ft, { visibility: 'hidden' });
  gsap.set(fb, { rotationX: 90, visibility: 'hidden' });
  return { el: card, top, bottom, ft, fb, tl: null };
}

const cards = [];
for (let g = 0; g < GROUPS; g++) {
  if (g > 0) {
    const colon = document.createElement('div');
    colon.className = 'colon';
    colon.innerHTML = '<span></span><span></span>';
    clock.appendChild(colon);
  }
  const group = document.createElement('div');
  group.className = 'group';
  clock.appendChild(group);
  for (let i = 0; i < PER_GROUP; i++) {
    const card = makeCard();
    group.appendChild(card.el);
    cards.push(card);
  }
}

function setStatic(card, digit) {
  card.top.firstChild.textContent = digit;
  card.bottom.firstChild.textContent = digit;
}

function flipTo(card, digit, delay) {
  if (card.tl) card.tl.kill();
  // The falling flap carries the next digit; the static top switches immediately
  // because it is revealed the moment the flap leaves it.
  card.ft.firstChild.textContent = digit;
  card.fb.firstChild.textContent = digit;
  card.top.firstChild.textContent = digit;
  gsap.set(card.ft, { visibility: 'visible' });
  card.tl = gsap
    .timeline({
      delay,
      onComplete() {
        card.bottom.firstChild.textContent = digit;
        gsap.set(card.ft, { visibility: 'hidden' });
        gsap.set(card.fb, { visibility: 'hidden', rotationX: 90 });
      },
    })
    .fromTo(card.ft, { rotationX: 0 }, { rotationX: -90, duration: FLIP_IN, ease: 'power2.in' }, 0)
    .set(card.fb, { visibility: 'visible' }, FLIP_IN)
    .fromTo(card.fb, { rotationX: 90 }, { rotationX: 0, duration: FLIP_OUT, ease: 'power2.out' }, FLIP_IN);
}

function readClock() {
  const now = new Date();
  return (
    String(now.getHours()).padStart(2, '0') +
    String(now.getMinutes()).padStart(2, '0') +
    String(now.getSeconds()).padStart(2, '0')
  );
}

let shown = readClock();
cards.forEach((card, i) => setStatic(card, shown[i]));

setInterval(() => {
  const next = readClock();
  let order = 0;
  for (let i = 0; i < cards.length; i++) {
    if (next[i] !== shown[i]) {
      flipTo(cards[i], next[i], order * CASCADE);
      order++;
    }
  }
  shown = next;
}, CHECK_MS);
