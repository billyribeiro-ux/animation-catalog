/**
 * Petal bloom transition. Giant petals unfold radially from the click point — each starts
 * folded upward at the bud and fans out to its final angle while the whole bloom scales up
 * until it covers the viewport; the old view is swapped underneath and the petals drift
 * open and dissolve to reveal the new page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RINGS = [
  { count: 9, scale: 1.0, wid: 0.46, tones: ['#f2a0bd', '#e87fa2', '#c25a80'] },
  { count: 7, scale: 0.76, wid: 0.52, tones: ['#f7b9cc', '#ef92b3', '#d06b92'] },
  { count: 5, scale: 0.5, wid: 0.62, tones: ['#fbd4df', '#f7aec4', '#e285a6'] },
];
const GROW_TIME = 1.5; // seconds for the bloom to reach full size
const SWAP_AT = 1.3; // when the old view is faded out beneath the bloom
const OPEN_AT = 1.85; // when the petals start drifting open
const OPEN_TIME = 0.85; // seconds for the dissolve
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('.view-a');
const viewB = document.querySelector('.view-b');
const replay = document.querySelector('#replay');

let tl = null;
let bloom = null;

function petalStyle(el, len, wid, tones) {
  el.style.width = `${len}px`;
  el.style.height = `${wid}px`;
  el.style.transformOrigin = '0% 50%';
  el.style.borderRadius = '48% 88% 88% 48% / 55% 95% 95% 55%';
  el.style.background = `radial-gradient(ellipse at 74% 46%, ${tones[0]}, ${tones[1]} 52%, ${tones[2]} 100%)`;
}

function play() {
  reset();
  const box = document.querySelector('#go').getBoundingClientRect();
  const bx = box.left + box.width / 2;
  const by = box.top + box.height / 2;
  const reach = Math.max(
    Math.hypot(bx, by),
    Math.hypot(window.innerWidth - bx, by),
    Math.hypot(bx, window.innerHeight - by),
    Math.hypot(window.innerWidth - bx, window.innerHeight - by)
  );
  const L = reach * 1.14;

  bloom = document.createElement('div');
  bloom.className = 'bloom';
  bloom.style.left = `${bx}px`;
  bloom.style.top = `${by}px`;
  document.body.appendChild(bloom);

  const petals = [];
  RINGS.forEach((ring, ri) => {
    for (let k = 0; k < ring.count; k++) {
      const angle = (k / ring.count) * Math.PI * 2 + ri * 0.38 + (Math.random() - 0.5) * 0.08;
      const len = L * ring.scale;
      const wid = len * ring.wid;
      const el = document.createElement('div');
      el.className = 'petal';
      petalStyle(el, len, wid, ring.tones);
      el.style.zIndex = String(30 - ri * 10);
      bloom.appendChild(el);
      const deg = (angle * 180) / Math.PI;
      gsap.set(el, { rotation: -90, scaleY: 0.1, opacity: 0 });
      petals.push({ el, deg, angle, len, ri, k });
    }
  });

  const disc = document.createElement('div');
  disc.className = 'disc';
  const dr = L * 0.17;
  disc.style.width = disc.style.height = `${dr * 2}px`;
  disc.style.left = `${-dr}px`;
  disc.style.top = `${-dr}px`;
  disc.style.zIndex = '60';
  bloom.appendChild(disc);

  tl = gsap.timeline({ onComplete: finish });
  tl.fromTo(bloom, { scale: 0.22 }, { scale: 1, duration: GROW_TIME, ease: 'power2.inOut' }, 0);
  for (const p of petals) {
    tl.to(
      p.el,
      { rotation: p.deg, scaleY: 1, opacity: 1, duration: 1.05, ease: 'back.out(1.3)' },
      p.ri * 0.14 + p.k * 0.02
    );
  }
  tl.fromTo(disc, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: 'back.out(2)' }, 0.75);
  tl.to(viewA, { autoAlpha: 0, duration: 0.45, ease: 'power1.in' }, SWAP_AT);
  for (const p of petals) {
    tl.to(
      p.el,
      {
        x: Math.cos(p.angle) * L * 0.22,
        y: Math.sin(p.angle) * L * 0.22,
        scaleY: 1.28,
        opacity: 0,
        duration: OPEN_TIME,
        ease: 'power2.in',
      },
      OPEN_AT + p.ri * 0.05
    );
  }
  tl.to(disc, { scale: 1.7, opacity: 0, duration: 0.7, ease: 'power2.in' }, OPEN_AT + 0.05);
  tl.fromTo(
    '.view-b .copy > *',
    { y: 26, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, stagger: 0.08, duration: 0.7, ease: 'power2.out' },
    OPEN_AT + 0.2
  );
  tl.fromTo(replay, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, OPEN_AT + 0.9);
}

function finish() {
  if (bloom) {
    bloom.remove();
    bloom = null;
  }
}

function reset() {
  if (tl) tl.kill();
  finish();
  gsap.set(viewA, { autoAlpha: 1 });
  gsap.set('.view-b .copy > *', { autoAlpha: 1, y: 0 });
  gsap.set(replay, { autoAlpha: 0 });
}

document.querySelector('#go').addEventListener('click', play);
replay.addEventListener('click', reset);
