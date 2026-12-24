import gsap from 'gsap';

const DISK_COUNT = 5;
const PEG_SPAN = 270;
const MAGNET_RADIUS = 56;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const stage = document.getElementById('stage');
const canvas = document.getElementById('hanoi-canvas');
const ctx = canvas.getContext('2d');
const topDiskHit = document.getElementById('top-disk-hit');
const stateLabel = document.getElementById('state-label');
const stackLabel = document.getElementById('stack-label');
const movesLabel = document.getElementById('moves-label');
const hintLabel = document.getElementById('hint-label');
const resetBtn = document.getElementById('reset-btn');

const DISK_STYLES = [
  null,
  { name: 'Crimson', base: '#be3162', top: '#e25c89', shade: '#6e1634', width: 96 },
  { name: 'Vermilion', base: '#dc5133', top: '#f57e61', shade: '#7d2614', width: 132 },
  { name: 'Saffron', base: '#e2a422', top: '#f6cb64', shade: '#875c08', width: 168 },
  { name: 'Emerald', base: '#1f8872', top: '#4ab8a0', shade: '#0d4a3d', width: 204 },
  { name: 'Cobalt', base: '#274d8e', top: '#537cc0', shade: '#13284f', width: 240 },
];

const sim = {
  width: 1280,
  height: 720,
  dpr: 1,
  scale: 1,
  pegs: [[5, 4, 3, 2, 1], [], []],
  moves: 0,
  dragging: false,
  dragDisk: null,
  originPeg: 0,
  dragX: 0,
  dragY: 0,
  dragVx: 0,
  lastDragX: 0,
  tilt: 0,
  magnetPeg: -1,
  magnetSeated: false,
  refusalPeg: -1,
  refusalTimer: 0,
  clackRings: [],
  diskAnimY: {}, // transient spring drop Y offsets
  statusText: 'Intact',
  statusWarn: false,
  hintText: 'Drag crimson disk from Peg I onto another peg',
};

let walnutPatternCanvas = null;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function getLayout() {
  const s = sim.scale;
  const cx = sim.width * 0.5;
  const plinthY = sim.height * 0.74;
  const plinthW = 840 * s;
  const plinthH = 44 * s;
  const pegSpan = PEG_SPAN * s;
  const pegHeight = 250 * s;
  const pegRadius = 11 * s;
  const diskH = 34 * s;
  const pegXs = [cx - pegSpan, cx, cx + pegSpan];
  return { cx, plinthY, plinthW, plinthH, pegSpan, pegHeight, pegRadius, diskH, pegXs, s };
}

function buildWalnutCanvas() {
  const c = document.createElement('canvas');
  c.width = 420;
  c.height = 120;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 120);
  bg.addColorStop(0, '#5a3a26');
  bg.addColorStop(0.5, '#432919');
  bg.addColorStop(1, '#2b180e');
  g.fillStyle = bg;
  g.fillRect(0, 0, 420, 120);

  // Subtle flowing American walnut grain lines
  for (let i = 0; i < 42; i++) {
    const y0 = (i / 42) * 120;
    g.strokeStyle = i % 3 === 0 ? 'rgba(20, 9, 4, 0.28)' : 'rgba(130, 88, 56, 0.14)';
    g.lineWidth = i % 4 === 0 ? 1.8 : 0.9;
    g.beginPath();
    for (let x = 0; x <= 420; x += 20) {
      const wave = Math.sin(x * 0.025 + i * 0.7) * 3.5 + Math.cos(x * 0.06 - i * 0.4) * 1.4;
      if (x === 0) g.moveTo(x, y0 + wave);
      else g.lineTo(x, y0 + wave);
    }
    g.stroke();
  }
  return c;
}

function resize() {
  const rect = stage.getBoundingClientRect();
  sim.width = Math.max(320, rect.width);
  sim.height = Math.max(200, rect.height);
  sim.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(sim.width * sim.dpr);
  canvas.height = Math.round(sim.height * sim.dpr);
  ctx.setTransform(sim.dpr, 0, 0, sim.dpr, 0, 0);
  sim.scale = clamp(Math.min(sim.width / 1280, sim.height / 720), 0.36, 1.15);
  updateHitTarget();
}

function diskSeatY(pegIndex, stackPos, layout) {
  return layout.plinthY - stackPos * (layout.diskH - 3 * layout.s) - layout.diskH * 0.5 - 4 * layout.s;
}

