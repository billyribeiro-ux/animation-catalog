/**
 * Chase lockup page transition. Loose sorts, leading and furniture scatter off the bench
 * into a steel chase, quoins tighten with a ratchet click, and the locked forme lifts out
 * and stamps the incoming view onto the page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FIRST_FLIGHT = 0.4;  // seconds after the click the first piece leaves the bench
const FLIGHT = 0.34;       // seconds for one piece to fly into the chase
const PIECE_STAGGER = 0.03;
const QUOIN_AT = 1.45;     // seconds after the click the quoins tighten
const LIFT_AT = 1.6;       // seconds after the click the locked forme lifts out
const PIECES = 26;         // loose pieces waiting on the bench
// ---------------------------------------------------------------------------------------------

const oldBits = [...document.querySelectorAll('[data-old]')];
const edition = document.querySelector('[data-edition]');
const newBits = [...document.querySelectorAll('[data-new]')];
const chase = document.querySelector('[data-chase]');
const form = document.querySelector('[data-form]');
const slots = [...document.querySelectorAll('.slot')];
const quoins = [...document.querySelectorAll('[data-quoin]')];
const sparks = [...document.querySelectorAll('[data-spark]')];
const ring = document.querySelector('[data-ring]');
const piecesHost = document.querySelector('[data-pieces]');
const trigger = document.querySelector('.chase-trigger');
const back = document.querySelector('.chase-back');

let pass = null;
let pieces = [];

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry(4242);

function benchTop() {
  return window.innerHeight - window.innerHeight * 0.15;
}

function spawnPieces() {
  piecesHost.textContent = '';
  pieces = [];
  for (let i = 0; i < PIECES; i++) {
    const el = document.createElement('i');
    const roll = i % 5;
    el.className = roll <= 1 ? 'pc sort' : roll === 2 ? 'pc lead' : 'pc furn';
    if (roll === 0) el.classList.add('brass');
    piecesHost.appendChild(el);
    const home = {
      x: window.innerWidth * (0.32 + rand() * 0.62),
      y: benchTop() + 12 + rand() * Math.max(30, window.innerHeight * 0.15 - 44),
      r: rand() * 60 - 30,
    };
    pieces.push({ el, home });
    gsap.set(el, { x: home.x, y: home.y, rotation: home.r, autoAlpha: 1 });
  }
}

gsap.set(chase, { xPercent: -50, yPercent: -50 });
spawnPieces();
window.addEventListener('resize', spawnPieces);

function toStart() {
  if (pass) {
    pass.kill();
    pass = null;
  }
  gsap.set(oldBits, { autoAlpha: 1, y: 0 });
  gsap.set(edition, { autoAlpha: 0 });
  gsap.set(newBits, { autoAlpha: 0, y: 18 });
  gsap.set(chase, { autoAlpha: 0, y: 0, scale: 1 });
  gsap.set(slots, { autoAlpha: 0, filter: 'brightness(1)' });
  gsap.set(quoins, { x: 18, rotation: -16 });
  gsap.set(sparks, { autoAlpha: 0, scale: 0.5 });
  gsap.set(ring, { autoAlpha: 0, scale: 0.4 });
  pieces.forEach((p) => gsap.set(p.el, { x: p.home.x, y: p.home.y, rotation: p.home.r, autoAlpha: 1 }));
}

toStart();

function runPass() {
  if (pass) return;
  const formBox = form.getBoundingClientRect();
  pass = gsap.timeline({
    onComplete() {
      pass = null;
    },
  });

  // The workshop copy clears out while the chase rises from below.
  pass
    .to(oldBits, { autoAlpha: 0, y: -16, duration: 0.26, stagger: 0.04, ease: 'power2.in' }, 0)
    .fromTo(chase, { autoAlpha: 0, y: 90 }, { autoAlpha: 1, y: 0, duration: 0.26, ease: 'power2.out' }, 0.15);

  // Pieces fly from the bench into the chase; the forme fills in as they land.
  const targets = slots.map((s) => {
    const b = s.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, slot: s };
  });
  pieces.forEach((p, i) => {
    const t = targets[i % targets.length];
    const jitter =
      i < targets.length
        ? { x: 0, y: 0 }
        : {
            x: (rand() - 0.5) * formBox.width * 0.7,
            y: (rand() - 0.5) * formBox.height * 0.7,
          };
    const at = FIRST_FLIGHT + i * PIECE_STAGGER;
    pass
      .to(p.el, { x: t.x + jitter.x, y: t.y + jitter.y, rotation: 0, duration: FLIGHT, ease: 'power2.inOut' }, at)
      .to(p.el, { autoAlpha: 0, duration: 0.07 }, at + FLIGHT - 0.05);
    if (i < targets.length) {
      pass.fromTo(
        t.slot,
        { autoAlpha: 0, filter: 'brightness(1.8)' },
        { autoAlpha: 1, filter: 'brightness(1)', duration: 0.16, ease: 'power1.out' },
        at + FLIGHT - 0.06
      );
    }
  });

  // Quoins tighten with a ratchet click.
  quoins.forEach((q, i) => {
    const at = QUOIN_AT + i * 0.05;
    pass
      .to(q, { x: 6, duration: 0.06, ease: 'power1.in' }, at)
      .to(q, { x: 0, rotation: 0, duration: 0.1, ease: 'back.out(2)' }, at + 0.06);
    pass.fromTo(
      sparks[i],
      { autoAlpha: 0.95, scale: 0.5 },
      { autoAlpha: 0, scale: 1.4, duration: 0.2, ease: 'power1.out' },
      at + 0.06
    );
  });

  // The locked forme lifts out and stamps the new view onto the page.
  pass
    .to(chase, { scale: 1.5, y: -44, duration: 0.3, ease: 'power2.out' }, LIFT_AT)
    .to(chase, { autoAlpha: 0, duration: 0.3, ease: 'power1.in' }, LIFT_AT)
    .fromTo(ring, { autoAlpha: 0.85, scale: 0.4 }, { autoAlpha: 0, scale: 1.8, duration: 0.3, ease: 'power1.out' }, LIFT_AT + 0.04)
    .to(edition, { autoAlpha: 1, duration: 0.28, ease: 'power1.out' }, LIFT_AT - 0.02)
    .to(newBits, { autoAlpha: 1, y: 0, duration: 0.16, stagger: 0.015, ease: 'power2.out' }, LIFT_AT + 0.12);
}

trigger.addEventListener('click', runPass);
back.addEventListener('click', toStart);
