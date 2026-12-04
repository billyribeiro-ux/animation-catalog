/**
 * Slot-machine lever carousel.
 *
 * Pulling the lever swings the arm down and springs it back while the vertical reel runs
 * through several pours and eases into the chosen one — a long power4.inOut move that starts
 * slow, rushes the middle, and lands softly. Motion blur peaks at top speed, the reels are
 * three identical copies of the list so the run can always continue downward, and after
 * landing the position is normalised back into the middle copy with an invisible jump.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_H = 140; // height of one reel card, must match CSS
const ADVANCE = 5; // slides the reel travels per pull
const SPIN_TIME = 2.3; // seconds the reel spin takes
const PEAK_BLUR = 5; // px of motion blur at top speed
const PULL_ANGLE = 118; // degrees the lever arm swings down
const ITEMS = [
  { name: 'Cardamom Latte', notes: 'steamed oat · black lime', price: '4.5', c: '#d9a441' },
  { name: 'Blood Orange Spritz', notes: 'bitter soda · salt rim', price: '6.0', c: '#d24a2e' },
  { name: 'Matcha Tonic', notes: 'cold whisk · yuzu', price: '5.5', c: '#7a9a4e' },
  { name: 'Hazelnut Cortado', notes: 'double ristretto · velvet', price: '4.0', c: '#8a5a33' },
  { name: 'Berry Colada', notes: 'coconut whip · lime zest', price: '6.5', c: '#b04a78' },
  { name: 'Cocoa Espresso', notes: '70% dark · demerara', price: '3.5', c: '#5c3a28' },
];
// ---------------------------------------------------------------------------------------------

const COUNT = ITEMS.length;
const COPIES = 3;
const COPY = 1; // the middle copy is home
const reel = document.querySelector('[data-reel]');
const arm = document.querySelector('[data-arm]');
const lever = document.querySelector('[data-lever]');
const stamp = document.querySelector('[data-stamp]');
const tokenEl = document.querySelector('[data-token]');

const slides = [];
for (let copy = 0; copy < COPIES; copy++) {
  ITEMS.forEach((item, i) => {
    const slide = document.createElement('div');
    slide.className = 'slide';
    slide.innerHTML = `
      <span class="swatch" style="background:${item.c}"></span>
      <div class="meta">
        <p class="no">№ ${String(i + 1).padStart(3, '0')} — daily pour</p>
        <h3>${item.name}</h3>
        <p class="notes">${item.notes}</p>
      </div>
      <span class="price">${item.price}</span>`;
    reel.appendChild(slide);
    slides.push(slide);
  });
}

const yFor = (abs) => SLIDE_H - abs * SLIDE_H; // slide `abs` sits centred in the window

let index = 0;
let busy = false;
let tokens = 12;

gsap.set(reel, { y: yFor(COPY + index) });

function pull() {
  if (busy) return;
  busy = true;
  tokens = tokens > 1 ? tokens - 1 : 12;
  tokenEl.textContent = String(tokens).padStart(2, '0');

  const nextIndex = (index + ADVANCE) % COUNT;
  const targetAbs = COPY + index + ADVANCE;

  const tl = gsap.timeline({
    onComplete: () => {
      gsap.set(reel, { y: yFor(COPY + nextIndex), filter: 'blur(0px)' });
      index = nextIndex;
      stamp.textContent = `Poured — № ${String(nextIndex + 1).padStart(3, '0')} · ${ITEMS[nextIndex].name}`;
      gsap.fromTo(slides[COPY + nextIndex], { scale: 1.05 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.5)' });
      busy = false;
    },
  });

  tl.to(arm, { rotation: PULL_ANGLE, duration: 0.3, ease: 'power3.in' }, 0)
    .to(reel, { y: yFor(targetAbs), duration: SPIN_TIME, ease: 'power4.inOut' }, 0.22)
    .fromTo(reel, { filter: 'blur(0px)' }, { filter: `blur(${PEAK_BLUR}px)`, duration: 0.55, ease: 'power2.in' }, 0.22)
    .to(reel, { filter: 'blur(0px)', duration: 1.0, ease: 'power2.out' }, 0.22 + SPIN_TIME - 1.0)
    .to(arm, { rotation: 0, duration: 1.2, ease: 'elastic.out(1, 0.35)' }, 0.42);
}

lever.addEventListener('click', pull);
