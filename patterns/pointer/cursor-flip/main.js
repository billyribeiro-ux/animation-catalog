/**
 * Cursor Flip: a 3D-perspective cursor follower coin tracks the pointer with smooth damping and
 * executes a 180-degree Y-axis flip over interactive cards to reveal a contextual SVG action icon,
 * while keeping the native system cursor visible.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_DAMPING = 7.5; // exponential chase speed of the floating cursor badge
const FLIP_DURATION = 1.05; // seconds for the 3D coin flip between front and back faces
const HOVER_SCALE = 1.24; // scale multiplier when flipped over an active card
const TILT_AMOUNT = 14; // degrees of subtle 3D coin shimmer while hovering a card
// ---------------------------------------------------------------------------------------------

const ICONS = {
  arrow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7"/><path d="M8 7h9v9"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`,
};

const cursorWrap = document.querySelector('[data-cursor]');
const coin = document.querySelector('[data-coin]');
const pulse = document.querySelector('[data-pulse]');
const iconSlot = document.querySelector('[data-icon-slot]');
const stateEl = document.querySelector('[data-state]');
const cards = [...document.querySelectorAll('[data-card]')];

iconSlot.innerHTML = ICONS.arrow;

// Start resting visibly in the upper-left margin so the unflipped front face reads clearly before hover
const target = { x: Math.round(window.innerWidth * 0.16), y: Math.round(window.innerHeight * 0.28) };
const current = { x: target.x, y: target.y };
const flipState = { rotY: 0, scale: 1 };
let activeCard = null;
let hoverStart = 0;

gsap.set(cursorWrap, { x: current.x, y: current.y });

function activateCard(card) {
  if (activeCard === card) return;
  if (activeCard) activeCard.classList.remove('is-active');
  activeCard = card;
  hoverStart = performance.now() / 1000;
  card.classList.add('is-active');

  const iconKey = card.dataset.icon || 'arrow';
  iconSlot.innerHTML = ICONS[iconKey] || ICONS.arrow;
  stateEl.textContent = `FLIPPED · ${card.dataset.label || 'ACTION'}`;

  gsap.to(flipState, {
    rotY: 180,
    scale: HOVER_SCALE,
    duration: FLIP_DURATION,
    ease: 'power3.inOut',
    overwrite: 'auto',
  });

  gsap.fromTo(
    pulse,
    { opacity: 0.75, scale: 0.85 },
    { opacity: 0, scale: 1.65, duration: 1.2, ease: 'power2.out', repeat: -1, overwrite: 'auto' }
  );
}

function deactivateCard() {
  if (!activeCard) return;
  activeCard.classList.remove('is-active');
  activeCard = null;
  stateEl.textContent = 'CURSOR · IDLE';

  gsap.to(flipState, {
    rotY: 0,
    scale: 1,
    duration: FLIP_DURATION * 0.85,
    ease: 'power3.inOut',
    overwrite: 'auto',
  });

  gsap.killTweensOf(pulse);
  gsap.to(pulse, { opacity: 0, scale: 0.75, duration: 0.35, overwrite: 'auto' });
}

window.addEventListener('pointermove', (event) => {
  target.x = event.clientX;
  target.y = event.clientY;
});

cards.forEach((card) => {
  card.addEventListener('pointerenter', (event) => {
    target.x = event.clientX;
    target.y = event.clientY;
    activateCard(card);
  });
  card.addEventListener('pointerleave', () => {
    deactivateCard();
  });
});

let lastTime = performance.now() / 1000;

gsap.ticker.add(() => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.08, Math.max(0.001, now - lastTime));
  lastTime = now;

  const alpha = 1 - Math.exp(-FOLLOW_DAMPING * dt);
  current.x += (target.x - current.x) * alpha;
  current.y += (target.y - current.y) * alpha;

  const elapsed = activeCard ? now - hoverStart : 0;
  const driftX = activeCard ? Math.sin(elapsed * 2.1) * 14 : 0;
  const driftY = activeCard ? Math.cos(elapsed * 1.7) * 10 : 0;
  const shimmerY = activeCard ? Math.sin(elapsed * 2.8) * TILT_AMOUNT : 0;
  const shimmerX = activeCard ? Math.cos(elapsed * 2.2) * (TILT_AMOUNT * 0.7) : 0;

  cursorWrap.style.transform = `translate3d(${(current.x + driftX).toFixed(1)}px, ${(current.y + driftY).toFixed(1)}px, 0)`;
  coin.style.transform = `scale(${flipState.scale.toFixed(3)}) rotateY(${(flipState.rotY + shimmerY).toFixed(1)}deg) rotateX(${shimmerX.toFixed(1)}deg)`;
});
