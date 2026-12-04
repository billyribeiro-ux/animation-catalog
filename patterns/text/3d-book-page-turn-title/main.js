/**
 * Bending 3D page turn. The right-hand page is sliced into vertical strips; every strip is
 * hinged on the spine and rotates -180°, with the free edge leading and the spine lagging,
 * so the paper visibly curls. Each face carries its own slice of the page artwork and a
 * shading overlay keyed to its angle, which is what makes the bend read as light on paper.
 * The chapter title sits underneath and is uncovered as the sheet passes. Click to turn,
 * click again to send it back.
 */

// --- Tunables ---------------------------------------------------------------------------------
const N = 8; // strips in the bending page
const TURN = 2.6; // seconds for one strip to swing the full 180°
const LAG = 0.07; // seconds each strip trails the one nearer the free edge
const CREASE_SHADE = 0.42; // how dark a strip gets as it passes edge-on
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const turner = document.querySelector('[data-turner]');
const sweep = document.querySelector('[data-sweep]');
const book = document.querySelector('[data-book]');

const FRONT = `
  <p class="running">RIVER PAGES · 23</p>
  <div class="inner">
    <p class="prose">The survey shed sat on stilts above the flood line, and inside it the century had accumulated: brass instruments, tea tins, charts rolled tight as sails.</p>
    <p class="prose">She sorted the soundings by lamplight, calling numbers while her father scratched them onto linen, and the river grew a twin on the table between them.</p>
    <p class="prose">On the fourth night the pencil line and the water refused each other. He checked the bearings twice, then a third time, and then he laughed.</p>
  </div>
  <p class="folio right">23</p>`;
const BACK = `
  <div class="verso">
    <div class="bleed"></div>
    <div class="bleed" style="width: 38%"></div>
    <div class="bleed" style="width: 42%"></div>
    <span class="diamond"></span>
    <p class="folio center">24</p>
  </div>`;

const wraps = [];
const shadeF = [];
const shadeB = [];

function build() {
  turner.textContent = '';
  wraps.length = 0;
  shadeF.length = 0;
  shadeB.length = 0;
  for (let i = 0; i < N; i++) {
    const wrap = document.createElement('div');
    wrap.className = 'wrap';
    for (const [cls, content] of [['face front', FRONT], ['face back', BACK]]) {
      const face = document.createElement('div');
      face.className = cls;
      const copy = document.createElement('div');
      copy.className = 'copy';
      copy.innerHTML = content;
      const shade = document.createElement('div');
      shade.className = 'shade';
      face.append(copy, shade);
      wrap.appendChild(face);
      if (cls.includes('front')) shadeF.push(shade);
      else shadeB.push(shade);
    }
    turner.appendChild(wrap);
    wraps.push(wrap);
  }
  layout();
}

function layout() {
  const pageW = turner.clientWidth;
  const sw = pageW / N;
  wraps.forEach((wrap, i) => {
    const faces = wrap.children;
    for (const face of faces) {
      face.style.left = `${i * sw}px`;
      face.style.width = `${sw + 1}px`; // 1px overlap hides the seams between strips
      const copy = face.firstElementChild;
      copy.style.left = `${-i * sw}px`;
      copy.style.width = `${pageW}px`;
    }
  });
}

build();
window.addEventListener('resize', layout);

const timeline = gsap.timeline({ paused: true });
for (let i = 0; i < N; i++) {
  const at = (N - 1 - i) * LAG; // the free edge leads, the spine strip turns last
  timeline.to(wraps[i], { rotationY: -180, duration: TURN, ease: 'power1.inOut' }, at);
  timeline
    .fromTo(shadeF[i], { opacity: 0 }, { opacity: CREASE_SHADE, duration: TURN * 0.42, ease: 'power1.in' }, at)
    .to(shadeF[i], { opacity: 0, duration: TURN * 0.58, ease: 'power1.out' }, at + TURN * 0.42);
  timeline.fromTo(shadeB[i], { opacity: 0.5 }, { opacity: 0.06, duration: TURN * 0.5, ease: 'power1.out' }, at + TURN * 0.5);
}
timeline
  .fromTo(sweep, { autoAlpha: 0 }, { autoAlpha: 0.4, duration: 0.3, ease: 'power1.in' }, TURN * 0.3)
  .to(sweep, { autoAlpha: 0, duration: 0.45, ease: 'power1.out' }, TURN * 0.75);

let open = false;
const toggle = () => {
  open = !open;
  if (open) timeline.play();
  else timeline.reverse();
};
book.addEventListener('click', toggle);
book.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    toggle();
  }
});
