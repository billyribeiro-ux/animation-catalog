/**
 * Edge tab peek. Six photo tabs dock along the right edge showing a 64px sliver each. The
 * pointer's height in the rail resolves the nearest tab and slides its card out; clicking a
 * tab flies its photograph into the hero plate and swaps the caption underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DOCKED = 75.8;    // xPercent of the card parked off-screen at rest (264px card, 64px sliver)
const PEEK_TIME = 0.55; // seconds for a tab to slide out or home
const FLY_TIME = 0.8;   // seconds for the click flight into the hero
// ---------------------------------------------------------------------------------------------

const rail = document.querySelector('.tab-rail');
const tabs = [...document.querySelectorAll('.tab')];
const faces = tabs.map((tab) => tab.querySelector('.tab-face'));
const feature = document.querySelector('.feature');
const plates = [...feature.querySelectorAll('img')];
const kickerEl = document.querySelector('[data-kicker]');
const titleEl = document.querySelector('[data-title]');
const metaEl = document.querySelector('[data-meta]');
const previewEl = document.querySelector('[data-preview]');

let shown = 0;   // which feature img is visible
let active = -1; // which tab is peeking
let flying = false;

gsap.set(faces, { xPercent: DOCKED });
gsap.set(plates[0], { opacity: 1 });

function nearest(clientY) {
  let best = 0;
  let dist = Infinity;
  tabs.forEach((tab, index) => {
    const box = tab.getBoundingClientRect();
    const d = Math.abs(clientY - (box.top + box.height / 2));
    if (d < dist) {
      dist = d;
      best = index;
    }
  });
  return best;
}

function peek(index) {
  if (index === active) return;
  active = index;
  faces.forEach((face, i) => {
    gsap.to(face, { xPercent: i === index ? 0 : DOCKED, duration: PEEK_TIME, ease: 'power3.out', overwrite: true });
  });
  if (index >= 0) {
    const data = tabs[index].dataset;
    previewEl.textContent = `previewing — № ${data.index} · ${data.title}`;
  } else {
    previewEl.textContent = 'hover the rail — a tab slides out';
  }
}

rail.addEventListener('pointerenter', (event) => peek(nearest(event.clientY)));
rail.addEventListener('pointermove', (event) => peek(nearest(event.clientY)));
rail.addEventListener('pointerleave', () => peek(-1));

function swapCaption(data) {
  const tl = gsap.timeline();
  tl.to('.caption', { autoAlpha: 0, yPercent: 10, duration: 0.28, ease: 'power2.in' })
    .add(() => {
      kickerEl.textContent = `№ ${data.index} — permanent hang`;
      titleEl.textContent = data.title;
      metaEl.textContent = data.meta;
    })
    .to('.caption', { autoAlpha: 1, yPercent: 0, duration: 0.55, ease: 'power2.out' });
}

function expand(index) {
  if (flying) return;
  flying = true;
  const tab = tabs[index];
  const data = tab.dataset;
  const from = tab.querySelector('.sliver').getBoundingClientRect();
  const to = feature.getBoundingClientRect();
  const ghost = document.createElement('div');
  ghost.className = 'ghost';
  ghost.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;`;
  ghost.innerHTML = `<img src="${data.src}" alt="" />`;
  document.body.appendChild(ghost);

  const incoming = plates[1 - shown];
  incoming.src = data.src;
  gsap.set(incoming, { opacity: 0 });

  gsap.to(ghost, {
    left: to.left,
    top: to.top,
    width: to.width,
    height: to.height,
    duration: FLY_TIME,
    ease: 'power2.inOut',
    onComplete: () => {
      gsap.to(incoming, {
        opacity: 1,
        duration: 0.35,
        ease: 'power1.out',
        onComplete: () => {
          shown = 1 - shown;
          gsap.set(plates[1 - shown], { opacity: 0 });
        },
      });
      gsap.to(ghost, { opacity: 0, duration: 0.3, onComplete: () => { ghost.remove(); flying = false; } });
    },
  });

  swapCaption(data);
  tabs.forEach((t, i) => t.classList.toggle('is-current', i === index));
  previewEl.textContent = `hung — № ${data.index} · ${data.title}`;
}

tabs.forEach((tab, index) => tab.addEventListener('click', () => expand(index)));
