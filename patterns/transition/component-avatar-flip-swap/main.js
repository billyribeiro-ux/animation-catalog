/**
 * 3D avatar flip swap: a double-sided circular medallion turns 180 degrees around the Y axis
 * while lifting slightly in depth, exposing the incoming user's artwork and monogram on the
 * reverse face as profile details cross-slide into place.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 1.9; // seconds for the full 180-degree coin flip
const LIFT_SCALE = 1.1; // peak scale expansion mid-flip
const PERSPECTIVE = 1100; // px 3D perspective on the avatar stage
// ---------------------------------------------------------------------------------------------

const USERS = [
  {
    initials: 'ML',
    city: 'BERLIN',
    name: 'Maren Lindholm',
    role: 'Principal Motion Architect',
    team: 'Design Systems · Active Reviewer',
    quote: '“Every transition should answer where the element came from and where the reader’s eye should land next.”',
    image: '/assets/abstract-02.jpg',
    accent: '#7dd3fc',
    m1: '42 specs',
    m2: 'Spatial UI',
    m3: 'UTC+1',
  },
  {
    initials: 'KT',
    city: 'TOKYO',
    name: 'Kenji Takahashi',
    role: 'Creative Technologist',
    team: 'Graphics Lab · Active Reviewer',
    quote: '“Physical curves let two states feel like sides of the same object rather than unrelated screens.”',
    image: '/assets/abstract-06.jpg',
    accent: '#f59e0b',
    m1: '68 builds',
    m2: 'Shaders',
    m3: 'UTC+9',
  },
  {
    initials: 'SA',
    city: 'LISBON',
    name: 'Sofia Almeida',
    role: 'Staff Product Designer',
    team: 'Editorial Core · Active Reviewer',
    quote: '“Restraint in typography buys room for tactile micro-transitions that anchor identity.”',
    image: '/assets/abstract-01.jpg',
    accent: '#fb7185',
    m1: '31 launches',
    m2: 'Typography',
    m3: 'UTC+0',
  },
  {
    initials: 'DV',
    city: 'MONTREAL',
    name: 'David Vachon',
    role: 'Interaction Engineer',
    team: 'Core Runtime · Active Reviewer',
    quote: '“A flip works best when it stays interruptible and keeps the visual center of mass steady.”',
    image: '/assets/abstract-04.jpg',
    accent: '#34d399',
    m1: '54 audits',
    m2: 'Physics',
    m3: 'UTC-5',
  },
];

const stage = document.querySelector('[data-stage]');
const card = document.querySelector('[data-card]');
const coin = document.querySelector('[data-coin]');
const halo = document.querySelector('[data-halo]');
const shadow = document.querySelector('[data-shadow]');
const faceFront = document.querySelector('[data-face-front]');
const faceBack = document.querySelector('[data-face-back]');
const rosterHost = document.querySelector('[data-roster]');
const copyWrap = document.querySelector('[data-copy]');
const teamEl = document.querySelector('[data-team]');
const nameEl = document.querySelector('[data-name]');
const roleEl = document.querySelector('[data-role]');
const quoteEl = document.querySelector('[data-quote]');
const m1El = document.querySelector('[data-m1]');
const m2El = document.querySelector('[data-m2]');
const m3El = document.querySelector('[data-m3]');

stage.style.perspective = `${PERSPECTIVE}px`;

let current = 0;
let showingFront = true;
let angle = 0;
let activeTl = null;

function paintFace(faceEl, user) {
  faceEl.querySelector('img').src = user.image;
  faceEl.querySelector('.monogram').textContent = user.initials;
  faceEl.querySelector('.face-tag').textContent = user.city;
  faceEl.style.borderColor = user.accent;
}

function paintDetails(user) {
  card.style.setProperty('--user-accent', user.accent);
  halo.style.borderColor = user.accent;
  teamEl.textContent = user.team;
  nameEl.textContent = user.name;
  roleEl.textContent = user.role;
  quoteEl.textContent = user.quote;
  m1El.textContent = user.m1;
  m2El.textContent = user.m2;
  m3El.textContent = user.m3;
}

const pills = USERS.map((user, idx) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pill';
  button.textContent = user.initials;
  button.setAttribute('aria-current', idx === 0 ? 'true' : 'false');
  button.addEventListener('click', () => flipTo(idx, idx > current ? 1 : -1));
  rosterHost.appendChild(button);
  return button;
});

paintFace(faceFront, USERS[0]);
paintFace(faceBack, USERS[1]);
paintDetails(USERS[0]);
gsap.set(coin, { rotationY: 0, scale: 1 });

function flipTo(nextIndex, direction = 1) {
  const target = (nextIndex + USERS.length) % USERS.length;
  if (target === current) return;

  if (activeTl) activeTl.progress(1).kill();

  const nextUser = USERS[target];
  const hiddenFace = showingFront ? faceBack : faceFront;
  paintFace(hiddenFace, nextUser);

  current = target;
  showingFront = !showingFront;
  angle += 180 * direction;

  pills.forEach((p, idx) => p.setAttribute('aria-current', idx === target ? 'true' : 'false'));

  const tl = gsap.timeline();
  tl.to(coin, { rotationY: angle, duration: FLIP_DURATION, ease: 'power2.inOut' }, 0)
    .to(coin, { scale: LIFT_SCALE, rotationZ: 5 * direction, duration: FLIP_DURATION * 0.45, ease: 'power2.out' }, 0)
    .to(coin, { scale: 1, rotationZ: 0, duration: FLIP_DURATION * 0.55, ease: 'power2.inOut' }, FLIP_DURATION * 0.45)
    .to(halo, { rotation: `+=${90 * direction}`, scale: 1.08, duration: FLIP_DURATION * 0.5, ease: 'power2.out' }, 0)
    .to(halo, { scale: 1, duration: FLIP_DURATION * 0.5, ease: 'power2.inOut' }, FLIP_DURATION * 0.5)
    .to(shadow, { scaleX: 0.55, opacity: 0.35, duration: FLIP_DURATION * 0.5, ease: 'power2.inOut' }, 0)
    .to(shadow, { scaleX: 1, opacity: 1, duration: FLIP_DURATION * 0.5, ease: 'power2.inOut' }, FLIP_DURATION * 0.5)
    .to(copyWrap, { opacity: 0.12, y: -14 * direction, duration: FLIP_DURATION * 0.42, ease: 'power2.in' }, 0)
    .add(() => paintDetails(nextUser), FLIP_DURATION * 0.44)
    .fromTo(
      copyWrap,
      { opacity: 0.12, y: 14 * direction },
      { opacity: 1, y: 0, duration: FLIP_DURATION * 0.54, ease: 'power3.out' },
      FLIP_DURATION * 0.46
    );

  activeTl = tl;
}

document.querySelector('[data-swap]').addEventListener('click', () => flipTo(current + 1, 1));
document.querySelector('[data-prev]').addEventListener('click', () => flipTo(current - 1, -1));
