/**
 * Drag the current page aside like a playing card.
 *
 * The pointer drags the ivory sheet right: it slides with the finger, its corners round,
 * its shadow deepens and it tilts a couple of degrees, while the previous page beneath
 * scales up out of its dim. Releasing past a third of the page width commits — the sheet
 * flies off and the page beneath is promoted — before that it snaps home. The meter at
 * the foot reads the drag against the page's own width, with the notch at the commit
 * third, and the readout only says "release to file back" once the drag is past it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHEET_W = 480; // px, the page card's width
const COMMIT_AT = 160; // px, a third of the page width; past this a release commits
const MAX_DX = 320; // px, the drag's hard limit
const TILT = 2.4; // deg of rotation at full drag
const ROUND = 22; // px of corner radius at full drag
const RUBBER = 70; // px of give dragging against the gesture
// -------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const fill = document.querySelector('[data-fill]');
const state = document.querySelector('[data-state]');
const count = document.querySelector('[data-count]');

const PAGES = [
  {
    no: 12,
    head: 'Notes on slow colour',
    lede: 'Pigments that take a season to cure, and the painters who let them.',
    img: "/assets/abstract-05.jpg",
    cols: [
      'Umber ground in linseed keeps a warmth no tube colour carries; the studio grinds its own and lets it settle through the winter.',
      'Panels cool slowly, door open to the frost, so the film hardens without a crack. Rushed varnish yellows within a year.',
    ],
    folio: 'Spring 2026 — plates 40–47',
  },
  {
    no: 11,
    head: 'Quiet machines',
    lede: 'Gears that wait, valves that hold their breath — a catalogue of patience.',
    img: "/assets/abstract-04.jpg",
    cols: [
      'The governor sleeps until the line surges; then it breathes once and the wheel finds its old tempo again.',
      'A valve that holds is not stuck — it is waiting for the pressure to mean it. Most jammed things are merely patient.',
    ],
    folio: 'Winter 2025 — plates 32–39',
  },
  {
    no: 10,
    head: 'A field guide to frost',
    lede: 'What the cold writes on glass, and how to read it before the sun does.',
    img: "/assets/abstract-02.jpg",
    cols: [
      'Feathered frost starts at the pane\'s coldest corner and runs inward like a tide, filling the frame it is given.',
      'The almanac keeps a page for the first hard frost of each year; sixty years of them make a calendar of winters.',
    ],
    folio: 'Autumn 2025 — plates 24–31',
  },
  {
    no: 9,
    head: 'The almanac of dust',
    lede: 'Settling rates, shelf shadows, and the arithmetic of things left alone.',
    img: "/assets/abstract-07.jpg",
    cols: [
      'A bookshelf left for a season grows its own stratigraphy: dust above, salt below, one grey seam where the two met.',
      'The keepers wipe nothing. The ledger records the layers instead, and the record is the cleaner.',
    ],
    folio: 'Summer 2025 — plates 16–23',
  },
];

let idx = 0;
let dx = 0;
let busy = false;
let dragging = false;
let startX = 0;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const page = (i) => PAGES[((i % PAGES.length) + PAGES.length) % PAGES.length];

function pageHTML(p, slate) {
  return `
    <div class="page page--${slate ? 'slate' : 'ivory'}">
      <div class="mast"><span>The Field Ledger</span><span>No. ${p.no}</span></div>
      <h2 class="head">${p.head}</h2>
      <p class="lede">${p.lede}</p>
      <div class="pic" style="background-image:url('${p.img}')"></div>
      <div class="cols"><p>${p.cols[0]}</p><p>${p.cols[1]}</p></div>
      <p class="folio">${p.folio}</p>
    </div>`;
}

function currentEl() {
  return deck.querySelector('.sheet--current');
}
function underEl() {
  return deck.querySelector('.sheet--under');
}

function layout() {
  const cur = currentEl();
  const und = underEl();
  cur.innerHTML = pageHTML(page(idx), false);
  und.innerHTML = pageHTML(page(idx + 1), true);
  und.insertAdjacentHTML('beforeend', '<div class="under-dim" data-dim></div>');
  count.textContent = String(page(idx).no);
  gsap.set(cur, { clearProps: 'all' });
  gsap.set(und, { clearProps: 'all' });
  dx = 0;
  render();
}

function render() {
  const cur = currentEl();
  const und = underEl();
  const dim = und.querySelector('[data-dim]');
  const p = clamp(dx / MAX_DX, 0, 1); // 0..1 across the drag's range
  const armed = dx >= COMMIT_AT;
  cur.style.transform = `translateX(${dx}px) rotate(${(dx / MAX_DX) * TILT}deg)`;
  cur.style.borderRadius = `${2 + (ROUND - 2) * p}px`;
  cur.style.boxShadow = `0 ${18 + 34 * p}px ${44 + 60 * p}px rgba(8, 9, 12, ${0.35 + 0.3 * p})`;
  und.style.transform = `scale(${0.94 + 0.05 * p}) translateX(${dx * -0.06}px)`;
  if (dim) dim.style.opacity = String(0.55 - 0.5 * p);
  fill.style.transform = `scaleX(${clamp(dx / SHEET_W, 0, 1)})`;
  state.textContent = armed ? 'Release — files the page back' : 'Release under ⅓ snaps home';
  state.classList.toggle('armed', armed);
}

deck.addEventListener('pointerdown', (e) => {
  if (busy || !e.target.closest('.sheet--current')) return;
  dragging = true;
  startX = e.clientX;
  currentEl().setPointerCapture(e.pointerId);
});
deck.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  dx = clamp(e.clientX - startX, -RUBBER, MAX_DX + 20);
  render();
});
deck.addEventListener('pointerup', release);
deck.addEventListener('pointercancel', release);

function release() {
  if (!dragging) return;
  dragging = false;
  if (dx >= COMMIT_AT) commit();
  else snapBack();
}

function snapBack() {
  busy = true;
  const from = dx;
  const proxy = { x: from };
  gsap.to(proxy, {
    x: 0,
    duration: 0.6,
    ease: 'power3.out',
    onUpdate() {
      dx = proxy.x;
      render();
    },
    onComplete() {
      busy = false;
    },
  });
}

function commit() {
  busy = true;
  const flown = currentEl();
  const rising = underEl();
  const dim = rising.querySelector('[data-dim]');
  const proxy = { p: 0 };
  gsap.to(flown, { x: 700, rotation: TILT * 2.4, autoAlpha: 0, duration: 0.55, ease: 'power2.in' });
  gsap.to(proxy, {
    p: 1,
    duration: 0.55,
    ease: 'power2.inOut',
    onUpdate() {
      rising.style.transform = `scale(${0.94 + 0.06 * proxy.p})`;
      if (dim) dim.style.opacity = String(0.55 - 0.55 * proxy.p);
    },
    onComplete() {
      flown.classList.remove('sheet--current');
      flown.classList.add('sheet--under');
      rising.classList.remove('sheet--under');
      rising.classList.add('sheet--current');
      idx += 1;
      layout();
      busy = false;
    },
  });
}

layout();