function addClackRing(x, y, color, isWarn = false) {
  sim.clackRings.push({
    x,
    y,
    life: 0,
    maxLife: isWarn ? 0.65 : 0.85,
    color,
    isWarn,
  });
}

function updateHitTarget() {
  const layout = getLayout();
  // Position invisible accessible hit target cleanly over the top disk of the first non-empty peg
  let targetPeg = 0;
  for (let i = 0; i < 3; i++) {
    if (sim.pegs[i].length > 0) {
      targetPeg = i;
      break;
    }
  }
  const stack = sim.pegs[targetPeg];
  if (!stack.length) {
    topDiskHit.style.display = 'none';
    return;
  }
  topDiskHit.style.display = 'block';
  const diskId = stack[stack.length - 1];
  const style = DISK_STYLES[diskId];
  const w = style.width * layout.s + 26 * layout.s;
  const h = layout.diskH + 28 * layout.s;
  const x = layout.pegXs[targetPeg] - w / 2;
  const y = diskSeatY(targetPeg, stack.length - 1, layout) - h / 2;
  topDiskHit.style.left = `${x}px`;
  topDiskHit.style.top = `${y}px`;
  topDiskHit.style.width = `${w}px`;
  topDiskHit.style.height = `${h}px`;
}

function getPegAtPoint(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  const px = clientX - rect.left;
  const py = clientY - rect.top;
  const layout = getLayout();

  // First check direct top disk bounds across all 3 pegs
  for (let p = 0; p < 3; p++) {
    const stack = sim.pegs[p];
    if (!stack.length) continue;
    const diskId = stack[stack.length - 1];
    const halfW = (DISK_STYLES[diskId].width * layout.s) * 0.5 + 22 * layout.s;
    const dy = diskSeatY(p, stack.length - 1, layout);
    if (Math.abs(px - layout.pegXs[p]) <= halfW && Math.abs(py - dy) <= layout.diskH * 1.15) {
      return p;
    }
  }
  return -1;
}

function canPlace(diskId, pegIdx) {
  const stack = sim.pegs[pegIdx];
  if (!stack.length) return true;
  return stack[stack.length - 1] > diskId;
}

function startDragFromPeg(pegIdx, px, py) {
  const stack = sim.pegs[pegIdx];
  if (!stack.length) return;
  sim.dragging = true;
  sim.originPeg = pegIdx;
  sim.dragDisk = stack.pop();
  sim.dragX = px;
  sim.dragY = py;
  sim.lastDragX = px;
  sim.dragVx = 0;
  sim.magnetPeg = -1;
  sim.magnetSeated = false;
  sim.statusText = 'In Flight';
  sim.statusWarn = false;
  sim.hintText = 'Carry across brass finials and release on a valid peg';
}

function handlePointerDown(e) {
  if (sim.dragging) return;
  const rect = stage.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const pegIdx = getPegAtPoint(e.clientX, e.clientY);
  if (pegIdx === -1) return;
  e.preventDefault();
  e.stopPropagation();
  startDragFromPeg(pegIdx, px, py);
  stage.setPointerCapture?.(e.pointerId);
}

function handlePointerMove(e) {
  if (!sim.dragging || sim.dragDisk === null) return;
  const rect = stage.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const layout = getLayout();

  sim.dragVx = px - sim.lastDragX;
  sim.lastDragX = px;
  sim.dragX = clamp(px, 70 * layout.s, sim.width - 70 * layout.s);

  // Lift smoothly high above brass pegs during horizontal flight!
  const flightY = layout.plinthY - layout.pegHeight - 44 * layout.s;
  sim.dragY = flightY;

  // Check if horizontally aligned over a different valid peg for magnetic felt-clack seating
  let nearest = -1;
  let nearestDist = Infinity;
  for (let i = 0; i < 3; i++) {
    const d = Math.abs(sim.dragX - layout.pegXs[i]);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = i;
    }
  }

  if (nearest !== sim.originPeg && nearestDist < MAGNET_RADIUS * layout.s) {
    if (canPlace(sim.dragDisk, nearest)) {
      if (!sim.magnetSeated || sim.magnetPeg !== nearest) {
        sim.magnetPeg = nearest;
        sim.magnetSeated = true;
        const seatY = diskSeatY(nearest, sim.pegs[nearest].length, layout);
        addClackRing(layout.pegXs[nearest], seatY + layout.diskH * 0.4, DISK_STYLES[sim.dragDisk].top, false);
        sim.statusText = 'Seated';
        sim.statusWarn = false;
        sim.hintText = 'Magnetic felt-clack seat · Move away to lift again or release';
      }
    } else {
      sim.magnetPeg = -1;
      sim.magnetSeated = false;
      sim.statusText = 'Blocked';
      sim.statusWarn = true;
      sim.hintText = 'Big never rests on small · Choose another brass peg';
    }
  } else {
    sim.magnetPeg = -1;
    sim.magnetSeated = false;
    sim.statusText = 'In Flight';
    sim.statusWarn = false;
    sim.hintText = 'Carry across brass finials and release on a valid peg';
  }
}

