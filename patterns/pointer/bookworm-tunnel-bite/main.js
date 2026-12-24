const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('.stage');
const statusText = document.getElementById('statusText');
const rebindBtn = document.getElementById('rebindBtn');

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR_CAP = 1.5;

const TUNNEL_WIDTH = 34;
const CHOMP_DELAY = 1.38; // seconds of tunneling before the big page chomp & crumb fall
const CRUMB_GRAVITY = 380;

let W = 1280;
let H = 720;
let dpr = 1;

// Offscreen canvases for crisp persistent cutaway pages & dark interior cavity
const pagesCanvas = document.createElement('canvas');
const rimCanvas = document.createElement('canvas');
const cavityCanvas = document.createElement('canvas');

function bookRect() {
  const bw = Math.min(920, W * 0.74);
  const bh = Math.min(315, H * 0.45);
  return {
    x: (W - bw) * 0.5,
    y: H * 0.295,
    w: bw,
    h: bh,
  };
}

let time = 0;
let lastTs = 0;
let demoPhase = 'intact'; // 'intact' | 'tunnel' | 'chomp' | 'free'
let demoElapsed = 0;
let pointer = { x: 0.84, y: 0.46, active: false };
let tunnelLength = 0;
let bitesTaken = 0;
let fontReady = false;

// Worm articulated segments
const SEG_COUNT = 8;
let segs = [];
let wormAngle = Math.PI;
let mouthOpen = 0;

let crumbs = [];
let lastTunnelPt = null;
let tunnelRuns = [];
let bites = [];

function initWormAtEdge() {
  const b = bookRect();
  const sx = b.x + b.w - 18;
  const sy = b.y + b.h * 0.44;
  segs = [];
  for (let i = 0; i < SEG_COUNT; i++) {
    segs.push({ x: sx + i * 16, y: sy });
  }
  wormAngle = Math.PI;
  mouthOpen = 0.08;
  lastTunnelPt = null;
}

