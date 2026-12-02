/**
 * Cursor ticker label: the cursor becomes a pill-shaped "ticket stub" whose inner tape is a
 * continuously scrolling marquee. Hovering a listing rewrites the tape with that show's name and
 * availability; while no listing is hovered a default loop keeps rolling.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.22; // 0..1 lerp factor per 60fps frame for pill position
const TAPE_SPEED = 110; // marquee scroll speed in px per second
const DEFAULT_TEXT = 'HALFMOON — WINTER CALENDAR — '; // idle loop message
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const pill = document.querySelector('[data-pill]');
const tape = document.querySelector('[data-tape]');
const shows = [...document.querySelectorAll('[data-show]')];

let tapeX = 0;
let tapeUnit = 0; // width of one text repetition in px
let lastMs = performance.now();

function buildTape(text) {
  // Enough repetitions to cover twice the widest likely viewport.
  const reps = 8;
  tape.innerHTML = '';
  for (let i = 0; i < reps; i++) {
    const span = document.createElement('span');
    if (i % 2 === 1) {
      const b = document.createElement('b');
      b.textContent = text;
      span.appendChild(b);
    } else {
      span.textContent = text;
    }
    tape.appendChild(span);
  }
  tapeUnit = tape.scrollWidth / reps;
}

buildTape(DEFAULT_TEXT);

const pointer = {
  x: window.innerWidth * 0.24,
  y: window.innerHeight * 0.34,
  cx: window.innerWidth * 0.24,
  cy: window.innerHeight * 0.34,
  active: false,
  hoverTime: 0,
};

stage.addEventListener('pointerenter', (event) => {
  pointer.active = true;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

stage.addEventListener('pointermove', (event) => {
  pointer.active = true;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

shows.forEach((show) => {
  show.addEventListener('pointerenter', () => {
    buildTape(show.getAttribute('data-show').toUpperCase() + ' — ');
  });
  show.addEventListener('pointerleave', () => {
    buildTape(DEFAULT_TEXT);
  });
});

function frame(nowMs) {
  const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  if (pointer.active) pointer.hoverTime += dt;

  tapeX -= TAPE_SPEED * dt;
  if (tapeUnit > 0 && tapeX <= -tapeUnit) tapeX += tapeUnit;
  tape.style.transform = `translate3d(${tapeX.toFixed(1)}px, 0, 0)`;

  const follow = 1 - Math.pow(1 - FOLLOW, dt * 60);
  const driftX = pointer.active ? Math.cos(pointer.hoverTime * 1.9) * 22 : 0;
  const driftY = pointer.active ? Math.sin(pointer.hoverTime * 2.4) * 10 : 0;
  pointer.cx += (pointer.x + driftX - pointer.cx) * follow;
  pointer.cy += (pointer.y + driftY - pointer.cy) * follow;

  const tilt = pointer.active ? Math.sin(pointer.hoverTime * 1.9) * 3.5 : 0;
  const scale = pointer.active ? 1 : 0.65;
  pill.style.transform = `translate3d(${pointer.cx.toFixed(1)}px, ${pointer.cy.toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg) scale(${scale})`;
  pill.style.opacity = pointer.active ? '1' : '0';

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