function handlePointerUp() {
  if (!sim.dragging || sim.dragDisk === null) return;
  const layout = getLayout();

  // Determine nearest peg
  let targetPeg = 0;
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const d = Math.abs(sim.dragX - layout.pegXs[i]);
    if (d < best) {
      best = d;
      targetPeg = i;
    }
  }

  const diskId = sim.dragDisk;
  sim.dragging = false;
  sim.dragDisk = null;
  sim.magnetPeg = -1;
  sim.magnetSeated = false;

  if (targetPeg !== sim.originPeg && canPlace(diskId, targetPeg)) {
    sim.pegs[targetPeg].push(diskId);
    sim.moves += 1;
    const seatY = diskSeatY(targetPeg, sim.pegs[targetPeg].length - 1, layout);
    addClackRing(layout.pegXs[targetPeg], seatY + layout.diskH * 0.4, DISK_STYLES[diskId].top, false);
    sim.diskAnimY[diskId] = -58 * layout.s;
    if (sim.pegs[2].length === DISK_COUNT) {
      sim.statusText = 'Solved';
      sim.hintText = `Complete in ${sim.moves} moves · Click Reset to replay`;
    } else {
      sim.statusText = 'Rebalanced';
      sim.hintText = 'Drag any exposed top disk to continue restacking';
    }
    sim.statusWarn = false;
  } else {
    // Reject illegal move (big on small) or drop back to origin
    if (targetPeg !== sim.originPeg && !canPlace(diskId, targetPeg)) {
      sim.refusalPeg = targetPeg;
      sim.refusalTimer = 0.52;
      addClackRing(layout.pegXs[targetPeg], layout.plinthY - 4 * layout.s, '#ff6d52', true);
      sim.statusText = 'Blocked';
      sim.statusWarn = true;
      sim.hintText = 'Big never rests on small · Returned to origin peg';
    } else {
      sim.statusText = sim.moves === 0 ? 'Intact' : 'Ready';
      sim.statusWarn = false;
    }
    sim.pegs[sim.originPeg].push(diskId);
  }

  sim.tilt = 0;
  updateHitTarget();
}

function resetPuzzle() {
  sim.pegs = [[5, 4, 3, 2, 1], [], []];
  sim.moves = 0;
  sim.dragging = false;
  sim.dragDisk = null;
  sim.magnetPeg = -1;
  sim.magnetSeated = false;
  sim.refusalPeg = -1;
  sim.refusalTimer = 0;
  sim.clackRings.length = 0;
  sim.diskAnimY = {};
  sim.statusText = 'Intact';
  sim.statusWarn = false;
  sim.hintText = 'Drag crimson disk from Peg I onto another peg';
  updateHitTarget();
}