function drawPrintedPagesSurface() {
  const b = bookRect();
  for (const c of [pagesCanvas, rimCanvas, cavityCanvas]) {
    c.width = Math.max(1, Math.round(W * dpr));
    c.height = Math.max(1, Math.round(H * dpr));
  }

  // 1. Cavity layer (what shows through carved tunnels & chomps)
  const cv = cavityCanvas.getContext('2d');
  cv.setTransform(dpr, 0, 0, dpr, 0, 0);
  cv.clearRect(0, 0, W, H);
  const cavGrad = cv.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  cavGrad.addColorStop(0, '#1e1510');
  cavGrad.addColorStop(0.5, '#160f0b');
  cavGrad.addColorStop(1, '#261a12');
  cv.fillStyle = cavGrad;
  cv.fillRect(b.x, b.y, b.w, b.h);
  // Subtle receding dark stepped sheet striations inside the hollow
  for (let y = b.y + 8; y < b.y + b.h - 4; y += 9) {
    cv.fillStyle = y % 18 === 0 ? 'rgba(92, 68, 48, 0.24)' : 'rgba(10, 7, 5, 0.35)';
    cv.fillRect(b.x, y, b.w, 2);
  }

  // 2. Clear torn-edge bevel rim mask
  const rm = rimCanvas.getContext('2d');
  rm.setTransform(dpr, 0, 0, dpr, 0, 0);
  rm.clearRect(0, 0, W, H);

  // 3. Intact cream printed pages stack
  const p = pagesCanvas.getContext('2d');
  p.setTransform(dpr, 0, 0, dpr, 0, 0);
  p.clearRect(0, 0, W, H);

  // Base warm rag paper block
  const pg = p.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  pg.addColorStop(0, '#f7efe0');
  pg.addColorStop(0.45, '#efe2c7');
  pg.addColorStop(1, '#e1cfa9');
  p.fillStyle = pg;
  p.beginPath();
  p.roundRect(b.x, b.y, b.w, b.h, [4, 6, 4, 4]);
  p.fill();

  // Horizontal individual sheet strata (32 visible cream pages)
  const sheets = 32;
  const sh = b.h / sheets;
  for (let i = 0; i < sheets; i++) {
    const sy = b.y + i * sh;
    p.fillStyle = i % 3 === 0 ? 'rgba(255, 250, 238, 0.55)' : i % 2 === 0 ? 'rgba(182, 152, 110, 0.14)' : 'rgba(155, 128, 92, 0.22)';
    p.fillRect(b.x + 2, sy, b.w - 4, Math.max(1.5, sh * 0.42));
    p.fillStyle = 'rgba(130, 102, 68, 0.26)';
    p.fillRect(b.x + 1, sy + sh - 1, b.w - 2, 1);
  }

  // Printed serif editorial typography across the cutaway front face (gives rich "printed pages" character!)
  p.save();
  p.beginPath();
  p.roundRect(b.x + 16, b.y + 12, b.w - 32, b.h - 24, 3);
  p.clip();

  // Light parchment page vignette over the face
  const face = p.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
  face.addColorStop(0, 'rgba(248, 240, 224, 0.88)');
  face.addColorStop(0.5, 'rgba(244, 233, 210, 0.84)');
  face.addColorStop(1, 'rgba(232, 216, 186, 0.86)');
  p.fillStyle = face;
  p.fillRect(b.x + 34, b.y + 14, b.w - 64, b.h - 28);

  // Subtle folded signature hairline in the middle
  const midX = b.x + b.w * 0.5;
  p.strokeStyle = 'rgba(145, 116, 80, 0.35)';
  p.lineWidth = 1.5;
  p.beginPath();
  p.moveTo(midX, b.y + 12);
  p.lineTo(midX, b.y + b.h - 12);
  p.stroke();

  // Running header rules
  p.strokeStyle = 'rgba(92, 68, 46, 0.35)';
  p.lineWidth = 1;
  p.beginPath();
  p.moveTo(b.x + 56, b.y + 38);
  p.lineTo(midX - 28, b.y + 38);
  p.moveTo(midX + 28, b.y + 38);
  p.lineTo(b.x + b.w - 56, b.y + 38);
  p.stroke();

  p.fillStyle = 'rgba(72, 54, 38, 0.72)';
  p.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  p.fillText('CHAPTER IV · ON PAPER & INSECTS', b.x + 56, b.y + 31);
  p.fillText('FOLIO 142', b.x + b.w - 112, b.y + 31);

  // Left page drop cap & serif prose lines
  p.fillStyle = '#5c2228';
  p.font = '700 54px "Lora Var", Georgia, serif';
  p.fillText('T', b.x + 56, b.y + 92);

  const linesLeft = [
    'he linen rag folded into signatures',
    'waits quietly beneath the press, each',
    'damp leaf carrying its impression of',
    'ink, lampblack, and cold iron type.',
    'Along the fore-edge where warm light',
    'strikes the stacked quires, thirty-two',
    'creamy strata catch the afternoon air.',
    'A soft tremor wakes inside the margin:',
    'cellulose sweet as cedar dust draws a',
    'hungry pilgrim through the quiet dark.',
    'Every curved corridor slices cleanly',
    'across footnotes, colophons, and rules.',
  ];
  const linesRight = [
    'Where the gallery turns south, curled',
    'shavings gather in the gutter shadow.',
    'Scholars call this delicate tracery a',
    'worm-track, mapping appetite in ivory',
    'negative space across three centuries.',
    'A sudden jaw-snap along the upper edge',
    'lifts a crisp crescent from the folio,',
    'scattering tiny commas of cotton rag',
    'down onto the baize binder’s bench.',
    'Rebind the stack to begin anew, or',
    'steer the pink burrower deeper into',
    'the uncut center of the printed block.',
  ];

  p.fillStyle = 'rgba(46, 36, 26, 0.8)';
  p.font = '400 13.5px "Lora Var", Georgia, serif';
  linesLeft.forEach((txt, i) => {
    const indent = i < 3 ? 44 : 0;
    p.fillText(txt, b.x + 56 + indent, b.y + 62 + i * 19.5);
  });
  linesRight.forEach((txt, i) => {
    p.fillText(txt, midX + 30, b.y + 62 + i * 19.5);
  });

  // Decorative woodcut diamond rule at footer
  p.fillStyle = 'rgba(110, 82, 54, 0.45)';
  p.fillRect(b.x + 56, b.y + b.h - 32, midX - b.x - 84, 1);
  p.fillRect(midX + 30, b.y + b.h - 32, b.x + b.w - 86 - midX, 1);

  p.restore();

  // Left spine binding ribbon ticks
  p.fillStyle = '#6c242c';
  p.fillRect(b.x, b.y, 18, b.h);
  p.fillStyle = '#d9b56c';
  for (let i = 1; i <= 4; i++) {
    const ry = b.y + (b.h / 5) * i;
    p.fillRect(b.x + 1, ry - 2, 16, 4);
  }
  // Subtle right fore-edge thickness line
  p.strokeStyle = 'rgba(112, 86, 56, 0.48)';
  p.lineWidth = 1.6;
  p.beginPath();
  p.roundRect(b.x, b.y, b.w, b.h, [4, 6, 4, 4]);
  p.stroke();
}

