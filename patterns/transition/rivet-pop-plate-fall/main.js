/**
 * Riveted steel plate transition. The plate slams over the old page, rivets ping off in a
 * stuttering burst with physics-driven sparks while the sheet flexes under the stress, then
 * the plate tears free and crashes down past the camera, revealing the new page underneath.
 */
import gsap from 'gsap';
import { Physics2DPlugin } from 'gsap/Physics2DPlugin';

gsap.registerPlugin(Physics2DPlugin);
// On a loaded gate, rAF gaps must not freeze the pass mid-cover: run on the wall clock.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const COVER_TIME = 0.32; // seconds for the plate to slam over the page
const POP_START = 0.32; // seconds in, when the first rivet lets go
const POP_SPAN = 0.34; // window across which the rivets pop
const TEAR_AT = 0.7; // seconds in, when the sheet tears free
const FALL_TIME = 0.4; // seconds to fall past the camera
const SPARK_BURSTS = 3; // spark bursts during the pop sequence
const SPARKS_PER_BURST = 14;
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const sparkBox = document.querySelector('[data-sparks]');
const views = {
  a: document.querySelector('[data-view="a"]'),
  b: document.querySelector('[data-view="b"]'),
};

gsap.set(views.a, { zIndex: 3 });
gsap.set(views.b, { zIndex: 1 });

// Rivet grid: two rows along the top and bottom edges, columns on the sides.
const rivets = [];
const spots = [];
for (let i = 0; i < 8; i++) {
  spots.push([8 + i * 12.3, 3.6], [8 + i * 12.3, 96.4]);
}
for (let i = 0; i < 5; i++) {
  spots.push([3.4, 22 + i * 14], [96.6, 22 + i * 14]);
}
for (const [x, y] of spots) {
  const rivet = document.createElement('i');
  rivet.className = 'rivet';
  rivet.style.left = x + '%';
  rivet.style.top = y + '%';
  plate.appendChild(rivet);
  rivets.push(rivet);
}

function spawnSparks(count) {
  for (let i = 0; i < count; i++) {
    const spark = document.createElement('i');
    spark.className = 'spark';
    spark.style.left = gsap.utils.random(4, 96) + '%';
    spark.style.top = gsap.utils.random(8, 92) + '%';
    sparkBox.appendChild(spark);
    gsap.to(spark, {
      physics2D: {
        velocityX: gsap.utils.random(-640, 640),
        velocityY: gsap.utils.random(-820, -140),
        gravity: 2400,
      },
      rotation: gsap.utils.random(-200, 200),
      scale: gsap.utils.random(0.4, 1.3),
      opacity: 0,
      duration: gsap.utils.random(0.35, 0.6),
      ease: 'none',
      onComplete: () => spark.remove(),
    });
  }
}

let running = false;
let showingB = false;

function run() {
  if (running) return;
  running = true;
  const from = showingB ? views.b : views.a;
  const to = showingB ? views.a : views.b;
  showingB = !showingB;

  gsap.set(plate, { y: 0, yPercent: -108, xPercent: 0, rotation: -2, skewX: 0, scale: 1 });
  gsap.set(rivets, { clearProps: 'transform,opacity' });

  const tl = gsap.timeline({ onComplete: () => (running = false) });

  // The plate slams down over the page and lands with a thud.
  tl.to(plate, { yPercent: 0, rotation: 0, duration: COVER_TIME, ease: 'power3.in' }, 0);
  tl.fromTo(plate, { scale: 1.02 }, { scale: 1, duration: 0.22, ease: 'power2.out' }, COVER_TIME - 0.02);

  // Rivets ping off in a stuttering sequence; the plate flexes under each burst.
  gsap.utils.shuffle([...rivets]).forEach((rivet, i) => {
    tl.to(
      rivet,
      {
        physics2D: {
          velocityX: gsap.utils.random(-480, 480),
          velocityY: gsap.utils.random(-740, -180),
          gravity: 1900,
        },
        rotation: gsap.utils.random(-160, 160),
        scale: 1.7,
        opacity: 0,
        duration: 0.6,
        ease: 'none',
      },
      POP_START + Math.random() * POP_SPAN
    );
  });
  tl.to(plate, { keyframes: { skewX: [1.1, -0.8, 0.4, 0] }, duration: 0.34, ease: 'none' }, POP_START + 0.05);
  tl.fromTo(plate, { filter: 'brightness(1.5)' }, { filter: 'brightness(1)', duration: 0.3, ease: 'power2.out' }, POP_START);
  for (let burst = 0; burst < SPARK_BURSTS; burst++) {
    tl.add(() => spawnSparks(SPARKS_PER_BURST), POP_START + 0.05 + burst * 0.11);
  }

  // Swap the pages underneath while the plate still covers everything.
  tl.add(() => {
    gsap.set(to, { zIndex: 3 });
    gsap.set(from, { zIndex: 1 });
  }, 0.52);

  // The sheet tears free, tips, and crashes down past the camera.
  tl.to(plate, { rotation: -7, xPercent: 2, duration: 0.09, ease: 'power1.in' }, TEAR_AT);
  // 180% so even the scaled, rotated corner clears the bottom edge.
  tl.to(plate, { yPercent: 180, rotation: -26, scale: 1.3, duration: FALL_TIME, ease: 'power2.in' }, TEAR_AT + 0.09);

  // The new page settles in while the plate is still falling.
  tl.fromTo(
    to.querySelectorAll('.rise'),
    { y: 36, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: 0.36, ease: 'power2.out', stagger: 0.04, immediateRender: false },
    TEAR_AT - 0.02
  );
}

document.querySelectorAll('.cta').forEach((button) => button.addEventListener('click', run));
