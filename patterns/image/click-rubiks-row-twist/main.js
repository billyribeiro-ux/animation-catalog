/**
 * Rubik's row twist.
 *
 * The photograph is cut into horizontal slab rows, each a 3D layer with the current image on
 * its front face and the next image on its bottom face. On click the rows twist 90 degrees one
 * after another around their own horizontal axes, like Rubik's cube layers; the bottom face of
 * each slab lands exactly where the front face was, so the next photograph is showing when the
 * last layer seats. Faces are background slices of the full plate, re-measured on resize.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0); // keep tweens on the wall clock under slow software rendering

// --- Tunables ---------------------------------------------------------------------------------
const PLATES = [
  { src: '/assets/abstract-08.jpg', title: 'Mosaic, quartered' },
  { src: '/assets/abstract-06.jpg', title: 'Glitch bars' },
  { src: '/assets/abstract-02.jpg', title: 'Arc field' },
];
const ROWS = 6; // slab layers
const STAGGER = 0.16; // seconds between row twists
const ROW_TIME = 0.8; // seconds for one row to twist
const TWIST = 90; // degrees each layer turns
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const cube = document.querySelector('.cube');
const layers = document.querySelector('[data-layers]');
const titleEl = document.querySelector('[data-title]');
const counterEl = document.querySelector('[data-counter]');

let cur = 0;
let nxt = 1;
let busy = false;
const twists = [];
const facesA = [];
const facesB = [];

PLATES.forEach((p) => {
  const img = new Image();
  img.src = p.src;
});

function buildRows() {
  layers.innerHTML = '';
  twists.length = 0;
  facesA.length = 0;
  facesB.length = 0;
  for (let i = 0; i < ROWS; i++) {
    const row = document.createElement('div');
    row.className = 'row';
    const twist = document.createElement('div');
    twist.className = 'twist';
    const fa = document.createElement('div');
    fa.className = 'face a';
    const fb = document.createElement('div');
    fb.className = 'face b';
    twist.append(fa, fb);
    row.append(twist);
    layers.append(row);
    twists.push(twist);
    facesA.push(fa);
    facesB.push(fb);
  }
  layout();
}

function setFace(els, src) {
  els.forEach((el) => {
    el.style.backgroundImage = `url("${src}")`;
  });
}

function layout() {
  const fh = Math.max(1, cube.clientHeight);
  twists.forEach((twist, i) => {
    const row = twist.parentElement;
    const top = row.offsetTop;
    const rh = Math.max(1, row.clientHeight);
    twist.style.setProperty('--d', `${rh}px`);
    [facesA[i], facesB[i]].forEach((face) => {
      face.style.backgroundSize = `100% ${fh}px`;
      face.style.backgroundPosition = `0px ${-top}px`;
    });
  });
}

function rollMeta() {
  titleEl.textContent = PLATES[nxt].title;
  counterEl.textContent = `0${nxt + 1}`;
  gsap.fromTo([titleEl, counterEl], { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power2.out', stagger: 0.05 });
}

function advance() {
  if (busy) return;
  busy = true;
  nxt = (cur + 1) % PLATES.length;
  setFace(facesB, PLATES[nxt].src);
  rollMeta();
  const tl = gsap.timeline({
    onComplete() {
      cur = nxt;
      nxt = (cur + 1) % PLATES.length;
      setFace(facesA, PLATES[cur].src);
      gsap.set(twists, { rotationX: 0 });
      setFace(facesB, PLATES[nxt].src);
      busy = false;
    },
  });
  twists.forEach((twist, i) => {
    tl.to(twist, { rotationX: TWIST, duration: ROW_TIME, ease: 'power2.inOut' }, i * STAGGER);
  });
}

buildRows();
setFace(facesA, PLATES[0].src);
setFace(facesB, PLATES[1].src);
stage.addEventListener('click', advance);
window.addEventListener('resize', layout);