function rebuildCarveMasks() {
  const p = pagesCanvas.getContext('2d');
  const rm = rimCanvas.getContext('2d');

  // Re-clear rim canvas and stroke outer torn fiber bevels FIRST for every tunnel & bite
  rm.save();
  rm.setTransform(dpr, 0, 0, dpr, 0, 0);
  rm.clearRect(0, 0, W, H);
  rm.globalCompositeOperation = 'source-over';
  rm.lineCap = 'round';
  rm.lineJoin = 'round';

  for (const run of tunnelRuns) {
    if (run.length < 2) continue;
    rm.beginPath();
    run.forEach(([x, y], i) => (i === 0 ? rm.moveTo(x, y) : rm.lineTo(x, y)));
    rm.strokeStyle = '#c4a472';
    rm.lineWidth = TUNNEL_WIDTH + 12;
    rm.stroke();
    rm.strokeStyle = '#faf2e2';
    rm.lineWidth = TUNNEL_WIDTH + 5;
    rm.stroke();
  }
  for (const lobes of bites) {
    rm.beginPath();
    lobes.forEach(([x, y], i) => (i === 0 ? rm.moveTo(x, y) : rm.lineTo(x, y)));
    rm.closePath();
    rm.strokeStyle = '#c4a472';
    rm.lineWidth = 14;
    rm.stroke();
    rm.strokeStyle = '#fbf4e6';
    rm.lineWidth = 7;
    rm.stroke();
  }
  rm.restore();

  // Now punch ALL tunnels & bites cleanly out of BOTH rimCanvas and pagesCanvas in one pass — zero zebra stripes!
  for (const targetCtx of [rm, p]) {
    targetCtx.save();
    targetCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    targetCtx.globalCompositeOperation = 'destination-out';
    targetCtx.lineCap = 'round';
    targetCtx.lineJoin = 'round';
    for (const run of tunnelRuns) {
      if (run.length < 2) continue;
      targetCtx.beginPath();
      run.forEach(([x, y], i) => (i === 0 ? targetCtx.moveTo(x, y) : targetCtx.lineTo(x, y)));
      targetCtx.lineWidth = TUNNEL_WIDTH;
      targetCtx.stroke();
    }
    for (const lobes of bites) {
      targetCtx.beginPath();
      lobes.forEach(([x, y], i) => (i === 0 ? targetCtx.moveTo(x, y) : targetCtx.lineTo(x, y)));
      targetCtx.closePath();
      targetCtx.fill();
    }
    targetCtx.restore();
  }
}

function carveTunnelPoint(x, y) {
  const b = bookRect();
  if (x < b.x + 26 || x > b.x + b.w + 16 || y < b.y + 12 || y > b.y + b.h - 12) return;

  if (!lastTunnelPt || Math.hypot(x - lastTunnelPt.x, y - lastTunnelPt.y) > 48) {
    tunnelRuns.push([[x, y]]);
  } else {
    const segDist = Math.hypot(x - lastTunnelPt.x, y - lastTunnelPt.y);
    if (segDist < 3) return;
    tunnelRuns[tunnelRuns.length - 1].push([x, y]);
    tunnelLength += segDist / 26;
  }
  lastTunnelPt = { x, y };
  rebuildCarveMasks();
}

