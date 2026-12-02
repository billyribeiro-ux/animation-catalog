/**
 * Gear loader: a driver gear turns at a constant speed and the gears touching it follow at the
 * ratio that keeps their teeth meshed (ten teeth turn 1.6 times for every turn of sixteen).
 *
 * Each gear is a single even-odd path: the toothed outline, plus a hub and lightening holes cut
 * from it. Outlines are generated, so sizes live in one list and stay in step with each other.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REVOLUTION = 7; // seconds for the driver gear to make one full turn
const TURNS = 5; // driver turns per loop; a whole number lands every gear where it began
const CENTRE = { x: 103, y: 104 }; // driver position in SVG units
const DRIVER = { teeth: 16, pitch: 56, fill: '#1b1f27', hub: 13, holes: 5, holeRadius: 6.5, holeRing: 31 };
// Followers touch the driver in these directions (degrees, clockwise from its right-hand side).
const FOLLOWERS = [
  { teeth: 10, pitch: 35, angle: 35, fill: '#e5581c', hub: 8 },
  { teeth: 8, pitch: 28, angle: -28, fill: '#9aa3b2', hub: 6 },
];
const BASE_CLOCK = 48; // seconds already on the clock when the page opens
// ---------------------------------------------------------------------------------------------

const svg = document.querySelector('[data-gears]');
const NS = 'http://www.w3.org/2000/svg';
const TAU = Math.PI * 2;
const rad = (degrees) => (degrees * Math.PI) / 180;
const deg = (radians) => (radians * 180) / Math.PI;
const at = (cx, cy, radius, angle) => `${(cx + radius * Math.cos(angle)).toFixed(2)} ${(cy + radius * Math.sin(angle)).toFixed(2)}`;
const disc = (cx, cy, radius) => `M${cx + radius} ${cy}a${radius} ${radius} 0 1 0 ${-2 * radius} 0a${radius} ${radius} 0 1 0 ${2 * radius} 0Z`;

// Toothed outline: arcs along the root and tip circles joined by straight flanks. The pitch
// radius sets tooth size, so gears with matching pitch share the same tooth spacing; teeth are
// a little narrower than the gaps so straight flanks can pass each other.
const outline = (cx, cy, teeth, pitch) => {
  const mod = (2 * pitch) / teeth;
  const tip = pitch + mod;
  const root = pitch - 1.25 * mod;
  const step = TAU / teeth;
  const parts = [];
  for (let tooth = 0; tooth < teeth; tooth++) {
    const angle = tooth * step;
    parts.push(`${tooth ? 'L' : 'M'}${at(cx, cy, root, angle + 0.23 * step)}`);
    parts.push(`L${at(cx, cy, tip, angle + 0.36 * step)}`);
    parts.push(`A${tip.toFixed(2)} ${tip.toFixed(2)} 0 0 1 ${at(cx, cy, tip, angle + 0.64 * step)}`);
    parts.push(`L${at(cx, cy, root, angle + 0.77 * step)}`);
    parts.push(`A${root.toFixed(2)} ${root.toFixed(2)} 0 0 1 ${at(cx, cy, root, angle + 1.23 * step)}`);
  }
  return parts.join('') + 'Z';
};

const buildGear = (gear, cx, cy) => {
  const path = document.createElementNS(NS, 'path');
  let d = outline(cx, cy, gear.teeth, gear.pitch) + disc(cx, cy, gear.hub);
  for (let hole = 0; hole < (gear.holes ?? 0); hole++) {
    const angle = (hole * TAU) / gear.holes;
    d += disc(cx + gear.holeRing * Math.cos(angle), cy + gear.holeRing * Math.sin(angle), gear.holeRadius);
  }
  path.setAttribute('d', d);
  path.setAttribute('fill', gear.fill);
  path.setAttribute('fill-rule', 'evenodd');
  svg.appendChild(path);
  return path;
};

// Meshing: at the start the driver's first tooth points at the first follower and a gap of that
// follower points back. Every other follower is phased to the moment the same tooth passed it.
const stepDriver = TAU / DRIVER.teeth;
const phaseOf = (gear, index) =>
  index === 0 ? rad(FOLLOWERS[0].angle) - stepDriver / 2 : rad(gear.angle) + Math.PI + (DRIVER.teeth / gear.teeth) * rad(gear.angle - FOLLOWERS[0].angle);

[DRIVER, ...FOLLOWERS].forEach((gear, index) => {
  const distance = index === 0 ? 0 : DRIVER.pitch + gear.pitch;
  const cx = CENTRE.x + distance * Math.cos(rad(gear.angle ?? 0));
  const cy = CENTRE.y + distance * Math.sin(rad(gear.angle ?? 0));
  const origin = `${cx} ${cy}`;
  const ratio = index === 0 ? 1 : -DRIVER.teeth / gear.teeth; // followers turn the other way
  const element = buildGear(gear, cx, cy);

  gsap.set(element, { rotation: deg(phaseOf(gear, index)), svgOrigin: origin });
  gsap.to(element, {
    rotation: `${ratio > 0 ? '+=' : '-='}${Math.abs(ratio) * TURNS * 360}`,
    svgOrigin: origin,
    duration: REVOLUTION * TURNS,
    ease: 'none',
    repeat: -1,
  });
});

// A clock on the running step and a breathing dot keep the status legible at a glance.
const clock = document.querySelector('[data-clock]');
let elapsed = BASE_CLOCK;
gsap.ticker.add((time, delta) => {
  elapsed += delta / 1000;
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0');
  clock.textContent = `${minutes}:${String(Math.floor(elapsed % 60)).padStart(2, '0')}`;
});
gsap.to('[data-pulse]', { scale: 1.4, opacity: 0.5, duration: 0.7, ease: 'sine.inOut', yoyo: true, repeat: -1 });
