import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.55;
const MAX_PIVOT_DEG = 80;
const PULL_Z_PX = 136;
const PART_PX = 162;

const heroBook = document.getElementById('heroBook');
const heroSlot = document.getElementById('heroSlot');
const alcoveShadow = document.getElementById('alcoveShadow');
const hingeBevel = document.getElementById('hingeBevel');
const coverSheen = document.getElementById('coverSheen');
const coverKicker = document.getElementById('coverKicker');
const coverFooter = document.getElementById('coverFooter');
const angleReadout = document.getElementById('angleReadout');
const stateLabel = document.getElementById('stateLabel');
const trackFill = document.getElementById('trackFill');

const spineLines = Array.from(document.querySelectorAll('.spine-word-line'));
const coverLines = Array.from(document.querySelectorAll('.cover-word-line'));
const neighbors = Array.from(document.querySelectorAll('.spine-book'));

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function render(progress) {
  const p = clamp01(progress);
  const eased = easeInOutCubic(p);

  trackFill.style.transform = `scaleX(${p.toFixed(4)})`;

  // Pivot book from flush spine (0deg) out to near-frontal cover (-82deg)
  const pivotDeg = eased * MAX_PIVOT_DEG;
  const pullZ = easeOutCubic(clamp01(p * 1.1)) * PULL_Z_PX;
  const liftY = -Math.sin(p * Math.PI * 0.65) * 18;
  const leanX = Math.sin(p * Math.PI) * 5.5 + p * 2;
  // Center the wide front cover harmoniously over the shelf as it opens
  const shiftX = -eased * 88;

  heroBook.style.transform =
    `translateX(${shiftX.toFixed(2)}px) translateY(${liftY.toFixed(2)}px) translateZ(${pullZ.toFixed(2)}px) rotateX(${leanX.toFixed(2)}deg) rotateY(${(-pivotDeg).toFixed(2)}deg)`;

  // Neighbor books part smoothly away from the leaning volume and dim slightly
  neighbors.forEach((book) => {
    const side = Number(book.dataset.side);
    const idx = Number(book.dataset.idx);
    const falloff = Math.max(0.55, 1.16 - idx * 0.14);
    const dx = side * eased * PART_PX * falloff;
    const dz = -eased * (32 + idx * 10);
    const tilt = side * eased * (1.2 + (4 - idx) * 0.55);
    const dim = 1 - eased * 0.3;
    book.style.transform = `translateX(${dx.toFixed(1)}px) translateZ(${dz.toFixed(1)}px) rotateZ(${tilt.toFixed(2)}deg)`;
    book.style.opacity = dim.toFixed(3);
  });

  alcoveShadow.style.opacity = (eased * 0.92).toFixed(3);

  // Mid-roll highlight bevel along the hinge edge peaks near p = 0.5
  const midBell = Math.sin(p * Math.PI);
  hingeBevel.style.opacity = (midBell * 0.9).toFixed(3);
  coverSheen.style.opacity = (eased * 0.72).toFixed(3);

  // Each word line visibly rolls off the spine and unrolls onto the front cover
  spineLines.forEach((el, i) => {
    const delay = i * 0.055;
    const local = clamp01((p - delay) / 0.72);
    const rollOut = easeInOutCubic(local);
    // Slides right toward the spine-cover hinge edge and compresses horizontally at the bend
    const tx = rollOut * 88;
    const sx = 1 - rollOut * 0.42;
    const op = 1 - clamp01((local - 0.55) / 0.45);
    el.style.transform = `translateX(${tx.toFixed(1)}px) scaleX(${sx.toFixed(3)})`;
    el.style.opacity = op.toFixed(3);
  });

  coverLines.forEach((el, i) => {
    const delay = i * 0.055;
    const local = clamp01((p - 0.12 - delay) / 0.76);
    const rollIn = easeOutCubic(local);
    // Emerges from the left hinge edge and expands into crisp upright cover type
    const tx = (1 - rollIn) * -175;
    const sx = 0.58 + rollIn * 0.42;
    const op = clamp01(local * 1.45);
    el.style.transform = `translateX(${tx.toFixed(1)}px) scaleX(${sx.toFixed(3)})`;
    el.style.opacity = op.toFixed(3);
  });

  // Cover metadata settles once the board faces forward
  const metaT = easeOutCubic(clamp01((p - 0.58) / 0.36));
  coverKicker.style.opacity = metaT.toFixed(3);
  coverKicker.style.transform = `translateX(${((1 - metaT) * -16).toFixed(1)}px)`;
  coverFooter.style.opacity = metaT.toFixed(3);
  coverFooter.style.transform = `translateY(${((1 - metaT) * 8).toFixed(1)}px)`;

  angleReadout.textContent = `${String(Math.round(pivotDeg)).padStart(2, '0')}°`;

  if (p < 0.1) {
    stateLabel.textContent = 'Flush Shelf';
  } else if (p < 0.84) {
    stateLabel.textContent = 'Rolling Spine → Cover';
  } else {
    stateLabel.textContent = 'Cover Facing';
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let hoverTween = null;

if (reduced) {
  render(1);
} else {
  render(0);
  const proxy = { p: 0 };
  const scrollTween = gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });

  // Bonus interactive hover on the hero volume when at top of page
  heroSlot.addEventListener('mouseenter', () => {
    if (scrollTween.scrollTrigger.progress > 0.12) return;
    if (hoverTween) hoverTween.kill();
    hoverTween = gsap.to(proxy, {
      p: 0.96,
      duration: 0.95,
      ease: 'power3.out',
      onUpdate: () => render(proxy.p),
    });
  });

  heroSlot.addEventListener('mouseleave', () => {
    if (scrollTween.scrollTrigger.progress > 0.12) return;
    if (hoverTween) hoverTween.kill();
    hoverTween = gsap.to(proxy, {
      p: 0,
      duration: 0.7,
      ease: 'power2.inOut',
      onUpdate: () => render(proxy.p),
    });
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
