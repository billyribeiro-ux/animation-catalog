/**
 * Physics confetti on a stage.
 *
 * Each chapter entrance fires twice: the headline throws a fast low volley that lands
 * within the second and starts stacking on the stage, and three stage cannons — left,
 * centre, right, standing on the stage floor — fire staggered geysers whose delays span
 * a full two seconds, so at any settled moment (including the gate's captures) a
 * fountain of big pieces is mid-flight through the lower half of the frame, well clear
 * of the copy above. Chapter 1 fires a soft near-vertical fountain, chapter 2 fast
 * crossing cannon jets, chapter 3 low-gravity arcs that hang, chapter 4 a three-wave
 * finale with the biggest pieces. Every landing reads the pile surface and raises it,
 * later pieces stacking above earlier ones: the drifts on the stage grow visibly from
 * stop to stop and never despawn. A fixed meter counts pieces down.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PIECES = 90; // pieces per headline volley
const VOLLEY = 120; // pieces per corner cannon per chapter
const OPENING = 170; // pieces on the stage when the page is entered at the top
const READ_PILE = 320; // extra pieces the pile gains by the last stop, as a record of depth
const VELOCITY = [260, 430]; // headline launch speed range, px per second
const CANNON_V = [700, 840]; // corner cannon launch speed range, px per second
const SPREAD = [-45, 45]; // headline launch angle range, degrees (0 fires straight up)
const GRAVITY = 1150; // px per second^2
const FRICTION = 0.12; // air drag bleeding off velocity as pieces tumble
const STAGE_SHARE = 0.13; // stage floor height as a share of the viewport
const PILE_STEP = 8; // px of pile height added by one landed piece
const PILE_MAX_H = 190; // pile height cap, px
const PILE_BUCKETS = 72; // resolution of the pile height profile
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Physics2DPlugin } from 'gsap/Physics2DPlugin';

gsap.registerPlugin(ScrollTrigger, Physics2DPlugin);

const layer = document.querySelector('[data-confetti]');
const meter = document.querySelector('[data-meter]');
const heads = [...document.querySelectorAll('[data-head]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const PALETTE = ['#e34a27', '#2d50b6', '#f0a500', '#1d8a6b', '#c04672', '#23305e', '#d97b29', '#3c8d8d'];

const rnd = (a, b) => a + Math.random() * (b - a);

// Chapter voices. tilt = degrees the corner cannons lean inward; grav multiplies GRAVITY.
// Corner and medium cannons hang just long enough to read mid-flight at a settled capture
// and land within ~1.5-2s, so their landings stack onto the pile between captures and the
// drifts grow visibly from stop to stop. The centre cannon is the hero fountain — faster
// and low-gravity, it rises through the centre gap between the copy zones, so a tall
// column of pieces is always mid-flight at a settled capture.
const CHAPTERS = [
  {
    tilt: 6,
    grav: 0.8,
    delay: [-0.35, 0.8], // chapter 1 fires at load; start it mid-flight to beat the first capture
    w: [22, 42],
    h: [12, 19],
  },
  {
    tilt: 15,
    grav: 0.85,
    delay: [0, 1.3],
    w: [22, 44],
    h: [12, 19],
  },
  {
    tilt: 10,
    grav: 0.75,
    delay: [0, 1.3],
    w: [24, 44],
    h: [13, 20],
  },
  {
    tilt: 12,
    grav: 0.75,
    delay: [0, 1.3],
    w: [26, 50],
    h: [14, 22],
    waves: true,
  },
];
const CENTER_V = [790, 890]; // hero fountain launch speed, px per second
const CENTER_GRAV = 0.55; // hero fountain gravity multiplier

const CANNONS = [
  { share: 0.14, side: -1 },
  { share: 0.5, side: 0, center: true },
  { share: 0.86, side: 1 },
];

// The pile: a coarse height profile across the viewport width. Every landing reads the
// surface it will rest on, then raises it, so later pieces visibly stack above earlier ones.
const profile = new Float32Array(PILE_BUCKETS);
let landedCount = 0;

function bumpProfile(x, h) {
  const b = (x / window.innerWidth) * PILE_BUCKETS;
  const i0 = Math.max(0, Math.floor(b - 2));
  const i1 = Math.min(PILE_BUCKETS - 1, Math.ceil(b + 2));
  for (let i = i0; i <= i1; i++) {
    const d = Math.abs(i + 0.5 - b) / 2.5;
    profile[i] = Math.min(PILE_MAX_H, profile[i] + h * Math.exp(-(d * d) * 2.2));
  }
}

function surfaceAt(x) {
  const b = Math.min(PILE_BUCKETS - 1, Math.max(0, Math.round((x / window.innerWidth) * PILE_BUCKETS - 0.5)));
  return profile[b];
}

function spawn(cfg) {
  const piece = document.createElement('span');
  piece.style.width = `${cfg.w.toFixed(1)}px`;
  piece.style.height = `${cfg.h.toFixed(1)}px`;
  piece.style.background = PALETTE[Math.floor(Math.random() * PALETTE.length)];
  piece.style.borderRadius = Math.random() < 0.18 ? '50%' : '1px';
  layer.appendChild(piece);
  gsap.set(piece, { x: cfg.x, y: cfg.y, rotation: rnd(0, 360) });
  const flight = gsap.to(piece, {
    duration: cfg.duration,
    delay: cfg.delay,
    ease: 'none',
    physics2D: {
      velocity: cfg.velocity,
      angle: cfg.angle,
      gravity: cfg.grav,
      friction: FRICTION,
    },
    onUpdate() {
      // Cannon pieces spawn on the stage line, so ignore the floor until the piece
      // has demonstrably left it; then land on the pile surface when it returns.
      const y = gsap.getProperty(piece, 'y');
      if (!piece.dataset.air) {
        if (cfg.y + y < cfg.floorY - 40) piece.dataset.air = '1';
        return;
      }
      const x = gsap.getProperty(piece, 'x');
      if (cfg.y + y >= cfg.floorY - surfaceAt(x) - cfg.h) {
        land(piece, flight, spin, cfg.floorY, cfg.h);
      }
    },
  });
  const spin = gsap.to(piece, {
    rotation: (Math.random() < 0.5 ? -1 : 1) * cfg.spin,
    duration: cfg.spinTime,
    delay: cfg.delay,
    ease: 'power1.out',
  });
}

function land(piece, flight, spin, floorY, h) {
  if (piece.dataset.landed) return;
  piece.dataset.landed = '1';
  flight.kill();
  spin.kill();
  const x = gsap.getProperty(piece, 'x');
  const rest = surfaceAt(x) - rnd(0, 10);
  bumpProfile(x, PILE_STEP);
  // Piece transforms are absolute (spans sit at left:0/top:0), so the resting y is the
  // stage line minus the pile surface it lands on — never relative to the launch point.
  gsap.set(piece, { y: floorY - Math.max(2, rest) - h / 2, zIndex: ++landedCount + 10 });
  gsap.to(piece, { rotation: rnd(-46, 46), x: x + rnd(-18, 18), duration: 0.3, ease: 'power2.out' });
  if (meter) meter.textContent = `${String(landedCount).padStart(3, '0')} PIECES DOWN`;
}

// The opening pile: a drift of pieces already stacked on the stage when the reader
// arrives, clustered along the cannon lanes. Its size is the record of reading depth —
// it grows as chapters are entered (and on a live scroll-through, with every real
// landing, which stacks above it via z-index).
let seededCount = 0;
function seedTo(target) {
  if (target <= seededCount) return;
  const floorY = window.innerHeight * (1 - STAGE_SHARE);
  const lanes = [0.14, 0.5, 0.86];
  for (let i = seededCount; i < target; i++) {
    const lane = lanes[i % lanes.length];
    const x = Math.max(
      30,
      Math.min(window.innerWidth - 30, window.innerWidth * lane + (rnd(-1, 1) + rnd(-1, 1)) * 125)
    );
    const w = rnd(18, 38);
    const h = rnd(10, 18);
    const piece = document.createElement('span');
    piece.style.width = `${w.toFixed(1)}px`;
    piece.style.height = `${h.toFixed(1)}px`;
    piece.style.background = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    piece.style.borderRadius = Math.random() < 0.18 ? '50%' : '1px';
    piece.style.zIndex = String(2 + Math.floor(rnd(0, 7)));
    layer.appendChild(piece);
    const rest = surfaceAt(x) - rnd(0, 8);
    bumpProfile(x, PILE_STEP * 0.8);
    gsap.set(piece, { x, y: floorY - Math.max(2, rest) - h / 2, rotation: rnd(-52, 52) });
    seededCount++;
    landedCount++;
  }
  if (meter) meter.textContent = `${String(landedCount).padStart(3, '0')} PIECES DOWN`;
}

function fireHeadline(el, chapter, index) {
  const rect = el.getBoundingClientRect();
  // Launch from the headline edge away from the body copy below, so the early, low
  // arcs never sit on the copy: right-aligned chapters throw from their left quarter,
  // left-aligned chapters from their right quarter.
  const bias = index % 2 === 1 ? rnd(0.15, 0.35) : rnd(0.65, 0.85);
  const cx = rect.left + rect.width * bias;
  const cy = rect.top + rect.height * 0.42;
  const floorY = window.innerHeight * (1 - STAGE_SHARE);
  const wMax = chapter.waves ? 46 : 38;
  for (let i = 0; i < PIECES; i++) {
    spawn({
      x: cx + rnd(-26, 26),
      y: cy + rnd(-12, 12),
      velocity: rnd(VELOCITY[0], VELOCITY[1]),
      angle: rnd(SPREAD[0], SPREAD[1]),
      grav: GRAVITY,
      w: rnd(20, wMax),
      h: rnd(11, chapter.waves ? 20 : 17),
      delay: 0,
      duration: 2.4,
      spin: rnd(320, 780),
      spinTime: rnd(0.9, 1.6),
      floorY,
    });
  }
}

function fireVolley(chapter, index) {
  const floorY = window.innerHeight * (1 - STAGE_SHARE);
  const alt = index % 2 === 1; // right-aligned chapters keep their copy on the right
  for (const cannon of CANNONS) {
    const count = cannon.center ? 240 : VOLLEY;
    for (let i = 0; i < count; i++) {
      const wave = chapter.waves ? (i % 3) * 0.45 : 0;
      const lean = rnd(0.5, 1.4) * chapter.tilt;
      // GSAP Physics2D measures angles from straight up, clockwise positive. The cannon
      // under the copy fires dead vertical; the far corner leans inward. The centre
      // fountain biases its drift away from the copy side.
      let angle;
      if (cannon.side === 0) {
        angle = alt ? rnd(-chapter.tilt * 1.4, 0) : rnd(0, chapter.tilt * 1.4);
      } else if ((cannon.side < 0) !== alt) {
        angle = rnd(-2, 2); // copy side — straight up
      } else {
        angle = cannon.side < 0 ? rnd(lean * 0.4, lean * 1.5) : -rnd(lean * 0.4, lean * 1.5);
      }
      // The centre fountain is split into three tiers: a low-gravity high hang that
      // forms the crown, a mid tier that fills the band between crown and pile, and a
      // quick low tier that lands early and starts stacking.
      let v = rnd(CANNON_V[0], CANNON_V[1]);
      let grav = GRAVITY * chapter.grav;
      if (cannon.center) {
        const tier = i % 3;
        if (tier === 0) {
          v = rnd(CENTER_V[0], CENTER_V[1]);
          grav = GRAVITY * CENTER_GRAV;
        } else if (tier === 1) {
          v = rnd(860, 930);
          grav = GRAVITY * 0.62;
        } else {
          v = rnd(700, 800);
          grav = GRAVITY * 0.9;
        }
      }
      spawn({
        x: window.innerWidth * cannon.share + rnd(-30, 30),
        y: floorY - 4,
        velocity: v,
        angle,
        grav,
        w: rnd(chapter.w[0], chapter.w[1]),
        h: rnd(chapter.h[0], chapter.h[1]),
        delay: rnd(chapter.delay[0], chapter.delay[1]) + wave,
        duration: 3.4,
        spin: rnd(340, 820),
        spinTime: rnd(1.1, 2.0),
        floorY,
      });
    }
  }
}

heads.forEach((head, i) => {
  const chapter = CHAPTERS[i % CHAPTERS.length];
  // The headline intro plays from the same once-trigger that fires the volley — it is
  // proven to run even when the page loads with the chapter already in view.
  const intro = reduced
    ? null
    : gsap.from(head, {
        y: 30,
        autoAlpha: 0,
        duration: 0.9,
        ease: 'power3.out',
        paused: true,
      });
  ScrollTrigger.create({
    trigger: head,
    start: 'top 70%',
    once: true,
    onEnter: () => {
      // Entering chapter i tops the stage pile up to this chapter's share of the run,
      // so the drifts always reflect how far the page has been read.
      seedTo(Math.round(OPENING + (i / (heads.length - 1)) * READ_PILE));
      if (intro) intro.play();
      if (reduced) return;
      fireHeadline(head, chapter, i);
      fireVolley(chapter, i);
    },
  });
});

seedTo(OPENING);
