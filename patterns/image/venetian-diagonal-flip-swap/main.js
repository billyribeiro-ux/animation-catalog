/**
 * Venetian diagonal flip swap: builds eight angled 3D-flipping slats whose front and back faces
 * each counter-rotate their image slice to keep both contrasting studio plates upright and
 * seamless before and after the staggered 180-degree flip.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_COUNT = 8; // number of diagonal slats spanning the frame
const SLAT_ANGLE_DEG = -22; // diagonal tilt of the louvre slats in degrees
const SCRUB = 0.6; // seconds the slat flip lags behind scroll
const STAGGER_SPAN = 0.56; // fraction of the timeline spread across slat start times
const FRONT_IMG = '/assets/abstract-01.jpg';
const BACK_IMG = '/assets/abstract-04.jpg';
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const rig = document.querySelector('[data-rig]');
const angleEl = document.querySelector('[data-angle]');
const pipsWrap = document.querySelector('[data-pips]');

const cards = [];
const anchors = [];
const imgs = [];
const pips = [];

for (let i = 0; i < SLAT_COUNT; i++) {
  const slot = document.createElement('div');
  slot.className = 'slat-slot';

  const card = document.createElement('div');
  card.className = 'slat-card';

  const front = document.createElement('div');
  front.className = 'slat-face slat-face-front';
  const frontAnchor = document.createElement('div');
  frontAnchor.className = 'photo-anchor';
  const frontImg = document.createElement('img');
  frontImg.src = FRONT_IMG;
  frontImg.alt = '';
  frontAnchor.appendChild(frontImg);
  front.appendChild(frontAnchor);

  const back = document.createElement('div');
  back.className = 'slat-face slat-face-back';
  const backAnchor = document.createElement('div');
  backAnchor.className = 'photo-anchor';
  const backImg = document.createElement('img');
  backImg.src = BACK_IMG;
  backImg.alt = '';
  backAnchor.appendChild(backImg);
  back.appendChild(backAnchor);

  card.appendChild(front);
  card.appendChild(back);
  slot.appendChild(card);
  rig.appendChild(slot);

  cards.push(card);
  anchors.push({ frontAnchor, backAnchor, index: i });
  imgs.push(frontImg, backImg);

  const pip = document.createElement('span');
  pip.className = 'pip';
  pipsWrap.appendChild(pip);
  pips.push(pip);
}

function layout() {
  const w = Math.max(1, frame.clientWidth);
  const h = Math.max(1, frame.clientHeight);
  const rad = Math.abs(SLAT_ANGLE_DEG) * (Math.PI / 180);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Bounding box of the rotated frame so the 8 slats cover every corner with slight bleed.
  const rw = Math.ceil((w * cos + h * sin) * 1.04);
  const rh = Math.ceil((w * sin + h * cos) * 1.04);
  const slatW = rw / SLAT_COUNT;

  rig.style.width = `${rw}px`;
  rig.style.height = `${rh}px`;
  rig.style.transform = `translate(-50%, -50%) rotate(${SLAT_ANGLE_DEG}deg)`;

  for (let i = 0; i < SLAT_COUNT; i++) {
    const slot = rig.children[i];
    slot.style.width = `${slatW}px`;
    const { frontAnchor, backAnchor } = anchors[i];
    const leftOffset = `${-(i * slatW)}px`;
    frontAnchor.style.width = `${rw}px`;
    frontAnchor.style.height = `${rh}px`;
    frontAnchor.style.left = leftOffset;
    backAnchor.style.width = `${rw}px`;
    backAnchor.style.height = `${rh}px`;
    backAnchor.style.left = leftOffset;
  }

  // Counter-rotate each image around the rig center so both plates stand perfectly upright.
  for (let i = 0; i < imgs.length; i++) {
    imgs[i].style.width = `${w + 4}px`;
    imgs[i].style.height = `${h + 4}px`;
    imgs[i].style.transform = `translate(-50%, -50%) rotate(${-SLAT_ANGLE_DEG}deg)`;
  }
}

layout();
new ResizeObserver(layout).observe(frame);

const state = { progress: 0 };

function render() {
  const p = state.progress;
  const slatDur = 1 - STAGGER_SPAN;

  for (let i = 0; i < SLAT_COUNT; i++) {
    const start = SLAT_COUNT > 1 ? (i / (SLAT_COUNT - 1)) * STAGGER_SPAN : 0;
    const local = Math.max(0, Math.min(1, (p - start) / slatDur));
    const eased = local < 0.5 ? 2 * local * local : 1 - ((-2 * local + 2) ** 2) / 2;
    const rotY = eased * 180;
    cards[i].style.transform = `rotateY(${rotY.toFixed(2)}deg)`;
    pips[i].classList.toggle('flipped', eased > 0.5);
  }

  angleEl.textContent = `${String(Math.round(p * 180)).padStart(3, '0')}°`;
}

render();

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: render,
}, 0);