function chompBite(cx, cy, biteRadius = 82) {
  const b = bookRect();

  // Construct a jagged tooth-marked ragged crescent bite polygon
  const lobes = [];
  const count = 18;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const dent = (i % 2 === 0 ? 1.0 : 0.84) + Math.sin(i * 2.1 + bitesTaken) * 0.06;
    lobes.push([cx + Math.cos(a) * biteRadius * dent, cy + Math.sin(a) * biteRadius * dent * 0.82]);
  }
  bites.push(lobes);
  rebuildCarveMasks();

  // Spawn an unmistakable cascade of fluttering cream paper crumbs falling across & BELOW the book stack
  const numCrumbs = 48;
  for (let i = 0; i < numCrumbs; i++) {
    const kind = i % 5 === 0 ? 'strip' : i % 4 === 0 ? 'curl' : 'flake';
    const spreadX = (Math.random() - 0.5) * biteRadius * 1.9;
    const dropBand = i < 24 ? b.y + b.h + 18 + Math.random() * 115 : cy + 40 + Math.random() * 210;
    crumbs.push({
      x: cx + spreadX,
      y: Math.min(H - 52, dropBand),
      vx: (Math.random() - 0.5) * 120,
      vy: 42 + Math.random() * 98,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 6.5,
      w: kind === 'strip' ? 22 + Math.random() * 20 : 9 + Math.random() * 12,
      h: kind === 'strip' ? 7 + Math.random() * 6 : 8 + Math.random() * 9,
      kind,
      printed: Math.random() < 0.52,
      shade: Math.random() < 0.5 ? '#f8efe0' : '#e6d4b2',
      life: 0,
      maxLife: 4.5 + Math.random() * 2.5,
    });
  }
  bitesTaken++;
  mouthOpen = 1;
}

