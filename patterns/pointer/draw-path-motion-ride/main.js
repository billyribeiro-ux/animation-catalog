/**
 * Draw a path, ride it with MotionPath. While the pointer is down the rocket chases the
 * latest point so the flight reads live; on release the drawn polyline is handed to GSAP's
 * MotionPathPlugin and the rocket rides the whole route with eased progress, auto-rotated to
 * the tangent, shuttling back and forth until the next draw.
 */
import gsap from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';

gsap.registerPlugin(MotionPathPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const MIN_DIST = 7; // px between recorded path points
const CHASE = 0.26; // seconds the rocket lags the pointer while drawing
const RIDE_SPEED = 430; // px per second along the finished path
const RIDE_EASE = 'sine.inOut';
const STAR_COUNT = 70;
// ---------------------------------------------------------------------------------------------

const sky = document.querySelector('[data-sky]');
const flight = document.querySelector('.flight polyline');
const rocket = document.querySelector('[data-rocket]');
const inner = rocket.querySelector('[data-inner]');

for (let i = 0; i < STAR_COUNT; i++) {
  const star = document.createElement('i');
  star.className = 'star';
  const size = (1 + Math.random() * 1.8).toFixed(2);
  star.style.cssText =
    `left:${(Math.random() * 100).toFixed(2)}%;` +
    `top:${(Math.random() * 100).toFixed(2)}%;` +
    `width:${size}px;height:${size}px;` +
    `--tw:${(1.6 + Math.random() * 2).toFixed(2)}s;` +
    `--o:${(0.5 + Math.random() * 0.5).toFixed(2)}`;
  sky.appendChild(star);
}

let points = [];
let drawing = false;
let ride = null;

const place = () => gsap.set(rocket, { x: window.innerWidth * 0.5, y: window.innerHeight * 0.6 });
place();
const idle = gsap.to(rocket, { y: '+=12', duration: 1.7, yoyo: true, repeat: -1, ease: 'sine.inOut' });
const qx = gsap.quickTo(rocket, 'x', { duration: CHASE, ease: 'power3.out' });
const qy = gsap.quickTo(rocket, 'y', { duration: CHASE, ease: 'power3.out' });

function pointFromEvent(e) {
  const rect = sky.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function addPoint(p) {
  const prev = points[points.length - 1];
  if (prev && Math.hypot(p.x - prev.x, p.y - prev.y) < MIN_DIST) return;
  points.push(p);
  flight.setAttribute('points', points.map((pt) => `${Math.round(pt.x)},${Math.round(pt.y)}`).join(' '));
  qx(p.x);
  qy(p.y);
  if (prev) {
    const angle = (Math.atan2(p.y - prev.y, p.x - prev.x) * 180) / Math.PI;
    gsap.to(inner, { rotation: angle, duration: 0.22, ease: 'power2.out', overwrite: 'auto' });
  }
}

function pathLength(pts) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return total;
}

function launch() {
  const duration = Math.max(1.4, pathLength(points) / RIDE_SPEED);
  ride = gsap.to(rocket, {
    motionPath: { path: points.slice(), autoRotate: true },
    duration,
    ease: RIDE_EASE,
    repeat: -1,
    yoyo: true,
    repeatDelay: 0.45,
    overwrite: 'auto',
  });
}

sky.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (ride) {
    ride.kill();
    ride = null;
  }
  idle.kill();
  drawing = true;
  points = [];
  flight.setAttribute('points', '');
  sky.setPointerCapture(e.pointerId);
  addPoint(pointFromEvent(e));
});

sky.addEventListener('pointermove', (e) => {
  if (!drawing) return;
  addPoint(pointFromEvent(e));
});

function endDraw() {
  if (!drawing) return;
  drawing = false;
  if (points.length >= 6) launch();
}

sky.addEventListener('pointerup', endDraw);
sky.addEventListener('pointercancel', endDraw);

window.addEventListener('resize', place);
