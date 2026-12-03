/**
 * Spotlight radial type wall: a full-viewport tapestry of repeated muted words is paired with an
 * identical luminous layer clipped by a circular radial mask that orbits smoothly across the
 * canvas and responds smoothly to pointer movement when hovered.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['CLARITY', 'RADIANCE', 'FOCUS', 'SIGNAL', 'DEPTH', 'FORM'];
const ROW_COUNT = 9; // rows filling the viewport edge to edge
const SPOT_RADIUS = 205; // circular spotlight radius in pixels
const ORBIT_RX = 0.32; // horizontal orbit amplitude as a fraction of viewport width
const ORBIT_RY = 0.26; // vertical orbit amplitude as a fraction of viewport height
const ORBIT_SPEED = 1.65; // angular velocity of the orbiting spotlight in rad/s
const POINTER_IDLE_MS = 2400; // milliseconds without pointer movement before resuming orbit
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const wallMuted = document.querySelector('[data-wall-muted]');
const wallLit = document.querySelector('[data-wall-lit]');
const ringEl = document.querySelector('[data-ring]');
const coordsEl = document.querySelector('[data-coords]');

const buildWallMarkup = () => {
  const frag = document.createDocumentFragment();
  for (let row = 0; row < ROW_COUNT; row++) {
    const div = document.createElement('div');
    div.className = 'wall-row';
    div.style.transform = `translateX(${-((row * 137) % 340)}px)`;
    for (let rep = 0; rep < 4; rep++) {
      for (let i = 0; i < WORDS.length; i++) {
        const word = WORDS[(i + row) % WORDS.length];
        const span = document.createElement('span');
        if ((i + row) % 3 === 0) span.className = 'accent-word';
        span.textContent = `${word} · `;
        div.appendChild(span);
      }
    }
    frag.appendChild(div);
  }
  return frag;
};

wallMuted.appendChild(buildWallMarkup());
wallLit.appendChild(buildWallMarkup());

stage.style.setProperty('--spot-r', `${SPOT_RADIUS}px`);
ringEl.style.width = `${SPOT_RADIUS * 2}px`;
ringEl.style.height = `${SPOT_RADIUS * 2}px`;

let width = window.innerWidth;
let height = window.innerHeight;
let pointerX = width * 0.5;
let pointerY = height * 0.5;
let lastPointerAt = -Infinity;
let currentX = width * (0.5 + ORBIT_RX * Math.cos(0.35));
let currentY = height * (0.5 + ORBIT_RY * Math.sin(0.85));

window.addEventListener('resize', () => {
  width = window.innerWidth;
  height = window.innerHeight;
});

stage.addEventListener('pointermove', (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
  lastPointerAt = performance.now();
});

function render(now) {
  const t = now / 1000;
  const pointerActive = now - lastPointerAt < POINTER_IDLE_MS;

  const orbitX = width * (0.5 + ORBIT_RX * Math.cos(t * ORBIT_SPEED + 0.35));
  const orbitY = height * (0.5 + ORBIT_RY * Math.sin(t * ORBIT_SPEED + 0.35));

  if (pointerActive) {
    currentX += (pointerX - currentX) * 0.14;
    currentY += (pointerY - currentY) * 0.14;
  } else {
    currentX = orbitX;
    currentY = orbitY;
  }

  stage.style.setProperty('--spot-x', `${currentX.toFixed(1)}px`);
  stage.style.setProperty('--spot-y', `${currentY.toFixed(1)}px`);
  ringEl.style.transform = `translate3d(${(currentX - SPOT_RADIUS).toFixed(1)}px, ${(currentY - SPOT_RADIUS).toFixed(1)}px, 0)`;
  coordsEl.textContent = `BEAM X ${String(Math.round(currentX)).padStart(4, '0')} · Y ${String(Math.round(currentY)).padStart(4, '0')}`;

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
