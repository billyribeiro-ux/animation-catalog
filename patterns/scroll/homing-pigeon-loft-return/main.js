/**
 * Homing pigeon loft return — a three-beat scroll story.
 *
 * One fixed canvas holds three scenes, crossfaded by scroll progress: the release (the
 * capsule fitted to her leg against a dawn sky), the route (a single dotted line drawing
 * itself across the war-office chart while she rides its tip), and the loft (capsule
 * unscrewed, note read, seal broken). Each scene's still parts — sky, chart, loft — are
 * painted once into cached layers, so a frame only blits one layer and draws the few
 * moving parts; the canvas also repaints directly on the scroll event, so a programmatic
 * scrollTo lands immediately. The leagues readout is derived from the length of route
 * actually drawn, so it always agrees with the picture.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROUTE_START = 0.3; // scroll progress where the dotted route begins to draw
const ROUTE_END = 0.64; // scroll progress where it reaches the loft
const TOTAL_LEAGUES = 128; // the number the readout counts up to
const FLAP_SPEED = 3.9; // radians per second of the wing beat
const FADE_A = [0.26, 0.36]; // scroll span of scene A's exit
const FADE_B = [0.28, 0.38]; // scene B's entrance (its exit is 0.62-0.72)
const FADE_C = [0.64, 0.74]; // scene C's entrance
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const blocks = [...document.querySelectorAll('[data-sc]')];
const leagueEl = document.querySelector('[data-league]');
const fillEl = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ss = (a, b, x) => {
  const t = clamp01((x - a) / (b - a || 1));
  return t * t * (3 - 2 * t);
};

function panelRight() {
  return W * 0.03 + Math.min(W * 0.34, 438);
}

function chartRect() {
  return { x: panelRight() + 22, y: 64, w: W - panelRight() - 58, h: H - 128 };
}

let routePts = [];
function computeRoute() {
  const c = chartRect();
  const P = (fx, fy) => [c.x + fx * c.w, c.y + fy * c.h];
  const start = P(0.07, 0.3);
  const mid = P(0.42, 0.52);
  const end = P(0.88, 0.74);
  routePts = [[...start]];
  const seg = (a, c1, c2, b) => {
    for (let i = 1; i <= 60; i++) {
      const u = i / 60;
      const v = 1 - u;
      routePts.push([
        v * v * v * a[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * b[0],
        v * v * v * a[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * b[1],
      ]);
    }
  };
  seg(start, P(0.18, 0.62), P(0.32, 0.66), mid);
  seg(mid, P(0.55, 0.4), P(0.66, 0.36), end);
}

let layerA = null;
let layerB = null;
let layerC = null;

function makeLayer(paint) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(W * DPR));
  c.height = Math.max(2, Math.round(H * DPR));
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  paint(g);
  return c;
}

function resize() {
  W = Math.max(2, canvas.clientWidth);
  H = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  computeRoute();
  buildLayers();
}

let progress = 0;
function readScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress = max > 0 ? clamp01(window.scrollY / max) : 0;
}
window.addEventListener('scroll', () => {
  readScroll();
  render(performance.now());
});
window.addEventListener('resize', () => {
  resize();
  readScroll();
});
resize();
readScroll();

// A flying pigeon, facing right, origin at body centre: solid wing membranes with a
// scalloped trailing edge, a solid tail fan, iridescent neck, and the message capsule
// screwed to the near leg.
function drawFlyingPigeon(g, x, y, s, phase, withCapsule) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const flap = Math.sin(phase) * 0.4;

  // far wing, behind the body and counter-phase
  g.save();
  g.translate(-16, -4);
  g.rotate(0.42 - flap);
  g.scale(0.88, 0.88);
  g.fillStyle = '#79808f';
  drawWing(g, false);
  g.restore();

  // tail: one solid fan with a dark tip
  g.fillStyle = '#6f7684';
  g.beginPath();
  g.moveTo(-40, -8);
  g.lineTo(-92, -24);
  g.lineTo(-82, -4);
  g.lineTo(-96, 6);
  g.lineTo(-70, 8);
  g.lineTo(-78, 20);
  g.lineTo(-36, 10);
  g.closePath();
  g.fill();
  g.fillStyle = '#4a4f5c';
  g.beginPath();
  g.moveTo(-92, -24);
  g.lineTo(-82, -4);
  g.lineTo(-96, 6);
  g.lineTo(-88, 8);
  g.lineTo(-78, -2);
  g.lineTo(-86, -18);
  g.closePath();
  g.fill();

  // body and belly
  g.fillStyle = '#9aa0ac';
  g.beginPath();
  g.ellipse(0, 0, 56, 24, -0.05, 0, 6.2832);
  g.fill();
  g.fillStyle = '#cfd3da';
  g.beginPath();
  g.ellipse(-2, 9, 42, 13, -0.04, 0, 6.2832);
  g.fill();

  // head, beak, eye, iridescent neck
  g.fillStyle = '#9aa0ac';
  g.beginPath();
  g.arc(56, -18, 15, 0, 6.2832);
  g.fill();
  g.fillStyle = '#4d453c';
  g.beginPath();
  g.moveTo(67, -24);
  g.lineTo(86, -18);
  g.lineTo(67, -12);
  g.closePath();
  g.fill();
  g.fillStyle = '#26221c';
  g.beginPath();
  g.arc(61, -22, 2.8, 0, 6.2832);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.arc(62, -23, 1.1, 0, 6.2832);
  g.fill();
  g.strokeStyle = 'rgba(79,143,134,0.85)';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(38, -30);
  g.quadraticCurveTo(54, -26, 58, -8);
  g.stroke();

  // tucked legs and the capsule on the near leg
  g.strokeStyle = '#b0685a';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(14, 18);
  g.lineTo(24, 32);
  g.stroke();
  if (withCapsule) {
    g.save();
    g.translate(26, 36);
    g.rotate(-0.12);
    g.fillStyle = '#a8352c';
    g.beginPath();
    g.roundRect(-15, -6, 30, 12, 5);
    g.fill();
    g.fillStyle = '#7d1f19';
    g.fillRect(-15, -6, 8, 12);
    g.strokeStyle = '#5c150f';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(-18, 0, 3.2, 0, 6.2832);
    g.stroke();
    g.restore();
  }

  // near wing on top, beating
  g.save();
  g.translate(-4, -8);
  g.rotate(0.12 + flap);
  g.fillStyle = '#565c6a';
  drawWing(g, true);
  g.restore();

  g.restore();
}

// One solid wing in local coordinates, root at the origin, tip to the left; the scalloped
// trailing edge reads as feathers at any scale. Positive rotation sweeps it upward.
function drawWing(g, near) {
  const L = 118;
  g.beginPath();
  g.moveTo(0, 10);
  g.quadraticCurveTo(-L * 0.2, -L * 0.26, -L * 0.78, -L * 0.32);
  g.quadraticCurveTo(-L * 1.0, -L * 0.14, -L * 0.96, -L * 0.02);
  g.quadraticCurveTo(-L * 0.84, -L * 0.08, -L * 0.82, 0.0);
  g.quadraticCurveTo(-L * 0.68, -L * 0.04, -L * 0.66, 0.05);
  g.quadraticCurveTo(-L * 0.52, 0.0, -L * 0.5, 0.1);
  g.quadraticCurveTo(-L * 0.34, 0.06, -L * 0.32, 0.15);
  g.quadraticCurveTo(-L * 0.16, 0.12, -L * 0.14, 0.2);
  g.quadraticCurveTo(-L * 0.05, 0.16, 0, 10);
  g.closePath();
  g.fill();
  if (near) {
    g.strokeStyle = 'rgba(214,218,226,0.45)';
    g.lineWidth = 1.4;
    const tips = [
      [-L * 0.96, -L * 0.02],
      [-L * 0.82, 0],
      [-L * 0.66, 0.05],
      [-L * 0.5, 0.1],
      [-L * 0.32, 0.15],
    ];
    for (const [tx, ty] of tips) {
      g.beginPath();
      g.moveTo(-L * 0.16, -L * 0.14);
      g.quadraticCurveTo(tx * 0.55, ty * 0.5 - 6, tx, ty);
      g.stroke();
    }
  }
}

// The pigeon perched on the loft ridge: folded wing, bare legs — the capsule is off.
function drawPerchedPigeon(g, x, footY, s) {
  g.save();
  g.translate(x, footY);
  g.scale(s, s);
  // tail
  g.fillStyle = '#6f7684';
  g.beginPath();
  g.moveTo(-10, -26);
  g.lineTo(-52, -40);
  g.lineTo(-44, -22);
  g.lineTo(-56, -12);
  g.lineTo(-40, -8);
  g.lineTo(-46, 4);
  g.lineTo(-14, -8);
  g.closePath();
  g.fill();
  // body
  g.fillStyle = '#9aa0ac';
  g.beginPath();
  g.ellipse(0, -52, 31, 47, 0.06, 0, 6.2832);
  g.fill();
  g.fillStyle = '#cfd3da';
  g.beginPath();
  g.ellipse(-5, -40, 22, 30, 0.05, 0, 6.2832);
  g.fill();
  // folded wing with a scalloped edge
  g.fillStyle = '#565c6a';
  g.beginPath();
  g.moveTo(8, -86);
  g.quadraticCurveTo(46, -70, 40, -22);
  g.quadraticCurveTo(44, -12, 34, -10);
  g.quadraticCurveTo(38, -4, 28, -3);
  g.quadraticCurveTo(31, 3, 21, 2);
  g.quadraticCurveTo(23, 8, 13, 4);
  g.quadraticCurveTo(6, -34, 8, -86);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(214,218,226,0.45)';
  g.lineWidth = 1.6;
  for (const [tx, ty] of [
    [38, -16],
    [32, -6],
    [25, 0],
  ]) {
    g.beginPath();
    g.moveTo(12, -70);
    g.quadraticCurveTo(tx * 0.7, ty * 0.6 - 14, tx, ty);
    g.stroke();
  }
  // head, beak, eye, neck sheen
  g.fillStyle = '#9aa0ac';
  g.beginPath();
  g.arc(7, -106, 17, 0, 6.2832);
  g.fill();
  g.fillStyle = '#4d453c';
  g.beginPath();
  g.moveTo(20, -112);
  g.lineTo(38, -107);
  g.lineTo(20, -100);
  g.closePath();
  g.fill();
  g.fillStyle = '#26221c';
  g.beginPath();
  g.arc(13, -110, 3, 0, 6.2832);
  g.fill();
  g.strokeStyle = 'rgba(79,143,134,0.85)';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(-6, -116);
  g.quadraticCurveTo(8, -112, 10, -94);
  g.stroke();
  // legs, bare: the capsule has been unscrewed
  g.strokeStyle = '#b0685a';
  g.lineWidth = 4.5;
  for (const lx of [-6, 8]) {
    g.beginPath();
    g.moveTo(lx, -14);
    g.lineTo(lx, 0);
    g.stroke();
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(lx, 0);
    g.lineTo(lx - 7, 2);
    g.moveTo(lx, 0);
    g.lineTo(lx + 7, 2);
    g.stroke();
    g.lineWidth = 4.5;
  }
  g.restore();
}

function cloud(g, x, y, s) {
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.ellipse(x, y, 64 * s, 20 * s, 0, 0, 6.2832);
  g.ellipse(x - 40 * s, y + 6 * s, 38 * s, 14 * s, 0, 0, 6.2832);
  g.ellipse(x + 42 * s, y + 4 * s, 44 * s, 15 * s, 0, 0, 6.2832);
  g.fill();
}

function treeLine(g, y, alpha, color) {
  g.fillStyle = color;
  g.globalAlpha = alpha;
  g.beginPath();
  g.moveTo(0, y + 26);
  for (let i = 0; i <= 10; i++) {
    const x = (i / 10) * W;
    g.quadraticCurveTo(x - W * 0.05, y - 12 - (i % 3) * 9, x, y + 4 + (i % 2) * 8);
  }
  g.lineTo(W, y + 120);
  g.lineTo(0, y + 120);
  g.closePath();
  g.fill();
  g.globalAlpha = 1;
}

function buildLayers() {
  const artX = panelRight() + (W - panelRight()) / 2;

  // Scene A: dawn sky, sun, clouds, tree line, flight streaks — the bird is drawn live.
  layerA = makeLayer((g) => {
    let gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#b9c6d8');
    gr.addColorStop(0.55, '#ecd2ae');
    gr.addColorStop(0.82, '#f2b98a');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    gr = g.createRadialGradient(W * 0.42, H * 0.3, 0, W * 0.42, H * 0.3, W * 0.22);
    gr.addColorStop(0, 'rgba(255,240,206,0.85)');
    gr.addColorStop(1, 'rgba(255,240,206,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    cloud(g, W * 0.3, H * 0.16, 1);
    cloud(g, W * 0.58, H * 0.1, 0.66);
    cloud(g, W * 0.88, H * 0.24, 0.9);
    cloud(g, W * 0.34, H * 0.56, 0.55);
    treeLine(g, H * 0.66, 0.4, '#8b93a0');
    g.strokeStyle = 'rgba(255,255,255,0.4)';
    g.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(artX - 380 + i * 20, H * 0.44 + i * 26);
      g.quadraticCurveTo(artX - 300 + i * 16, H * 0.42 + i * 26, artX - 240 + i * 14, H * 0.45 + i * 26);
      g.stroke();
    }
  });

  // Scene B: the chart plate — everything but the route's inked dots and the bird.
  layerB = makeLayer((g) => {
    const c = chartRect();
    g.fillStyle = '#efe5cf';
    g.fillRect(c.x, c.y, c.w, c.h);
    g.strokeStyle = 'rgba(92,74,51,0.12)';
    g.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const gx = c.x + (i / 8) * c.w;
      g.beginPath();
      g.moveTo(gx, c.y);
      g.lineTo(gx, c.y + c.h);
      g.stroke();
    }
    for (let i = 1; i < 5; i++) {
      const gy = c.y + (i / 5) * c.h;
      g.beginPath();
      g.moveTo(c.x, gy);
      g.lineTo(c.x + c.w, gy);
      g.stroke();
    }
    g.strokeStyle = '#5c4a33';
    g.lineWidth = 2.5;
    g.strokeRect(c.x + 10, c.y + 10, c.w - 20, c.h - 20);
    g.lineWidth = 1;
    g.strokeRect(c.x + 16, c.y + 16, c.w - 32, c.h - 32);
    g.fillStyle = '#4a3a28';
    g.font = '600 19px "Lora Var", Georgia, serif';
    g.textAlign = 'center';
    g.fillText('HOMING CHART · No. 7', c.x + c.w * 0.4, c.y + 44);
    g.fillStyle = '#7a6a52';
    g.font = '500 10px "Inter Var", system-ui, sans-serif';
    g.fillText(
      'W A R   O F F I C E   —   C A R R I E R   P I G E O N   S E R V I C E',
      c.x + c.w * 0.4,
      c.y + 64
    );
    g.strokeStyle = 'rgba(151,177,190,0.55)';
    g.lineWidth = 24;
    g.beginPath();
    g.moveTo(c.x + c.w * 0.66, c.y + 12);
    g.quadraticCurveTo(c.x + c.w * 0.44, c.y + c.h * 0.52, c.x + c.w * 0.24, c.y + c.h - 12);
    g.stroke();
    // compass rose
    const cx0 = c.x + c.w * 0.9;
    const cy0 = c.y + c.h * 0.18;
    g.strokeStyle = '#5c4a33';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(cx0, cy0, 30, 0, 6.2832);
    g.stroke();
    g.beginPath();
    g.arc(cx0, cy0, 22, 0, 6.2832);
    g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.2832;
      const r = i % 2 === 0 ? 26 : 16;
      g.beginPath();
      g.moveTo(cx0 + Math.cos(a) * 6, cy0 + Math.sin(a) * 6);
      g.lineTo(cx0 + Math.cos(a) * r, cy0 + Math.sin(a) * r);
      g.stroke();
    }
    g.fillStyle = '#9c2f26';
    g.beginPath();
    g.moveTo(cx0, cy0 - 30);
    g.lineTo(cx0 - 5, cy0 - 18);
    g.lineTo(cx0 + 5, cy0 - 18);
    g.closePath();
    g.fill();
    g.fillStyle = '#4a3a28';
    g.font = '600 12px "Lora Var", Georgia, serif';
    g.fillText('N', cx0, cy0 - 38);
    // towns on the route
    const town = (pt, name, above) => {
      g.fillStyle = '#4a3a28';
      g.beginPath();
      g.arc(pt[0], pt[1], 5, 0, 6.2832);
      g.fill();
      g.font = 'italic 500 13px "Lora Var", Georgia, serif';
      g.textAlign = 'center';
      g.fillText(name, pt[0], pt[1] + (above ? -12 : 22));
    };
    town(routePts[0], 'The Depot', true);
    town(routePts[42], 'Beacon Down', false);
    town(routePts[84], 'Millvale', false);
    town(routePts[120], 'The Loft', true);
    // scale bar
    g.textAlign = 'left';
    const sbx = c.x + 28;
    const sby = c.y + c.h - 28;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 === 0 ? '#4a3a28' : 'rgba(74,58,40,0.25)';
      g.fillRect(sbx + i * 26, sby, 26, 5);
    }
    g.fillStyle = '#7a6a52';
    g.font = '500 10px "Inter Var", system-ui, sans-serif';
    g.fillText('0', sbx - 3, sby - 6);
    g.fillText('80 leagues', sbx + 76, sby - 6);
    // the one dotted route, faint for its full course
    g.strokeStyle = 'rgba(138,58,42,0.25)';
    g.lineWidth = 2;
    g.setLineDash([1, 9]);
    g.beginPath();
    g.moveTo(routePts[0][0], routePts[0][1]);
    for (const [px, py] of routePts) g.lineTo(px, py);
    g.stroke();
    g.setLineDash([]);
  });

  // Scene C: the loft, the perched pigeon, the opened capsule and the read note.
  layerC = makeLayer((g) => {
    let gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#c9dce8');
    gr.addColorStop(0.7, '#eed6ac');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    cloud(g, W * 0.72, H * 0.14, 0.8);
    cloud(g, W * 0.9, H * 0.3, 0.55);
    treeLine(g, H * 0.72, 0.35, '#95a08e');
    gr = g.createLinearGradient(0, H * 0.78, 0, H);
    gr.addColorStop(0, '#dcc79f');
    gr.addColorStop(1, '#b99a6e');
    g.fillStyle = gr;
    g.fillRect(0, H * 0.78, W, H * 0.22);
    g.strokeStyle = 'rgba(110,90,55,0.4)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      const gx = W * (0.05 + ((i * 0.071) % 0.9));
      const gy = H * (0.82 + ((i * 37) % 100) / 500);
      g.beginPath();
      g.moveTo(gx, gy);
      g.quadraticCurveTo(gx + 4, gy - 12, gx + 7, gy - 14);
      g.moveTo(gx + 3, gy);
      g.quadraticCurveTo(gx + 7, gy - 9, gx + 12, gy - 10);
      g.stroke();
    }
    const lx = W * 0.56;
    const rx = W * 0.91;
    const base = H * 0.89;
    const wallTop = H * 0.6;
    const apex = [W * 0.735, H * 0.455];
    g.fillStyle = '#8a6a4c';
    g.fillRect(lx, wallTop, rx - lx, base - wallTop);
    g.strokeStyle = 'rgba(60,40,25,0.35)';
    g.lineWidth = 1.5;
    for (let px = lx + 22; px < rx; px += 26) {
      g.beginPath();
      g.moveTo(px, wallTop);
      g.lineTo(px, base);
      g.stroke();
    }
    g.fillStyle = '#7d5f44';
    g.beginPath();
    g.moveTo(lx, wallTop);
    g.lineTo(apex[0], apex[1]);
    g.lineTo(rx, wallTop);
    g.closePath();
    g.fill();
    g.fillStyle = '#5d4433';
    g.beginPath();
    g.moveTo(W * 0.545, wallTop + 10);
    g.lineTo(apex[0], apex[1] - 14);
    g.lineTo(W * 0.925, wallTop + 10);
    g.lineTo(W * 0.925, wallTop + 26);
    g.lineTo(apex[0], apex[1] + 4);
    g.lineTo(W * 0.545, wallTop + 26);
    g.closePath();
    g.fill();
    g.strokeStyle = '#4a3627';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(W * 0.545, wallTop + 18);
    g.lineTo(apex[0], apex[1] - 5);
    g.lineTo(W * 0.925, wallTop + 18);
    g.stroke();
    g.strokeStyle = '#3a2a20';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(apex[0], apex[1] - 14);
    g.lineTo(apex[0], apex[1] - 46);
    g.stroke();
    g.beginPath();
    g.moveTo(apex[0] - 12, apex[1] - 40);
    g.lineTo(apex[0] + 14, apex[1] - 40);
    g.lineTo(apex[0] + 8, apex[1] - 44);
    g.moveTo(apex[0] + 14, apex[1] - 40);
    g.lineTo(apex[0] + 8, apex[1] - 36);
    g.stroke();
    g.fillStyle = '#3a2a20';
    g.beginPath();
    g.arc(apex[0], H * 0.53, 13, 0, 6.2832);
    g.fill();
    g.strokeStyle = '#8a6a4c';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(apex[0] - 9, H * 0.53);
    g.lineTo(apex[0] + 9, H * 0.53);
    g.moveTo(apex[0], H * 0.53 - 9);
    g.lineTo(apex[0], H * 0.53 + 9);
    g.stroke();
    const dx0 = W * 0.715;
    const dx1 = W * 0.775;
    g.fillStyle = '#5c4432';
    g.fillRect(dx0 - 5, H * 0.655, dx1 - dx0 + 10, base - H * 0.655);
    g.fillStyle = '#38251c';
    g.fillRect(dx0, H * 0.66, dx1 - dx0, base - H * 0.66);
    g.fillStyle = '#8a6a4c';
    g.fillRect(dx0 - 5, H * 0.655, dx1 - dx0 + 10, 6);
    g.strokeStyle = '#6b4e34';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(W * 0.655, H);
    g.lineTo(W * 0.69, H * 0.7);
    g.moveTo(W * 0.685, H);
    g.lineTo(W * 0.72, H * 0.7);
    g.stroke();
    g.lineWidth = 3.5;
    for (let i = 0; i < 6; i++) {
      const u = i / 5;
      const ax0 = W * 0.655 + W * 0.035 * u;
      const bx0 = W * 0.685 + W * 0.035 * u;
      const ay0 = H - H * 0.3 * u;
      g.beginPath();
      g.moveTo(ax0, ay0);
      g.lineTo(bx0, ay0);
      g.stroke();
    }
    drawPerchedPigeon(g, W * 0.68, H * 0.51, 1.2);
    // the note, read on the spot
    g.save();
    g.translate(W * 0.46, H * 0.775);
    g.rotate(-0.06);
    g.fillStyle = 'rgba(60,45,25,0.14)';
    g.beginPath();
    g.ellipse(8, 74, 116, 18, 0, 0, 6.2832);
    g.fill();
    g.fillStyle = '#f4ecd8';
    g.fillRect(-100, -70, 200, 138);
    g.strokeStyle = '#b39a74';
    g.lineWidth = 1.5;
    g.strokeRect(-100, -70, 200, 138);
    g.fillStyle = '#4a3a28';
    g.font = 'italic 500 14px "Lora Var", Georgia, serif';
    g.textAlign = 'left';
    g.fillText('All quiet on the 6th.', -84, -42);
    g.strokeStyle = 'rgba(106,90,68,0.7)';
    g.lineWidth = 1.5;
    const squiggle = (sy, len) => {
      g.beginPath();
      g.moveTo(-84, sy);
      for (let i = 0; i < len; i += 14) {
        g.quadraticCurveTo(-84 + i + 4, sy - 3, -84 + i + 9, sy);
        g.quadraticCurveTo(-84 + i + 13, sy + 3, -84 + i + 14, sy);
      }
      g.stroke();
    };
    squiggle(-20, 150);
    squiggle(0, 168);
    squiggle(20, 128);
    g.fillStyle = '#9c2f26';
    g.beginPath();
    g.arc(72, 44, 13, 0, 6.2832);
    g.fill();
    g.strokeStyle = 'rgba(255,240,230,0.5)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(72, 44, 7, 0, 6.2832);
    g.stroke();
    g.restore();
    // capsule body, unscrewed, threads showing; the cap lies beside it
    g.save();
    g.translate(W * 0.6, H * 0.9);
    g.rotate(0.5);
    g.fillStyle = 'rgba(60,45,25,0.14)';
    g.beginPath();
    g.ellipse(0, 12, 30, 8, 0, 0, 6.2832);
    g.fill();
    g.fillStyle = '#a8352c';
    g.beginPath();
    g.roundRect(-22, -7, 44, 14, 6);
    g.fill();
    g.strokeStyle = '#7d1f19';
    g.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(12, -5 + i * 5);
      g.lineTo(20, -5 + i * 5);
      g.stroke();
    }
    g.restore();
    g.save();
    g.translate(W * 0.636, H * 0.925);
    g.rotate(-0.3);
    g.fillStyle = '#7d1f19';
    g.beginPath();
    g.ellipse(0, 0, 11, 7, 0, 0, 6.2832);
    g.fill();
    g.fillStyle = '#a8352c';
    g.beginPath();
    g.ellipse(0, -3, 8, 5, 0, 0, 6.2832);
    g.fill();
    g.restore();
  });
}

function render(nowMs) {
  const t = nowMs / 1000;
  const p = progress;
  const aA = 1 - ss(FADE_A[0], FADE_A[1], p);
  const aB = ss(FADE_B[0], FADE_B[1], p) * (1 - ss(0.62, 0.72, p));
  const aC = ss(FADE_C[0], FADE_C[1], p);
  const artX = panelRight() + (W - panelRight()) / 2;

  ctx.fillStyle = '#f2e8d5';
  ctx.fillRect(0, 0, W, H);
  if (aA > 0.01) {
    ctx.globalAlpha = aA;
    ctx.drawImage(layerA, 0, 0, W, H);
    drawFlyingPigeon(ctx, artX, H * 0.46, 2.2, t * FLAP_SPEED, true);
  }
  if (aB > 0.01) {
    ctx.globalAlpha = aB;
    ctx.drawImage(layerB, 0, 0, W, H);
    const f = ss(ROUTE_START, ROUTE_END, p);
    const drawn = Math.round(f * (routePts.length - 1));
    ctx.fillStyle = '#8a3a2a';
    for (let i = 0; i <= drawn; i += 3) {
      ctx.beginPath();
      ctx.arc(routePts[i][0], routePts[i][1], 2.8, 0, 6.2832);
      ctx.fill();
    }
    if (f > 0.005 && f < 0.999) {
      const tip = routePts[drawn];
      drawFlyingPigeon(ctx, tip[0], tip[1] - 16, 0.36, t * FLAP_SPEED, true);
    }
  }
  if (aC > 0.01) {
    ctx.globalAlpha = aC;
    ctx.drawImage(layerC, 0, 0, W, H);
  }
  ctx.globalAlpha = 1;

  // copy blocks: each holds until the next has begun to arrive, so the column never blanks
  const vis = [aA, aB, aC];
  blocks.forEach((el, i) => {
    const v = vis[i];
    el.style.opacity = v.toFixed(3);
    el.style.visibility = v < 0.01 ? 'hidden' : 'visible';
    el.style.transform = `translateY(${(1 - v) * (i === 0 ? -14 : 14)}px)`;
  });

  const f = ss(ROUTE_START, ROUTE_END, p);
  leagueEl.textContent = `${String(Math.round(f * TOTAL_LEAGUES)).padStart(3, '0')} / ${TOTAL_LEAGUES} lg`;
  fillEl.style.transform = `scaleX(${p})`;
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
render(performance.now());
