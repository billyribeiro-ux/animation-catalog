/**
 * Focus aperture vignette: renders a detailed cyanotype architectural blueprint twice—a softly
 * dimmed and blurred base layer beneath a razor-sharp reveal layer masked by a soft circular
 * radial aperture that tracks the pointer smoothly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_RADIUS = 135; // aperture radius in px before hover
const FOCUS_RADIUS = 235; // expanded aperture radius in px while inspecting
const FOLLOW_SPEED = 11; // exponential position smoothing rate
const RADIUS_SPEED = 8; // smoothing rate for aperture expansion
const IDLE_ANCHOR = [0.76, 0.3]; // normalized idle resting focus coordinates
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const dimLayer = document.querySelector('[data-dim]');
const sharpLayer = document.querySelector('[data-sharp]');
const lens = document.querySelector('[data-lens]');
const tag = document.querySelector('[data-tag]');

// Generate one crisp vector architectural blueprint and mount identical copies in both layers.
function buildBlueprintSVG() {
  const gridLines = [];
  for (let x = 0; x <= 1280; x += 32) {
    const major = x % 160 === 0;
    gridLines.push(
      `<line x1="${x}" y1="0" x2="${x}" y2="720" stroke="${major ? 'rgba(138,208,255,0.22)' : 'rgba(138,208,255,0.08)'}" stroke-width="${major ? 1 : 0.6}"/>`
    );
  }
  for (let y = 0; y <= 720; y += 32) {
    const major = y % 160 === 0;
    gridLines.push(
      `<line x1="0" y1="${y}" x2="1280" y2="${y}" stroke="${major ? 'rgba(138,208,255,0.22)' : 'rgba(138,208,255,0.08)'}" stroke-width="${major ? 1 : 0.6}"/>`
    );
  }

  // Radial dome ribs around central pavilion elevation (640, 390)
  const ribs = [];
  for (let a = -80; a <= 80; a += 16) {
    const rad = (a * Math.PI) / 180;
    const x2 = 640 + Math.sin(rad) * 235;
    const y2 = 390 - Math.cos(rad) * 235;
    ribs.push(`<line x1="640" y1="390" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(170,224,255,0.48)" stroke-width="1"/>`);
  }

  // Lower-left plan view structural bay & concentric rings at (360, 505)
  const planTicks = [];
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const x1 = 360 + Math.cos(ang) * 96;
    const y1 = 505 + Math.sin(ang) * 96;
    const x2 = 360 + Math.cos(ang) * 116;
    const y2 = 505 + Math.sin(ang) * 116;
    planTicks.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#8fd2ff" stroke-width="1.2"/>`);
  }

  return `
  <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <rect width="1280" height="720" fill="#0b2444"/>
    ${gridLines.join('')}
    <rect x="24" y="24" width="1232" height="672" fill="none" stroke="#8fd2ff" stroke-width="1.4" opacity="0.6"/>
    <rect x="30" y="30" width="1220" height="660" fill="none" stroke="#8fd2ff" stroke-width="0.7" opacity="0.35"/>

    <!-- Center Pavilion Section Elevation -->
    <g stroke="#e9f5ff" fill="none">
      <line x1="250" y1="390" x2="1050" y2="390" stroke="#7cc6ff" stroke-width="1.4" stroke-dasharray="10 6"/>
      <path d="M 405 390 A 235 235 0 0 1 875 390" stroke-width="2.4"/>
      <path d="M 428 390 A 212 212 0 0 1 852 390" stroke-width="1.2" stroke="#8fd2ff"/>
      <path d="M 480 390 A 160 160 0 0 1 800 390" stroke-width="1.1" stroke-dasharray="5 4" stroke="#8fd2ff"/>
      <circle cx="640" cy="390" r="72" stroke-width="1.6"/>
      <circle cx="640" cy="390" r="34" stroke-width="1" stroke="#7cc6ff"/>
      ${ribs.join('')}
      <rect x="520" y="390" width="240" height="84" stroke-width="1.6"/>
      <rect x="562" y="406" width="156" height="68" stroke-width="1" stroke="#8fd2ff"/>
      <line x1="640" y1="115" x2="640" y2="520" stroke="#7cc6ff" stroke-width="1" stroke-dasharray="6 6"/>
      <line x1="405" y1="138" x2="875" y2="138" stroke="#7cc6ff" stroke-width="1"/>
      <line x1="405" y1="130" x2="405" y2="386" stroke="#7cc6ff" stroke-width="0.8" stroke-dasharray="3 4"/>
      <line x1="875" y1="130" x2="875" y2="386" stroke="#7cc6ff" stroke-width="0.8" stroke-dasharray="3 4"/>
    </g>

    <!-- Lower-Left Optical Ring Floor Plan -->
    <g stroke="#e9f5ff" fill="none">
      <circle cx="360" cy="505" r="118" stroke-width="2"/>
      <circle cx="360" cy="505" r="94" stroke-width="1.1" stroke="#8fd2ff"/>
      <circle cx="360" cy="505" r="56" stroke-width="1.3" stroke-dasharray="6 4"/>
      <circle cx="360" cy="505" r="20" stroke-width="1.4" stroke="#7cc6ff"/>
      ${planTicks.join('')}
      <line x1="210" y1="505" x2="510" y2="505" stroke="#7cc6ff" stroke-width="0.9" stroke-dasharray="8 5"/>
      <line x1="360" y1="365" x2="360" y2="645" stroke="#7cc6ff" stroke-width="0.9" stroke-dasharray="8 5"/>
      <rect x="148" y="438" width="84" height="134" stroke-width="1.2" stroke="#8fd2ff"/>
      <line x1="148" y1="472" x2="232" y2="472" stroke="#8fd2ff" stroke-width="0.9"/>
      <line x1="148" y1="505" x2="232" y2="505" stroke="#8fd2ff" stroke-width="0.9"/>
      <line x1="148" y1="538" x2="232" y2="538" stroke="#8fd2ff" stroke-width="0.9"/>
    </g>

    <!-- Upper-Right Mechanical Detail Callout -->
    <g stroke="#e9f5ff" fill="none">
      <circle cx="972" cy="214" r="88" stroke-width="1.8"/>
      <circle cx="972" cy="214" r="64" stroke-width="1" stroke="#8fd2ff" stroke-dasharray="4 4"/>
      <circle cx="972" cy="214" r="28" stroke-width="1.4"/>
      <line x1="864" y1="214" x2="1080" y2="214" stroke="#7cc6ff" stroke-width="0.9"/>
      <line x1="972" y1="106" x2="972" y2="322" stroke="#7cc6ff" stroke-width="0.9"/>
      <rect x="874" y="486" width="332" height="164" stroke-width="1.4" stroke="#8fd2ff"/>
      <line x1="874" y1="528" x2="1206" y2="528" stroke="#8fd2ff" stroke-width="1"/>
      <line x1="874" y1="578" x2="1206" y2="578" stroke="#8fd2ff" stroke-width="0.8"/>
      <line x1="1040" y1="528" x2="1040" y2="650" stroke="#8fd2ff" stroke-width="0.8"/>
    </g>

    <!-- Crisp Technical Annotations -->
    <g fill="#d9eeff" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" letter-spacing="1.6">
      <text x="640" y="130" text-anchor="middle">SPAN 23.50 M · RADIAL TRUSS 01–11</text>
      <text x="640" y="294" text-anchor="middle" fill="#8fd2ff">OCULUS Ø 7.20 M</text>
      <text x="640" y="498" text-anchor="middle">DATUM +0.00 · PLINTH AXIS</text>
      <text x="360" y="658" text-anchor="middle">PLAN B-B · AZIMUTH BEARING RING</text>
      <text x="972" y="102" text-anchor="middle">DETAIL C · APERTURE SHUTTER</text>
      <text x="892" y="512">SPECIFICATION SCHEDULE</text>
      <text x="892" y="556" fill="#8fd2ff">GLAZING: LOW-IRON 18MM</text>
      <text x="1056" y="556" fill="#8fd2ff">TOLERANCE: ±0.4MM</text>
      <text x="892" y="612" fill="#8fd2ff">FRAME: ANODIZED AL-6061</text>
      <text x="1056" y="612" fill="#8fd2ff">REV: 04.2026</text>
    </g>
  </svg>`;
}

const markup = buildBlueprintSVG();
dimLayer.innerHTML = markup;
sharpLayer.innerHTML = markup;

const state = {
  x: window.innerWidth * IDLE_ANCHOR[0],
  y: window.innerHeight * IDLE_ANCHOR[1],
  r: IDLE_RADIUS,
  tx: window.innerWidth * IDLE_ANCHOR[0],
  ty: window.innerHeight * IDLE_ANCHOR[1],
  tr: IDLE_RADIUS,
  active: false,
};

function handlePointer(event) {
  const rect = stage.getBoundingClientRect();
  state.tx = event.clientX - rect.left;
  state.ty = event.clientY - rect.top;
  state.tr = FOCUS_RADIUS;
  state.active = true;
}

stage.addEventListener('pointerenter', handlePointer);
stage.addEventListener('pointermove', handlePointer);
stage.addEventListener('pointerleave', () => {
  state.tx = stage.clientWidth * IDLE_ANCHOR[0];
  state.ty = stage.clientHeight * IDLE_ANCHOR[1];
  state.tr = IDLE_RADIUS;
  state.active = false;
});

window.addEventListener('resize', () => {
  if (!state.active) {
    state.tx = stage.clientWidth * IDLE_ANCHOR[0];
    state.ty = stage.clientHeight * IDLE_ANCHOR[1];
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  const posK = 1 - Math.exp(-FOLLOW_SPEED * dt);
  const radK = 1 - Math.exp(-RADIUS_SPEED * dt);
  state.x += (state.tx - state.x) * posK;
  state.y += (state.ty - state.y) * posK;
  state.r += (state.tr - state.r) * radK;

  sharpLayer.style.setProperty('--ax', `${state.x.toFixed(1)}px`);
  sharpLayer.style.setProperty('--ay', `${state.y.toFixed(1)}px`);
  sharpLayer.style.setProperty('--ar', `${state.r.toFixed(1)}px`);

  const ringSize = state.r * 1.48;
  lens.style.width = `${ringSize.toFixed(1)}px`;
  lens.style.height = `${ringSize.toFixed(1)}px`;
  lens.style.transform = `translate3d(${(state.x - ringSize / 2).toFixed(1)}px, ${(state.y - ringSize / 2).toFixed(1)}px, 0)`;

  tag.textContent = state.active
    ? `f/1.8 · ${String(Math.round(state.x)).padStart(4, '0')}, ${String(Math.round(state.y)).padStart(3, '0')}`
    : 'f/2.8 · STANDBY';

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
