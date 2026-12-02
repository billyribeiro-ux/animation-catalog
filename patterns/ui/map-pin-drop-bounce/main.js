/**
 * Map pin drop bounce: pins fall from above with gravity, land with an elastic bounce and
 * squash-and-stretch impact, expand a ground ripple ring, and reveal their location tags.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP_HEIGHT = 170; // px above anchor where each pin starts its fall
const DROP_DURATION = 1.05; // seconds for the drop and bounce settle
const STAGGER = 0.23; // seconds between successive pins dropping
const RIPPLE_SCALE = 3.8; // final multiplier for the ground impact ring
const RIPPLE_DURATION = 0.95; // seconds for the impact ring to expand and fade
// ---------------------------------------------------------------------------------------------

const SPOTS = [
  { id: 'nord', name: 'Nordic Press', area: 'Indre By', tag: 'PRINT', x: 46, y: 31, featured: true },
  { id: 'kilo', name: 'Kilo Ceramics', area: 'Christianshavn', tag: 'CRAFT', x: 64, y: 54, featured: true },
  { id: 'forma', name: 'Forma Type Foundry', area: 'Nørrebro', tag: 'TYPE', x: 56, y: 24, featured: false },
  { id: 'harbor', name: 'Harbor Glassworks', area: 'Refshaleøen', tag: 'GLASS', x: 82, y: 28, featured: false },
  { id: 'sol', name: 'Sol Architectural', area: 'Vesterbro', tag: 'ARCH', x: 52, y: 74, featured: false },
  { id: 'lumen', name: 'Lumen Acoustics', area: 'Amagerbro', tag: 'AUDIO', x: 78, y: 69, featured: false },
];

const pinsLayer = document.querySelector('[data-pins]');
const directory = document.querySelector('[data-directory]');
const countLabel = document.querySelector('[data-count]');
const buttons = [...document.querySelectorAll('[data-view]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let activeTimeline = null;

function createPinElement(spot) {
  const pin = document.createElement('div');
  pin.className = 'pin';
  pin.style.left = `${spot.x}%`;
  pin.style.top = `${spot.y}%`;
  pin.innerHTML = `
    <div class="pin-ripple"></div>
    <div class="pin-shadow"></div>
    <div class="pin-body">
      <svg viewBox="0 0 44 54" aria-hidden="true">
        <path d="M22 2C11.5 2 3 10.5 3 21c0 13.8 19 31 19 31s19-17.2 19-31C41 10.5 32.5 2 22 2z" fill="#d94a2b" stroke="#ffffff" stroke-width="2.5"/>
        <circle cx="22" cy="20" r="7.5" fill="#ffffff"/>
      </svg>
    </div>
    <div class="pin-label">${spot.name}</div>
  `;
  return pin;
}

function renderDirectory(list) {
  directory.innerHTML = list
    .map(
      (spot) => `
      <div class="spot-card">
        <div>
          <div class="spot-name">${spot.name}</div>
          <div class="spot-meta">${spot.area}</div>
        </div>
        <span class="spot-tag">${spot.tag}</span>
      </div>
    `,
    )
    .join('');
  countLabel.textContent = `${list.length} PINS ACTIVE`;
}

function showView(mode, animate) {
  if (activeTimeline) activeTimeline.kill();

  buttons.forEach((btn) => {
    const isTarget = btn.dataset.view === mode;
    btn.classList.toggle('is-active', isTarget && mode === 'featured');
    btn.classList.toggle('highlight', btn.dataset.view === 'all');
  });

  const list = mode === 'all' ? SPOTS : SPOTS.filter((s) => s.featured);
  renderDirectory(list);
  pinsLayer.innerHTML = '';

  const pinNodes = list.map((spot) => {
    const node = createPinElement(spot);
    pinsLayer.appendChild(node);
    return node;
  });

  if (!animate || reduced) {
    pinNodes.forEach((pin) => {
      gsap.set(pin.querySelector('.pin-body'), { y: 0, opacity: 1, scaleX: 1, scaleY: 1 });
      gsap.set(pin.querySelector('.pin-shadow'), { scale: 1, opacity: 1 });
      gsap.set(pin.querySelector('.pin-label'), { opacity: 1, y: 0 });
    });
    return;
  }

  pinNodes.forEach((pin) => {
    gsap.set(pin.querySelector('.pin-body'), { y: -DROP_HEIGHT, opacity: 0, scaleX: 0.85, scaleY: 1.18 });
    gsap.set(pin.querySelector('.pin-shadow'), { scale: 0.15, opacity: 0 });
    gsap.set(pin.querySelector('.pin-ripple'), { scale: 0.4, opacity: 0 });
    gsap.set(pin.querySelector('.pin-label'), { opacity: 0, y: 10 });
  });

  const tl = gsap.timeline();
  pinNodes.forEach((pin, index) => {
    const at = index * STAGGER;
    const body = pin.querySelector('.pin-body');
    const shadow = pin.querySelector('.pin-shadow');
    const ripple = pin.querySelector('.pin-ripple');
    const label = pin.querySelector('.pin-label');

    // Fall and elastic bounce
    tl.to(body, { opacity: 1, duration: 0.16, ease: 'power1.out' }, at);
    tl.to(body, { y: 0, duration: DROP_DURATION, ease: 'bounce.out' }, at);

    // Squash on first ground impact (~36% through bounce.out) then recover
    const impactAt = at + DROP_DURATION * 0.36;
    tl.to(body, { scaleX: 1.24, scaleY: 0.78, duration: 0.09, ease: 'power2.out' }, impactAt);
    tl.to(body, { scaleX: 1, scaleY: 1, duration: 0.35, ease: 'elastic.out(1, 0.5)' }, impactAt + 0.09);

    // Shadow tightens as pin nears ground
    tl.to(shadow, { scale: 1, opacity: 1, duration: DROP_DURATION * 0.45, ease: 'power2.in' }, at);

    // Ground ripple expands from the impact point
    tl.fromTo(
      ripple,
      { scale: 0.4, opacity: 0.85 },
      { scale: RIPPLE_SCALE, opacity: 0, duration: RIPPLE_DURATION, ease: 'power2.out' },
      impactAt,
    );

    // Location tag pops above pin once it settles
    tl.to(label, { opacity: 1, y: 0, duration: 0.35, ease: 'back.out(1.6)' }, impactAt + 0.18);
  });

  activeTimeline = tl;
}

buttons.forEach((btn) => {
  btn.addEventListener('click', () => {
    showView(btn.dataset.view, true);
  });
});

// Initial view shows two settled pins; clicking "Drop All 6 Pins" triggers the full cascade.
showView('featured', false);