function drawBookworm() {
  if (!segs.length) return;

  // Soft shadow cast inside tunnel behind worm
  ctx.save();
  ctx.fillStyle = 'rgba(18, 8, 12, 0.34)';
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i];
    const r = i === 0 ? 17 : Math.max(9.5, 16 - i * 0.9);
    ctx.beginPath();
    ctx.ellipse(s.x + 2, s.y + 6, r * 1.05, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Draw segmented body tail → head
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i];
    const isHead = i === 0;
    const r = isHead ? 18.5 : Math.max(10, 17 - i * 0.95);
    const wiggle = REDUCED ? 0 : Math.sin(time * 9 + i * 0.85) * 1.2;

    const g = ctx.createRadialGradient(s.x - r * 0.3, s.y - r * 0.35 + wiggle, 2, s.x, s.y + wiggle, r * 1.15);
    g.addColorStop(0, '#ffd4e3');
    g.addColorStop(0.45, '#f282a8');
    g.addColorStop(0.88, '#c94f7b');
    g.addColorStop(1, '#8c2a50');

    ctx.save();
    ctx.translate(s.x, s.y + wiggle);
    ctx.fillStyle = g;
    ctx.strokeStyle = '#732040';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.08, r * 0.94, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute soft specular highlight crescent on each segment
    ctx.fillStyle = 'rgba(255, 240, 245, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.25, -r * 0.35, r * 0.4, r * 0.2, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Little segment crease ring
    if (!isHead) {
      ctx.strokeStyle = 'rgba(130, 32, 68, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0.4, Math.PI - 0.4);
      ctx.stroke();
    }

    if (isHead) {
      ctx.rotate(wormAngle);
      // Tiny antennae
      ctx.strokeStyle = '#9e355c';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(7, -12);
      ctx.quadraticCurveTo(16, -21, 22, -18);
      ctx.moveTo(7, 12);
      ctx.quadraticCurveTo(16, 21, 22, 18);
      ctx.stroke();
      ctx.fillStyle = '#ffd1e0';
      ctx.beginPath();
      ctx.arc(22, -18, 2.4, 0, Math.PI * 2);
      ctx.arc(22, 18, 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Glossy dark eyes
      for (const ey of [-6.5, 6.5]) {
        ctx.fillStyle = '#240b16';
        ctx.beginPath();
        ctx.arc(8.5, ey, 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(9.5, ey - 1.1, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Rosy cheeks
      ctx.fillStyle = 'rgba(255, 110, 145, 0.55)';
      ctx.beginPath();
      ctx.arc(3, -10.5, 3, 0, Math.PI * 2);
      ctx.arc(3, 10.5, 3, 0, Math.PI * 2);
      ctx.fill();

      // Open chomping mouth
      if (mouthOpen > 0.05) {
        ctx.fillStyle = '#5c1428';
        ctx.beginPath();
        ctx.ellipse(15.5, 0, 5 + mouthOpen * 5.5, 4 + mouthOpen * 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // Tiny pale tooth notches
        ctx.fillStyle = '#fff5ee';
        ctx.fillRect(14, -3.5 - mouthOpen * 2, 2.5, 2.5);
        ctx.fillRect(14, 1 + mouthOpen * 2, 2.5, 2.5);
      }
    }
    ctx.restore();
  }
}

function updateWormHead(tx, ty, dt, carve = true) {
  const head = segs[0];
  const dx = tx - head.x;
  const dy = ty - head.y;
  const d = Math.hypot(dx, dy);
  if (d > 1) {
    const ease = 1 - Math.exp(-dt * 9.5);
    head.x += dx * ease;
    head.y += dy * ease;
    wormAngle = Math.atan2(dy, dx);
  }
  if (carve) carveTunnelPoint(head.x, head.y);

  // Follow-the-leader articulated body chain
  const spacing = 17;
  for (let i = 1; i < segs.length; i++) {
    const prev = segs[i - 1];
    const curr = segs[i];
    const sx = curr.x - prev.x;
    const sy = curr.y - prev.y;
    const sd = Math.hypot(sx, sy) || 0.001;
    if (sd > spacing) {
      curr.x = prev.x + (sx / sd) * spacing;
      curr.y = prev.y + (sy / sd) * spacing;
    }
  }
}

function runTunnelDemoPath(progress) {
  const b = bookRect();
  // Dramatic winding S-curve across the printed pages from right fore-edge through middle
  const pts = [
    [b.x + b.w - 10, b.y + b.h * 0.44],
    [b.x + b.w * 0.78, b.y + b.h * 0.30],
    [b.x + b.w * 0.62, b.y + b.h * 0.66],
    [b.x + b.w * 0.43, b.y + b.h * 0.35],
    [b.x + b.w * 0.25, b.y + b.h * 0.62],
  ];
  const totalSegs = pts.length - 1;
  const scaled = Math.min(totalSegs, Math.max(0, progress * totalSegs));
  const idx = Math.min(totalSegs - 1, Math.floor(scaled));
  const u = scaled - idx;
  const p0 = pts[idx];
  const p1 = pts[idx + 1];
  return {
    x: p0[0] + (p1[0] - p0[0]) * u,
    y: p0[1] + (p1[1] - p0[1]) * u + Math.sin(progress * Math.PI * 6) * 10,
  };
}

function step(dt) {
  time += dt;
  mouthOpen = Math.max(0.06, mouthOpen - dt * 1.4);

  if (demoPhase === 'tunnel') {
    demoElapsed += dt;
    const u = Math.min(1, demoElapsed / 1.15);
    // Stamp densely along the winding S-curve so it always reads bold and unbroken
    const sample = runTunnelDemoPath(u);
    updateWormHead(sample.x, sample.y, dt * 1.8, true);
    statusText.textContent = `Tunnel ${Math.max(4, Math.round(tunnelLength))} cm · Burrowing`;

    if (demoElapsed >= CHOMP_DELAY) {
      demoPhase = 'chomp';
      const b = bookRect();
      // Single wide ragged page bite cleanly chomped out of the upper-right stack
      const bx = b.x + b.w * 0.68;
      const by = b.y + 44;
      chompBite(bx, by, 108);
      // Pose the worm peeking triumphantly out of the chomped edge
      segs[0].x = bx - 98;
      segs[0].y = by + 40;
      wormAngle = 0.25;
      for (let i = 1; i < segs.length; i++) {
        segs[i].x = segs[i - 1].x - 16;
        segs[i].y = segs[i - 1].y + Math.sin(i * 0.6) * 4;
      }
      statusText.textContent = `Chomped · ${crumbs.length} Crumbs`;
    }
  } else if (demoPhase === 'chomp') {
    demoElapsed += dt;
    // Keep crumbs gently tumbling down across the desk void
    if (crumbs.length < 34 && demoElapsed < 3.6 && Math.random() < dt * 14) {
      const b = bookRect();
      crumbs.push({
        x: b.x + b.w * (0.56 + Math.random() * 0.24),
        y: b.y + 46 + Math.random() * 48,
        vx: (Math.random() - 0.5) * 85,
        vy: 60 + Math.random() * 110,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 6,
        w: 9 + Math.random() * 14,
        h: 6 + Math.random() * 8,
        kind: Math.random() < 0.35 ? 'strip' : 'flake',
        printed: Math.random() < 0.5,
        shade: Math.random() < 0.5 ? '#f7eedc' : '#e4d2b0',
        life: 0,
        maxLife: 4.5,
      });
    }
    if (demoElapsed > 2.9) {
      demoPhase = 'free';
    }
  } else if (demoPhase === 'free' && pointer.active) {
    updateWormHead(pointer.x * W, pointer.y * H, dt, true);
    if (Math.random() < dt * 10 && lastTunnelPt) {
      const b = bookRect();
      if (segs[0].x > b.x + 26 && segs[0].x < b.x + b.w - 18 && segs[0].y > b.y + 12 && segs[0].y < b.y + b.h - 12) {
        crumbs.push({
          x: segs[0].x,
          y: segs[0].y + 8,
          vx: (Math.random() - 0.5) * 65,
          vy: 20 + Math.random() * 55,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 5,
          w: 6 + Math.random() * 6,
          h: 4 + Math.random() * 5,
          kind: 'flake',
          printed: false,
          shade: '#f2e4c8',
          life: 0,
          maxLife: 3.2,
        });
      }
    }
    statusText.textContent = `Tunnel ${Math.max(1, Math.round(tunnelLength))} cm · Bites ${bitesTaken}`;
  }

  // Physics for tumbling paper crumbs
  for (let i = crumbs.length - 1; i >= 0; i--) {
    const c = crumbs[i];
    c.life += dt;
    c.x += c.vx * dt + Math.sin(time * 3.8 + i) * 26 * dt;
    c.y += c.vy * dt;
    c.vy = Math.min(280, c.vy + CRUMB_GRAVITY * dt * 0.65);
    c.vx *= Math.exp(-dt * 1.1);
    c.rot += c.vrot * dt;
    if (c.y > H + 30 || c.life >= c.maxLife) crumbs.splice(i, 1);
  }
}

function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Warm bookbinder's desk surface
  const bg = ctx.createRadialGradient(W * 0.36, H * 0.25, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
  bg.addColorStop(0, '#332a20');
  bg.addColorStop(0.55, '#1f1a15');
  bg.addColorStop(1, '#120f0c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle green-baize desk mat border frame
  ctx.strokeStyle = 'rgba(220, 192, 146, 0.1)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(24, 22, W - 48, H - 44);

  const b = bookRect();

  // Deep ambient shadow cast beneath the heavy book stack
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.ellipse(b.x + b.w * 0.5, b.y + b.h + 24, b.w * 0.52, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Burgundy oxblood hardcover board under the stack
  ctx.fillStyle = '#5c2028';
  ctx.beginPath();
  ctx.roundRect(b.x - 16, b.y + b.h - 4, b.w + 32, 22, [3, 3, 6, 6]);
  ctx.fill();
  ctx.strokeStyle = '#d8b46e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(b.x - 6, b.y + b.h + 7);
  ctx.lineTo(b.x + b.w + 6, b.y + b.h + 7);
  ctx.stroke();

  // Top edge thin cloth board lip behind spine
  ctx.fillStyle = '#47181f';
  ctx.fillRect(b.x - 12, b.y - 11, b.w + 20, 12);
  ctx.fillStyle = '#d4af64';
  ctx.fillRect(b.x - 8, b.y - 7, b.w + 12, 1.5);

  // 1. Dark cavity background (visible inside carved tunnels & chomped bites)
  ctx.drawImage(cavityCanvas, 0, 0, W, H);

  // 2. Raw torn paper rim bevels
  ctx.save();
  ctx.beginPath();
  ctx.rect(b.x, b.y, b.w, b.h);
  ctx.clip();
  ctx.drawImage(rimCanvas, 0, 0, W, H);
  ctx.restore();

  // 3. Intact cream printed pages stack (with tunnels & bites punched out via destination-out!)
  ctx.drawImage(pagesCanvas, 0, 0, W, H);

  // 4. Pink segmented bookworm
  drawBookworm();

  // 5. Tumbling cream paper crumbs, strips & printed scraps
  for (const c of crumbs) {
    const a = Math.min(1, (1 - c.life / c.maxLife) * 1.6);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = a;

    // Slight drop shadow on falling crumbs
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.fillRect(-c.w * 0.5 + 2, -c.h * 0.5 + 3, c.w, c.h);

    ctx.fillStyle = c.shade;
    if (c.kind === 'curl') {
      ctx.beginPath();
      ctx.arc(0, 0, c.w * 0.5, 0, Math.PI * 1.35);
      ctx.lineWidth = 4;
      ctx.strokeStyle = c.shade;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-c.w * 0.5, -c.h * 0.45);
      ctx.lineTo(c.w * 0.48, -c.h * 0.3);
      ctx.lineTo(c.w * 0.52, c.h * 0.46);
      ctx.lineTo(-c.w * 0.4, c.h * 0.52);
      ctx.closePath();
      ctx.fill();
      if (c.printed) {
        ctx.fillStyle = 'rgba(54, 42, 30, 0.65)';
        ctx.fillRect(-c.w * 0.3, -1, c.w * 0.55, 1.5);
      }
    }
    ctx.restore();
  }
}

function resetStack() {
  crumbs = [];
  tunnelRuns = [];
  bites = [];
  tunnelLength = 0;
  bitesTaken = 0;
  demoPhase = 'intact';
  demoElapsed = 0;
  drawPrintedPagesSurface();
  initWormAtEdge();
  statusText.textContent = '32 Pages · Stack Intact';
}

function resize() {
  dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
  W = Math.max(300, window.innerWidth);
  H = Math.max(200, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  resetStack();
}

let lastMoveAt = 0;

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / rect.width;
  const ny = (e.clientY - rect.top) / rect.height;
  const moved = Math.hypot(nx - pointer.x, ny - pointer.y);
  pointer.x = nx;
  pointer.y = ny;
  pointer.active = true;
  if (demoPhase === 'intact' && lastMoveAt > 0 && moved > 0.015 && time - lastMoveAt < 0.25 && tunnelLength < 0.5) {
    // Wait briefly so a synthetic click landing right after pointermove runs the tunnel→chomp sequence
    if (moved > 0.04 && time > 1.8) {
      demoPhase = 'free';
      statusText.textContent = 'Tunneling · Move Pointer';
    }
  }
  lastMoveAt = time;
});

stage.addEventListener('click', (e) => {
  if (e.target === rebindBtn) return;
  if (demoPhase === 'intact' || (demoPhase === 'free' && tunnelLength < 2 && bitesTaken === 0)) {
    // Launch the clean signature tunnel-then-chomp story on first click!
    demoPhase = 'tunnel';
    demoElapsed = 0;
    lastTunnelPt = null;
    statusText.textContent = 'Tunneling · Burrowing';
    return;
  }
  const rect = stage.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  chompBite(x, y, 66);
  updateWormHead(x, y, 0.1, false);
  statusText.textContent = `Chomped · ${crumbs.length} Crumbs`;
});

rebindBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  resetStack();
});

window.addEventListener('resize', resize);

async function boot() {
  try {
    await document.fonts.load('400 14px "Lora Var"');
    await document.fonts.load('700 54px "Lora Var"');
    fontReady = true;
  } catch {
    fontReady = false;
  }
  resize();
  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    step(REDUCED ? dt * 0.35 : dt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
