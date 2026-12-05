/**
 * Clothesline pegs unpin drop. The old page hangs on the yard line as five wooden-pegs
 * prints, swaying in a light breeze. Unpinning snaps each peg open one by one; as a peg
 * opens, its panel swings and drops off the line, uncovering the page behind.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PANELS = [
  { x: 4, w: 16.5, word: 'AIR', asset: '/assets/abstract-03.jpg', rot: -1.6 },
  { x: 23, w: 16.5, word: 'SALT', asset: '/assets/abstract-01.jpg', rot: 1.1 },
  { x: 42, w: 16.5, word: 'SUN', asset: '/assets/abstract-06.jpg', rot: -0.8 },
  { x: 61, w: 16.5, word: 'DRY', asset: '/assets/abstract-04.jpg', rot: 1.7 },
  { x: 80, w: 16.5, word: 'FOLD', asset: '/assets/abstract-07.jpg', rot: -1.2 },
];
const STAGGER = 0.26; // seconds between successive pegs snapping open
const PEG_TIME = 0.16; // seconds a peg takes to spring open
const DROP_TIME = 1.2; // seconds a panel takes to fall off screen
const SCENERY_FADE_AT = 1.15; // timeline second the yard scenery starts dissolving
// ---------------------------------------------------------------------------------------------

const yard = document.querySelector('.yard');
const ropeSvg = document.querySelector('.rope');
const unpin = document.querySelector('.unpin-btn');
const rehang = document.querySelector('.rehang');

// The rope is the quadratic bezier M0,150 Q500,236 1000,142 in a 1000x340 box scaled to
// 34vh, so panels and pegs can be pinned to it exactly.
const ROPE_VH = 34;
const ropeY = (t) => {
  const y = (1 - t) * (1 - t) * 150 + 2 * (1 - t) * t * 236 + t * t * 142;
  return (y / 340) * ROPE_VH;
};

const panels = [];
const pegs = [];

PANELS.forEach((cfg, index) => {
  const centerVw = cfg.x + cfg.w / 2;
  const t = centerVw / 100;
  const yVh = ropeY(t);

  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.style.left = cfg.x + 'vw';
  panel.style.top = yVh + 1.6 + 'vh';
  panel.style.width = cfg.w + 'vw';
  panel.innerHTML =
    '<div class="art" style="background-image:url(' + cfg.asset + ')"></div>' +
    '<span class="tag">no.0' + (index + 1) + '</span>' +
    '<span class="word">' + cfg.word + '</span>';
  yard.appendChild(panel);

  const peg = document.createElement('div');
  peg.className = 'peg';
  peg.style.left = 'calc(' + centerVw + 'vw - 0.5vw)';
  peg.style.top = yVh - 1.2 + 'vh';
  yard.appendChild(peg);

  gsap.set(panel, { rotation: cfg.rot });
  gsap.set(peg, { rotation: 0, xPercent: 0 });
  panels.push({ el: panel, peg, rot: cfg.rot });
});

// Breeze: each print sways gently on its peg until the line is unpinned.
let sway = [];
function startSway() {
  sway.forEach((t) => t.kill());
  sway = panels.map((p, i) =>
    gsap.to(p.el, {
      rotation: p.rot + (i % 2 ? 1.3 : -1.1),
      duration: 2.6 + i * 0.14,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    })
  );
}
startSway();

const scenery = ['.sun', '.cloud', '.yard-brand', '.rope'].map((sel) => yard.querySelector(sel));

let tl = null;
function unpinLine() {
  if (tl) tl.kill();
  sway.forEach((t) => t.kill());
  tl = gsap.timeline();
  tl.set(rehang, { autoAlpha: 0 }, 0);
  tl.to(unpin, { autoAlpha: 0, duration: 0.25, ease: 'power1.out' }, 0);

  panels.forEach((p, i) => {
    const at = 0.12 + i * STAGGER;
    tl.to(p.peg, { rotation: 46, xPercent: -30, duration: PEG_TIME, ease: 'back.out(2.4)' }, at);
    tl.to(
      p.el,
      {
        y: window.innerHeight * 1.2,
        rotation: p.rot + (i % 2 ? 11 : -9),
        duration: DROP_TIME,
        ease: 'power2.in',
      },
      at + 0.1
    );
  });

  tl.to(scenery, { opacity: 0, duration: 0.9, ease: 'power1.inOut', stagger: 0.05 }, SCENERY_FADE_AT);
  tl.set(yard, { visibility: 'hidden' }, SCENERY_FADE_AT + 1.4);
  tl.to(rehang, { autoAlpha: 1, duration: 0.35, ease: 'power1.out' }, SCENERY_FADE_AT + 1.5);
}

function rehangLine() {
  if (tl) tl.kill();
  gsap.set(yard, { visibility: 'visible' });
  gsap.set(scenery, { opacity: 1 });
  panels.forEach((p) => {
    gsap.set(p.el, { y: 0, rotation: p.rot });
    gsap.set(p.peg, { rotation: 0, xPercent: 0 });
  });
  gsap.set(unpin, { autoAlpha: 1 });
  gsap.set(rehang, { autoAlpha: 0 });
  startSway();
}

unpin.addEventListener('click', unpinLine);
rehang.addEventListener('click', rehangLine);
