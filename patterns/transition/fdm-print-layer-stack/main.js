/**
 * FDM print transition. The next page is sliced into horizontal layers; a print head
 * traverses each floor in turn, laying the slice through an animated clip-path while the
 * strip glows hot and shows its infill hatch. Once the top layer lands, the shell cools
 * from the bed up (hot tint and infill fade), the support pins snap away, and the page
 * copy arrives on its scrim. A back button un-prints the page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LAYERS = 12; // horizontal slices the page is printed in
const BUILD_TIME = 1.5; // seconds for the head to lay the whole stack
const T0 = 0.5; // timeline position where the head starts
const SNAP_AT = 2.0; // timeline position where supports snap away
const COPY_AT = 2.0; // timeline position where the printed page's copy arrives
// ---------------------------------------------------------------------------------------------

const build = document.querySelector('[data-build]');
const head = document.querySelector('[data-head]');
const viewB = document.querySelector('[data-view-b]');
const goBtn = document.querySelector('.go-btn');
const backBtn = document.querySelector('.back-btn');
const bCopy = viewB.querySelectorAll('.panel > *');

const strips = [];
const hots = [];
const infills = [];
const pins = [];

for (let i = 0; i < LAYERS; i++) {
  const strip = document.createElement('div');
  strip.className = 'layer';
  strip.style.top = `${(i * 100) / LAYERS}%`;
  strip.style.height = `${100 / LAYERS}%`;
  strip.innerHTML = '<i class="hot"></i><i class="infill"></i>';
  build.insertBefore(strip, head);
  strips.push(strip);
  hots.push(strip.querySelector('.hot'));
  infills.push(strip.querySelector('.infill'));
}
[7, 13, 19, 81, 87, 93].forEach((x) => {
  const pin = document.createElement('i');
  pin.className = 'pin';
  pin.style.left = `${x}vw`;
  pin.style.bottom = '11vh';
  pin.style.height = '36vh';
  build.appendChild(pin);
  pins.push(pin);
});

function layout() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const scale = Math.max(W / 1600, H / 1000);
  const bw = 1600 * scale;
  const bh = 1000 * scale;
  const ox = (W - bw) / 2;
  const oy = (H - bh) / 2;
  const stripH = H / LAYERS;
  strips.forEach((strip, i) => {
    strip.style.backgroundImage = "url('/assets/abstract-07.jpg')";
    strip.style.backgroundSize = `${bw}px ${bh}px`;
    strip.style.backgroundPosition = `${ox}px ${oy - i * stripH}px`;
  });
}
layout();
window.addEventListener('resize', layout);

let tl = null;
let busy = false;

function openPass() {
  if (busy) return;
  busy = true;
  layout();

  const W = window.innerWidth;
  const H = window.innerHeight;
  const stripH = H / LAYERS;
  const per = BUILD_TIME / LAYERS;

  gsap.set(strips, { clipPath: 'inset(0% 100% 0% 0%)' });
  gsap.set(hots, { opacity: 1 });
  gsap.set(infills, { opacity: 0 });
  gsap.set(pins, { opacity: 0, y: 0, rotation: 0 });
  gsap.set(head, { opacity: 0, x: -90 });
  gsap.set(viewB, { autoAlpha: 0 });
  gsap.set(bCopy, { autoAlpha: 0, y: 22 });

  tl = gsap.timeline();
  tl.eventCallback('onReverseComplete', () => {
    busy = false;
    tl = null;
  });
  strips.forEach((strip, i) => {
    const t = T0 + i * per;
    tl.set(head, { y: i * stripH + stripH / 2 - 17, x: -90, opacity: 1 }, t);
    tl.to(head, { x: W + 90, duration: per, ease: 'none' }, t);
    tl.to(strip, { clipPath: 'inset(0% 0% 0% 0%)', duration: per, ease: 'none' }, t);
    tl.set(infills[i], { opacity: 0.55 }, t + per * 0.85);
  });
  tl.to(pins, { opacity: 1, duration: 0.06, stagger: 0.02, ease: 'none' }, T0 + 0.04);
  tl.to(head, { opacity: 0, x: '+=90', duration: 0.12, ease: 'power1.in' }, T0 + BUILD_TIME);
  tl.to(hots, { opacity: 0, duration: 0.18, stagger: 0.012, ease: 'power1.out' }, T0 + BUILD_TIME - 0.06);
  tl.to(infills, { opacity: 0, duration: 0.18, stagger: 0.012, ease: 'power1.out' }, T0 + BUILD_TIME);
  tl.to(pins, { y: 30, rotation: (i) => (i % 2 ? 9 : -9), opacity: 0, duration: 0.14, stagger: 0.025, ease: 'power2.in' }, SNAP_AT);
  tl.set(viewB, { autoAlpha: 1 }, COPY_AT);
  tl.to(bCopy, { autoAlpha: 1, y: 0, duration: 0.22, stagger: 0.035, ease: 'power2.out' }, COPY_AT);
}

goBtn.addEventListener('click', openPass);
backBtn.addEventListener('click', () => {
  if (tl && !tl.isActive()) tl.reverse();
});
