/**
 * Tumbleweed roll-across. The headline is set in a circle and the whole wheel rolls across
 * the viewport, rotation locked to distance (it never slips), with a bounce that quickens
 * as it gathers way. Individual letters ride just off the rim on a slow sine each, so the
 * ring breathes like loose brushwood while it tumbles. Dust kicks up at the contact point
 * and an odometer reads out the distance travelled.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TEXT = 'TUMBLEWEED PRESS · '; // set around the rim, repeated to fill the circle
const MOVE = 4.6; // seconds to cross the viewport
const REST = 1.6; // seconds offstage before the next crossing
const PX_PER_M = 26; // odometer scale
const LIFT = 5; // px a letter rides off the rim at the top of its sine
const BOB = 16; // px of bounce at full gallop
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const wheel = document.querySelector('[data-wheel]');
const dust = document.querySelector('[data-dust]');
const odo = document.querySelector('[data-odo]');

const letterEls = [];
let radius = 150;
let fontSize = 30;
let restY = 400;
let startX = -300;
let endX = 1500;
let lastMetres = -1;
let lastPuff = 0;

function layout() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  radius = Math.min(170, vh * 0.21);
  fontSize = Math.max(16, radius * 0.19);
  wheel.style.width = `${radius * 2}px`;
  wheel.style.height = `${radius * 2}px`;
  if (letterEls.length === 0) {
    for (const ch of TEXT) {
      const span = document.createElement('span');
      span.textContent = ch === ' ' ? '\u00A0' : ch;
      wheel.appendChild(span);
      letterEls.push(span);
    }
  }
  for (const span of letterEls) span.style.fontSize = `${fontSize}px`;
  restY = vh * 0.78 - radius; // wheel centre when both rims touch the ground line
  startX = -radius + 30; // peeks in from the edge so the roll starts on camera
  endX = vw + radius + 90;
}
layout();
window.addEventListener('resize', layout);

function placeLetters(now) {
  const n = letterEls.length;
  for (let i = 0; i < n; i++) {
    const angle = (i / n) * 360;
    const lift = 3 + Math.sin(now * 0.0026 + i * 1.9) * LIFT;
    const r = radius - fontSize * 0.55 + lift;
    letterEls[i].style.transform = `rotate(${angle}deg) translateY(${-r}px) translate(-50%, -50%)`;
  }
}

function frame(nowMs) {
  const t = (nowMs / 1000) % (MOVE + REST);
  const p = Math.min(1, t / MOVE);
  const eased = p * p * (3 - 2 * p); // gathers way, coasts, runs out of wind
  const dist = eased * (endX - startX);
  const x = startX + dist;
  const rot = (dist / radius) * (180 / Math.PI); // rolling without slipping
  const bob = Math.abs(Math.sin((dist / radius) * 0.4)) * BOB;
  const y = restY - bob;
  wheel.style.transform = `translate3d(${(x - radius).toFixed(1)}px, ${(y - radius).toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
  placeLetters(nowMs);

  const metres = Math.round(dist / PX_PER_M);
  if (metres !== lastMetres) {
    lastMetres = metres;
    odo.textContent = `odometer ${metres.toLocaleString('en-US')} m`;
  }

  if (t < MOVE && nowMs - lastPuff > 110) {
    lastPuff = nowMs;
    const puff = document.createElement('i');
    puff.className = 'puff';
    puff.style.left = `${x + (Math.random() * 44 - 30)}px`;
    puff.style.top = `${restY + radius * 0.92}px`;
    puff.addEventListener('animationend', () => puff.remove());
    dust.appendChild(puff);
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
