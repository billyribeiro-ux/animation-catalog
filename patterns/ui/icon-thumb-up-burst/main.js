/**
 * Icon thumb-up burst: clicking the endorsement button triggers a coiled spring pop on the
 * thumbs-up mark while dual expanding shockwaves and radial SVG sparks burst outward and fade.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BURST_COUNT = 16; // radial particles emitted around the button
const BURST_RADIUS = 104; // maximum travel radius in SVG units
const BURST_DURATION = 1.65; // seconds for sparks and rings to expand and settle
const THUMB_POP_SCALE = 1.32; // peak scale of the thumbs-up icon during the spring pop
const RING_SCALE = 2.05; // final multiplier for the outer shockwave ring
const PALETTE = ['#e04f2c', '#f59e0b', '#fb7185', '#0f766e', '#d97706'];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const button = document.querySelector('[data-thumb-btn]');
const thumbIcon = document.querySelector('[data-thumb-icon]');
const burstSvg = document.querySelector('[data-burst]');
const countEl = document.querySelector('[data-count]');
const statusEl = document.querySelector('[data-status]');

const BASE_COUNT = 128;
let liked = false;
let activeTl = null;

function createSvgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

// Build reusable burst primitives: two shockwave rings + radial rays, dots and diamonds.
const outerRing = createSvgEl('circle', {
  cx: 0,
  cy: 0,
  r: 56,
  fill: 'none',
  stroke: '#e04f2c',
  'stroke-width': 3.5,
  opacity: 0,
});
const innerRing = createSvgEl('circle', {
  cx: 0,
  cy: 0,
  r: 52,
  fill: 'rgba(224, 79, 44, 0.14)',
  stroke: '#f59e0b',
  'stroke-width': 2,
  opacity: 0,
});
burstSvg.append(outerRing, innerRing);

const particles = [];
for (let i = 0; i < BURST_COUNT; i++) {
  const angle = (i / BURST_COUNT) * Math.PI * 2 - Math.PI / 2;
  const color = PALETTE[i % PALETTE.length];
  const kind = i % 3;
  const group = createSvgEl('g', { opacity: 0 });

  if (kind === 0) {
    // Tapered ray spark
    group.appendChild(
      createSvgEl('rect', {
        x: -2.2,
        y: -11,
        width: 4.4,
        height: 18,
        rx: 2.2,
        fill: color,
      })
    );
  } else if (kind === 1) {
    // Crisp burst dot
    group.appendChild(createSvgEl('circle', { cx: 0, cy: 0, r: 4.8, fill: color }));
  } else {
    // Diamond fleck
    group.appendChild(
      createSvgEl('polygon', {
        points: '0,-7 5.5,0 0,7 -5.5,0',
        fill: color,
      })
    );
  }

  burstSvg.appendChild(group);
  particles.push({
    el: group,
    angle,
    deg: (angle * 180) / Math.PI + 90,
    startDist: 44 + (i % 2) * 8,
    endDist: BURST_RADIUS * (0.78 + (i % 4) * 0.12),
    kind,
  });
}

function playBurst() {
  if (activeTl) activeTl.kill();
  const tl = gsap.timeline();
  activeTl = tl;

  // 1. Thumb anticipation crouch, launch, wobble and settle
  tl.set(thumbIcon, { scale: 1, rotation: 0, y: 0 })
    .to(thumbIcon, { scale: 0.76, rotation: -18, y: 4, duration: 0.14, ease: 'power2.in' }, 0)
    .to(
      thumbIcon,
      { scale: THUMB_POP_SCALE, rotation: -14, y: -6, duration: 0.32, ease: 'back.out(2.4)' },
      0.14
    )
    .to(
      thumbIcon,
      { scale: 1, rotation: 0, y: 0, duration: 1.05, ease: 'elastic.out(1, 0.42)' },
      0.46
    );

  // Subtle button spring bounce
  tl.fromTo(
    button,
    { scale: 0.94 },
    { scale: 1, duration: 0.9, ease: 'elastic.out(1, 0.48)' },
    0.12
  );

  // 2. Dual shockwave rings expanding smoothly across the capture window
  tl.fromTo(
    outerRing,
    { scale: 0.9, opacity: 0.9, attr: { 'stroke-width': 4.2 }, transformOrigin: '50% 50%' },
    {
      scale: RING_SCALE,
      opacity: 0,
      attr: { 'stroke-width': 0.8 },
      duration: BURST_DURATION * 0.78,
      ease: 'power2.out',
    },
    0.12
  );

  tl.fromTo(
    innerRing,
    { scale: 0.86, opacity: 0.75, transformOrigin: '50% 50%' },
    {
      scale: RING_SCALE * 0.84,
      opacity: 0,
      duration: BURST_DURATION * 0.92,
      ease: 'power3.out',
    },
    0.26
  );

  // 3. Radial particles shoot outward, linger visibly mid-flight, then taper away
  particles.forEach((p, index) => {
    const startX = Math.cos(p.angle) * p.startDist;
    const startY = Math.sin(p.angle) * p.startDist;
    const endX = Math.cos(p.angle) * p.endDist;
    const endY = Math.sin(p.angle) * p.endDist;
    const delay = 0.12 + (index % 4) * 0.045;
    const travel = BURST_DURATION * (0.72 + (index % 3) * 0.1);

    tl.fromTo(
      p.el,
      {
        x: startX,
        y: startY,
        rotation: p.deg,
        scale: 0.25,
        opacity: 0,
        transformOrigin: '50% 50%',
      },
      {
        x: endX,
        y: endY,
        rotation: p.deg + (p.kind === 2 ? 75 : 0),
        scale: p.kind === 0 ? 1.15 : 1.05,
        opacity: 1,
        duration: travel * 0.45,
        ease: 'power3.out',
      },
      delay
    ).to(
      p.el,
      {
        x: endX * 1.16,
        y: endY * 1.16,
        scale: 0.15,
        opacity: 0,
        duration: travel * 0.58,
        ease: 'power2.in',
      },
      delay + travel * 0.42
    );
  });

  // 4. Counter hop and status badge arrival
  tl.fromTo(
    countEl,
    { y: 8, opacity: 0.4, scale: 0.9 },
    { y: 0, opacity: 1, scale: 1, duration: 0.55, ease: 'back.out(2)' },
    0.22
  );
  tl.fromTo(
    statusEl,
    { y: 6, scale: 0.92 },
    { y: 0, scale: 1, duration: 0.6, ease: 'power3.out' },
    0.34
  );
}

function resetState() {
  if (activeTl) activeTl.kill();
  gsap.to(thumbIcon, { scale: 1, rotation: 0, y: 0, duration: 0.35, ease: 'power2.out' });
  gsap.set([outerRing, innerRing, ...particles.map((p) => p.el)], { opacity: 0 });
}

button.addEventListener('click', () => {
  liked = !liked;
  button.classList.toggle('is-liked', liked);
  button.setAttribute('aria-pressed', String(liked));
  statusEl.classList.toggle('is-liked', liked);
  countEl.textContent = String(liked ? BASE_COUNT + 1 : BASE_COUNT);
  statusEl.textContent = liked ? 'Endorsed · Thank you' : 'Click to endorse';

  if (liked) {
    playBurst();
  } else {
    resetState();
  }
});
