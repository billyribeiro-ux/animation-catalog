/**
 * Book cover tilt with a bending spine.
 *
 * The front cover is not one plane but a chain of narrow slats, each nested in the previous
 * one and rotated a little more around the spine, so the board curves like a flexed cover
 * instead of staying flat. The spine itself is a chain of three segments that straighten and
 * curve with the tilt. Cover artwork is painted once to a canvas and sliced across the slats
 * with background-position, so type and image stay continuous over the bend.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COVER_W = 560; // px, must match .scene width
const COVER_H = 760; // px, must match .scene height
const SLATS = 7; // slats in the chained cover
const SLAT_W = COVER_W / SLATS;
const BEND_MAX = 12; // degrees the outer slat bows at full tilt
const SPINE_GIVE = 5; // extra degrees each spine segment can curve
const TILT_YAW = 15; // degrees of whole-book rotateY at full deflection
const TILT_PITCH = 9; // degrees of whole-book rotateX at full deflection
const BASE_YAW = -26; // resting yaw so the page block reads in three-quarters view
const TAU = 0.26; // seconds of follow lag
// ---------------------------------------------------------------------------------------------

const book = document.querySelector('[data-book]');
const cover = document.querySelector('[data-cover]');
const shadow = document.querySelector('[data-shadow]');
const spineSegs = [];

// Paint the cover once, fonts first.
async function paintCover() {
  await Promise.all([
    document.fonts.load('700 62px "Mona Sans Var"'),
    document.fonts.load('400 26px "Lora Var"'),
    document.fonts.load('500 13px "Mona Sans Var"'),
  ]);
  const art = new Image();
  art.src = '/assets/abstract-07.jpg';
  await art.decode();

  const c = document.createElement('canvas');
  c.width = COVER_W;
  c.height = COVER_H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6f0e2';
  ctx.fillRect(0, 0, COVER_W, COVER_H);
  ctx.drawImage(art, 44, 44, COVER_W - 88, 420);
  ctx.fillStyle = 'rgba(164, 80, 30, 0.12)';
  ctx.fillRect(44, 44, COVER_W - 88, 420);

  ctx.fillStyle = '#241d12';
  ctx.font = '700 62px "Mona Sans Var"';
  ctx.fillText('THE GLASS', 44, 548);
  ctx.fillText('MERIDIAN', 44, 618);
  ctx.fillStyle = '#a4501e';
  ctx.fillRect(44, 650, 120, 4);
  ctx.fillStyle = '#5c5240';
  ctx.font = '400 26px "Lora Var"';
  ctx.fillText('Ilse Marchetti', 44, 706);
  ctx.font = '500 13px "Mona Sans Var"';
  ctx.letterSpacing = '6px';
  ctx.fillStyle = '#8a744d';
  ctx.fillText('FIELD EDITIONS', 44, 740);

  const url = c.toDataURL('image/png');
  return url;
}

function buildSlats(url) {
  let parent = cover;
  for (let i = 0; i < SLATS; i++) {
    const slat = document.createElement('div');
    slat.className = 'slat' + (i > 0 ? ' chained' : '');
    slat.style.backgroundImage = `url("${url}")`;
    slat.style.backgroundPositionX = `${-i * SLAT_W}px`;
    parent.appendChild(slat);
    parent = slat;
  }
}

// Spine: chain two more segments beyond the one in the markup, then bend all three.
function buildSpine() {
  let parent = document.querySelector('[data-spine]');
  for (let i = 0; i < 2; i++) {
    const seg = document.createElement('div');
    seg.className = 'spine-seg';
    seg.style.background = 'linear-gradient(to left, #2b1f10, #191106)';
    parent.appendChild(seg);
    parent = seg;
  }
  spineSegs.push(...document.querySelectorAll('.spine-seg'));
}

const target = { x: 0, y: 0 };
const pose = { x: 0, y: 0 };
let last = performance.now();

window.addEventListener('pointermove', (event) => {
  target.x = (event.clientX / window.innerWidth - 0.5) * 2;
  target.y = (event.clientY / window.innerHeight - 0.5) * 2;
});

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const ease = 1 - Math.exp(-dt / TAU);
  pose.x += (target.x - pose.x) * ease;
  pose.y += (target.y - pose.y) * ease;

  const tilt = Math.min(1, Math.hypot(pose.x, pose.y));
  const bend = tilt * BEND_MAX;

  book.style.transform =
    `rotateY(${(BASE_YAW + pose.x * TILT_YAW).toFixed(2)}deg) rotateX(${(-pose.y * TILT_PITCH).toFixed(2)}deg)`;

  // Curvature stacks along the chain: slats near the spine barely move, the outer edge bows.
  const slats = cover.querySelectorAll('.slat');
  slats.forEach((slat, i) => {
    const share = Math.pow(i / (SLATS - 1), 1.5) * BEND_MAX * (0.4 + tilt * 0.6);
    slat.style.transform = `rotateY(${share.toFixed(2)}deg)`;
  });

  spineSegs.forEach((seg, i) => {
    const base = -((90 / spineSegs.length) * (i + 1)) + ((i + 1) / spineSegs.length) * 6;
    const give = pose.x * SPINE_GIVE * ((i + 1) / spineSegs.length);
    // Each segment's rotation is local: parent segments already carry theirs.
    const local = i === 0 ? base + give : -90 / spineSegs.length + give * 0.6;
    seg.style.transform = `rotateY(${local.toFixed(2)}deg)`;
  });
  const pages = document.querySelector('[data-pages]');
  pages.style.transform = `rotateY(${(-78 + bend * 0.35).toFixed(2)}deg)`;

  shadow.style.transform =
    `translate(${(pose.x * 30).toFixed(1)}px, ${(pose.y * 10).toFixed(1)}px) scaleX(${(1 + bend / 40).toFixed(2)})`;
  shadow.style.filter = `blur(${(4 + bend * 0.6).toFixed(1)}px)`;
  shadow.style.opacity = (0.85 - bend / 60).toFixed(2);

  requestAnimationFrame(frame);
}

paintCover().then((url) => {
  buildSlats(url);
  buildSpine();
}).catch(() => {
  // Even if the artwork fails, keep the book working with a painted fallback.
  const c = document.createElement('canvas');
  c.width = COVER_W;
  c.height = COVER_H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6f0e2';
  ctx.fillRect(0, 0, COVER_W, COVER_H);
  ctx.fillStyle = '#a4501e';
  ctx.fillRect(44, 44, COVER_W - 88, 420);
  buildSlats(c.toDataURL('image/png'));
  buildSpine();
});
requestAnimationFrame(frame);