function drawWalnutPlinth(layout) {
  const { cx, plinthY, plinthW, plinthH, pegXs, pegRadius, s } = layout;
  const x0 = cx - plinthW * 0.5;
  const y0 = plinthY;

  // Ambient studio shadow beneath walnut plinth
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
  ctx.beginPath();
  ctx.ellipse(cx, y0 + plinthH + 8 * s, plinthW * 0.53, 18 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Top beveled tabletop edge (slight isometric perspective plane)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0 + 28 * s, y0 - 24 * s);
  ctx.lineTo(x0 + plinthW - 28 * s, y0 - 24 * s);
  ctx.lineTo(x0 + plinthW, y0 + 2 * s);
  ctx.lineTo(x0, y0 + 2 * s);
  ctx.closePath();
  const topGrad = ctx.createLinearGradient(0, y0 - 24 * s, 0, y0 + 2 * s);
  topGrad.addColorStop(0, '#6a462f');
  topGrad.addColorStop(1, '#4c301e');
  ctx.fillStyle = topGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(218, 178, 108, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Front walnut apron with wood grain
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x0, y0, plinthW, plinthH, [2 * s, 2 * s, 6 * s, 6 * s]);
  ctx.clip();
  if (walnutPatternCanvas) {
    const pat = ctx.createPattern(walnutPatternCanvas, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(x0, y0, plinthW, plinthH);
    }
  } else {
    ctx.fillStyle = '#3f2617';
    ctx.fillRect(x0, y0, plinthW, plinthH);
  }
  // Raking highlight along bevel lip
  ctx.fillStyle = 'rgba(255, 224, 186, 0.14)';
  ctx.fillRect(x0, y0, plinthW, 3 * s);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.fillRect(x0, y0 + plinthH - 6 * s, plinthW, 6 * s);
  ctx.restore();

  // Fine inlaid brass belt line across walnut front
  ctx.save();
  ctx.strokeStyle = 'rgba(212, 173, 100, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x0 + 18 * s, y0 + plinthH * 0.5);
  ctx.lineTo(x0 + plinthW - 18 * s, y0 + plinthH * 0.5);
  ctx.stroke();
  ctx.restore();

  // Engraved brass Roman numeral plaques & recessed emerald baize felt collars
  const numerals = ['I', 'II', 'III'];
  for (let i = 0; i < 3; i++) {
    const px = pegXs[i];
    const warn = sim.refusalPeg === i && sim.refusalTimer > 0;

    // Felt collar ellipse resting on top bevel
    ctx.save();
    ctx.fillStyle = warn ? '#6e231c' : '#123328';
    ctx.strokeStyle = warn ? '#ff7c61' : '#c69e54';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(px, y0 - 2 * s, pegRadius * 2.45, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Brass plaque centered on walnut apron
    const pw = 36 * s;
    const ph = 20 * s;
    ctx.save();
    ctx.fillStyle = '#2b1b11';
    ctx.strokeStyle = '#d4ad64';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(px - pw / 2, y0 + (plinthH - ph) / 2, pw, ph, 2 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f0cf8c';
    ctx.font = `600 ${Math.round(11 * s)}px "Lora Var", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numerals[i], px, y0 + plinthH / 2 + 0.5);
    ctx.restore();
  }
}

function drawBrassPeg(px, yBottom, yTop, radius, highlightAlpha, s) {
  // Brushed brass shaft cylindrical gradient
  const grad = ctx.createLinearGradient(px - radius, 0, px + radius, 0);
  grad.addColorStop(0, '#6e5225');
  grad.addColorStop(0.26, '#e8ca85');
  grad.addColorStop(0.55, '#c29647');
  grad.addColorStop(0.84, '#f0d89d');
  grad.addColorStop(1, '#5d441e');

  ctx.save();
  ctx.fillStyle = grad;
  ctx.fillRect(px - radius, yTop, radius * 2, yBottom - yTop);

  // Turned hemispherical brass finial cap
  const finGrad = ctx.createRadialGradient(px - radius * 0.35, yTop - radius * 0.25, 1, px, yTop, radius * 1.25);
  finGrad.addColorStop(0, '#fff2c9');
  finGrad.addColorStop(0.5, '#d5aa5a');
  finGrad.addColorStop(1, '#63481e');
  ctx.fillStyle = finGrad;
  ctx.beginPath();
  ctx.arc(px, yTop, radius * 1.15, 0, Math.PI * 2);
  ctx.fill();

  if (highlightAlpha > 0.02) {
    ctx.strokeStyle = `rgba(255, 226, 152, ${highlightAlpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, yTop, radius * 1.8, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDisk(diskId, x, y, layout, tilt = 0, showPegThrough = true, isFloating = false) {
  const { diskH, pegRadius, s } = layout;
  const st = DISK_STYLES[diskId];
  const w = st.width * s;
  const h = diskH;
  const r = h * 0.44;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Shadow directly underneath disk when seated or close to lower stack
  ctx.fillStyle = isFloating ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 2 * s, -h / 2 + 4 * s, w, h, r);
  ctx.fill();

  // Lacquered rounded-cylinder side body
  const bodyGrad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  bodyGrad.addColorStop(0, st.top);
  bodyGrad.addColorStop(0.28, st.base);
  bodyGrad.addColorStop(0.84, st.base);
  bodyGrad.addColorStop(1, st.shade);

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, r);
  ctx.fill();

  // Horizontal high-gloss lacquer specular band
  const sheenGrad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  sheenGrad.addColorStop(0, 'rgba(255,255,255,0.02)');
  sheenGrad.addColorStop(0.24, 'rgba(255,255,255,0.28)');
  sheenGrad.addColorStop(0.42, 'rgba(255,255,255,0.05)');
  sheenGrad.addColorStop(0.76, 'rgba(255,255,255,0.16)');
  sheenGrad.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = sheenGrad;
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 3 * s, -h / 2 + 3 * s, w - 6 * s, h * 0.42, r * 0.7);
  ctx.fill();

  // Crisp subtle lacquer outline edge
  ctx.strokeStyle = 'rgba(255, 248, 236, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, r);
  ctx.stroke();

  // Center bore rim when peg pierces cleanly or visible empty hole while flying!
  if (!showPegThrough) {
    ctx.fillStyle = 'rgba(18, 13, 10, 0.52)';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.34, pegRadius * 1.15, 3.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(218, 178, 108, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.44, pegRadius * 1.18, 3.2 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawClackRings(s) {
  for (const ring of sim.clackRings) {
    const t = ring.life / ring.maxLife;
    const rx = lerp(34 * s, 118 * s, t);
    const ry = lerp(8 * s, 26 * s, t);
    ctx.save();
    ctx.globalAlpha = (1 - t) * (ring.isWarn ? 0.9 : 0.75);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = (ring.isWarn ? 2.6 : 2.2) * (1 - t * 0.6);
    ctx.beginPath();
    ctx.ellipse(ring.x, ring.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawDropGuides(layout) {
  if (!sim.dragging || sim.dragDisk === null) return;
  const { plinthY, pegHeight, pegXs, s } = layout;
  const topY = plinthY - pegHeight;

  if (!sim.magnetSeated) {
    // Vertical brass drop alignment guideline under floating disk
    ctx.save();
    ctx.strokeStyle = 'rgba(212, 173, 100, 0.4)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4 * s, 5 * s]);
    ctx.beginPath();
    ctx.moveTo(sim.dragX, sim.dragY + 22 * s);
    ctx.lineTo(sim.dragX, plinthY - 4 * s);
    ctx.stroke();
    ctx.restore();

    // Soft offset shadow cast directly on walnut plinth beneath floating disk
    const st = DISK_STYLES[sim.dragDisk];
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(sim.dragX, plinthY - 4 * s, st.width * s * 0.48, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Highlight valid target peg tips subtly
  for (let i = 0; i < 3; i++) {
    if (i === sim.originPeg) continue;
    const ok = canPlace(sim.dragDisk, i);
    ctx.save();
    ctx.strokeStyle = ok ? 'rgba(212, 173, 100, 0.55)' : 'rgba(255, 110, 82, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(pegXs[i], topY, 20 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function updateTelemetry() {
  stateLabel.textContent = sim.statusText;
  stateLabel.classList.toggle('warn', sim.statusWarn);
  const counts = sim.pegs.map((p, idx) => (sim.dragging && sim.magnetSeated && sim.magnetPeg === idx ? p.length + 1 : p.length));
  if (sim.dragging && !sim.magnetSeated) {
    stackLabel.textContent = `${counts[0]} \u00B7 \u2191 \u00B7 ${counts[2]}`;
  } else {
    stackLabel.textContent = `${counts[0]} \u00B7 ${counts[1]} \u00B7 ${counts[2]}`;
  }
  const shownMoves = sim.dragging && sim.magnetSeated ? sim.moves + 1 : sim.moves;
  movesLabel.textContent = `${String(shownMoves).padStart(2, '0')} / 31`;
  hintLabel.textContent = sim.hintText;
}

function render() {
  const layout = getLayout();
  const { width, height } = sim;
  const { cx, plinthY, pegHeight, pegRadius, pegXs, s } = layout;
  const pegTopY = plinthY - pegHeight;

  // Gallery studio backdrop with warm overhead spotlight cone
  const bg = ctx.createRadialGradient(cx, height * 0.42, 40 * s, cx, height * 0.48, Math.max(width, height) * 0.72);
  bg.addColorStop(0, '#2c251f');
  bg.addColorStop(0.55, '#1a1613');
  bg.addColorStop(1, '#100d0b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Faint architectural wainscoting line behind plinth
  ctx.strokeStyle = 'rgba(212, 173, 100, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, plinthY - 12 * s);
  ctx.lineTo(width, plinthY - 12 * s);
  ctx.stroke();

  // Back brass peg shafts
  for (let i = 0; i < 3; i++) {
    const shake = sim.refusalPeg === i && sim.refusalTimer > 0 ? Math.sin(sim.refusalTimer * 48) * 6 * s : 0;
    const isMag = sim.dragging && sim.magnetSeated && sim.magnetPeg === i;
    drawBrassPeg(pegXs[i] + shake, plinthY, pegTopY, pegRadius, isMag ? 0.85 : 0, s);
  }

  // Walnut plinth & emerald felt collars
  drawWalnutPlinth(layout);

  // Drop alignment guides when dragging
  drawDropGuides(layout);

  // Draw seated disks per peg from bottom to top
  for (let p = 0; p < 3; p++) {
    const stack = sim.pegs[p];
    for (let j = 0; j < stack.length; j++) {
      const diskId = stack[j];
      const yOffset = sim.diskAnimY[diskId] || 0;
      const dy = diskSeatY(p, j, layout) + yOffset;
      drawDisk(diskId, pegXs[p], dy, layout, 0, true, false);
    }

    // Re-draw exposed upper brass shaft cleanly above highest seated disk
    const topDiskCount = sim.dragging && sim.magnetSeated && sim.magnetPeg === p ? stack.length + 1 : stack.length;
    const shaftBottom = plinthY - topDiskCount * (layout.diskH - 3 * s) - 2 * s;
    if (shaftBottom > pegTopY + 4 * s) {
      drawBrassPeg(pegXs[p], shaftBottom, pegTopY, pegRadius, 0, s);
    }
  }

  // Draw active dragged disk (either seated magnetically onto target peg OR soaring high in flight!)
  if (sim.dragging && sim.dragDisk !== null) {
    if (sim.magnetSeated && sim.magnetPeg !== -1) {
      const seatY = diskSeatY(sim.magnetPeg, sim.pegs[sim.magnetPeg].length, layout);
      drawDisk(sim.dragDisk, pegXs[sim.magnetPeg], seatY, layout, 0, true, false);
      // Re-draw brass shaft rising through seated disk hole
      drawBrassPeg(pegXs[sim.magnetPeg], seatY - layout.diskH * 0.42, pegTopY, pegRadius, 0.7, s);
    } else {
      drawDisk(sim.dragDisk, sim.dragX, sim.dragY, layout, sim.tilt, false, true);
    }
  }

  // Subtle felt-clack concentric rings
  drawClackRings(s);

  updateTelemetry();
}

function tick(_, dtMs) {
  const dt = Math.min(dtMs || 16.67, 50) / 1000;

  // Smooth velocity-linked flight tilt
  const targetTilt = sim.dragging && !sim.magnetSeated ? clamp(sim.dragVx * 0.0085, -0.14, 0.14) : 0;
  sim.tilt = lerp(sim.tilt, targetTilt, REDUCED ? 1 : 0.22);
  sim.dragVx *= 0.85;

  // Spring drop offsets
  for (const key of Object.keys(sim.diskAnimY)) {
    sim.diskAnimY[key] *= REDUCED ? 0 : 0.76;
    if (Math.abs(sim.diskAnimY[key]) < 0.4) delete sim.diskAnimY[key];
  }

  // Refusal tremor decay
  if (sim.refusalTimer > 0) {
    sim.refusalTimer = Math.max(0, sim.refusalTimer - dt);
    if (sim.refusalTimer === 0) sim.refusalPeg = -1;
  }

  // Clack ring expansion — keep visible generously so mid/seated states read clearly!
  for (let i = sim.clackRings.length - 1; i >= 0; i--) {
    const r = sim.clackRings[i];
    // Hold fresh ring alive gently while pointer stays magnetically docked so frame 2 shows crisp clack ring
    const rate = sim.magnetSeated && r.life > 0.28 && !r.isWarn ? 0.12 : 1.0;
    r.life += dt * rate;
    if (r.life >= r.maxLife) sim.clackRings.splice(i, 1);
  }

  render();
}

topDiskHit.addEventListener('pointerdown', handlePointerDown);
stage.addEventListener('pointerdown', handlePointerDown);
window.addEventListener('pointermove', handlePointerMove);
window.addEventListener('pointerup', handlePointerUp);
window.addEventListener('pointercancel', handlePointerUp);

resetBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  resetPuzzle();
});

window.addEventListener('resize', resize);

walnutPatternCanvas = buildWalnutCanvas();
resize();
render();
gsap.ticker.add(tick);
