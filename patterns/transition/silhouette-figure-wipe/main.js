/**
 * Silhouette figure wipe. A cyclist drawn in ink crosses the frame from the left; the next
 * page is revealed only where he has passed, the wipe's edge feathering a step behind his
 * rear wheel. The whole pass is a pure function of the time since the click, so it can run
 * forward, finish, and ride back without leaking state.
 */

// --- Tunables --------------------------------------------------------------------------------
const ROLL_START = 200; // ms after the click before the cyclist pushes off
const ROLL_END = 2400; // ms when he is clear of the right edge (about 2.05 s after the click his rear wheel is still crossing it)
const EASE_POWER = 1.25; // roll ease exponent; above 1 he winds up, then holds a pace
const FEATHER = 140; // px of soft edge that trails the figure
const CATCH_UP = 2.6; // how fast the soft edge swings forward onto the rear wheel
const IDLE_CX = 205; // rear-hub x while waiting, in px of a 1280 frame
const EXIT_CX = 1450; // rear-hub x once he has left the frame
const FIGURE_SHARE = 0.6; // cyclist height as a share of the viewport height
const ROAD_SHARE = 0.955; // the road line, as a share of the viewport height
const COPY_OUT = [280, 600]; // ms window in which the old copy steps aside
const COPY_IN = { head: [840, 1020], lede: [920, 1100], link: [1000, 1180] };
const INK = '#1c150c';
// ----------------------------------------------------------------------------------------------

const nextView = document.querySelector('.view-next');
const fx = document.querySelector('[data-fx]');
const ctx = fx.getContext('2d');
const oldCopy = document.querySelector('.view-old .copy');
const newHead = document.querySelector('.view-next .copy h1');
const newLede = document.querySelector('.view-next .lede');
const newLink = document.querySelector('.view-next .home-link');

const REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const clampNum = (v, a, b) => Math.min(b, Math.max(a, v));
const win = (t, a, b) => clamp01((t - a) / (b - a));
const easeOut = (u) => 1 - (1 - u) ** 3;

let W = 1;
let H = 1;
let S = 1;
let hubY = 0;
let roadY = 0;
let dpr = 1;
const run = { mode: 'idle', at: 0 }; // idle | fwd | done | rev
const bike = { cx: 0, v: 0, theta: 0.65, phi: 0.9, prev: 0 };
let lastCx = 0;

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  fx.width = Math.round(W * dpr);
  fx.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  roadY = H * ROAD_SHARE;
  S = Math.max(0.5, (FIGURE_SHARE * H) / 367.5); // local figure: head -245 … ground +122.5
  hubY = roadY - 122.5 * S;
  if (run.mode === 'idle') {
    bike.cx = IDLE_CX * (W / 1280);
    lastCx = bike.cx;
  }
}

function setMask(edge, reverse) {
  const g = reverse
    ? `linear-gradient(90deg, #000 ${edge}px, transparent ${edge + FEATHER}px)`
    : `linear-gradient(90deg, #000 ${edge - FEATHER}px, transparent ${edge}px)`;
  nextView.style.webkitMaskImage = g;
  nextView.style.maskImage = g;
}

function rollP(t) {
  if (t <= ROLL_START) return 0;
  return clamp01((t - ROLL_START) / (ROLL_END - ROLL_START)) ** EASE_POWER;
}

// The leg is a rigid two-bar linkage: hip pinned at the saddle, foot on the pedal, and the
// knee goes where those two fixed lengths put it — it never stretches.
function kneeTo(hip, pedal, l1, l2) {
  let dx = pedal.x - hip.x;
  let dy = pedal.y - hip.y;
  let d = Math.hypot(dx, dy);
  const reach = l1 + l2 - 2;
  if (d > reach) {
    dx *= reach / d;
    dy *= reach / d;
    d = reach;
  }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const ux = dx / d;
  const uy = dy / d;
  const k1 = { x: hip.x + ux * a + uy * h, y: hip.y + uy * a - ux * h };
  const k2 = { x: hip.x + ux * a - uy * h, y: hip.y + uy * a + ux * h };
  return {
    knee: k1.x >= k2.x ? k1 : k2, // the knee bends forward, along the chain
    foot: { x: hip.x + dx, y: hip.y + dy },
  };
}

function wheel(x) {
  ctx.save();
  ctx.translate(x, 0);
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 99, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = bike.theta + (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 96, Math.sin(a) * 96);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBike(cx, dir) {
  ctx.save();
  ctx.translate(cx, hubY);
  ctx.scale(dir * S, S);
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  wheel(0);
  wheel(262);
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(26, -104);
  ctx.lineTo(102, 40);
  ctx.lineTo(202, -50);
  ctx.lineTo(212, -86);
  ctx.moveTo(26, -104);
  ctx.lineTo(212, -86);
  ctx.moveTo(0, 0);
  ctx.lineTo(102, 40);
  ctx.moveTo(0, 0);
  ctx.lineTo(26, -104);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(212, -86);
  ctx.lineTo(262, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(212, -86);
  ctx.bezierCurveTo(206, -102, 198, -108, 188, -110);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(188, -110, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(4, -118);
  ctx.lineTo(46, -118);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(102, 40, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(102, 10);
  ctx.moveTo(0, 13);
  ctx.lineTo(102, 70);
  ctx.stroke();
  const p1 = { x: 102 + 47 * Math.cos(bike.phi), y: 40 + 47 * Math.sin(bike.phi) };
  const p2 = { x: 102 - 47 * Math.cos(bike.phi), y: 40 - 47 * Math.sin(bike.phi) };
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(102, 40);
  ctx.lineTo(p1.x, p1.y);
  ctx.moveTo(102, 40);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(p1.x - 12, p1.y);
  ctx.lineTo(p1.x + 12, p1.y);
  ctx.moveTo(p2.x - 12, p2.y);
  ctx.lineTo(p2.x + 12, p2.y);
  ctx.stroke();
  const hip = { x: 24, y: -114 };
  const leg1 = kneeTo(hip, p1, 106, 112);
  const leg2 = kneeTo(hip, p2, 106, 112);
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(leg1.knee.x, leg1.knee.y);
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(leg2.knee.x, leg2.knee.y);
  ctx.stroke();
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(leg1.knee.x, leg1.knee.y);
  ctx.lineTo(leg1.foot.x, leg1.foot.y);
  ctx.moveTo(leg2.knee.x, leg2.knee.y);
  ctx.lineTo(leg2.foot.x, leg2.foot.y);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(leg1.foot.x, leg1.foot.y);
  ctx.lineTo(leg1.foot.x + 15, leg1.foot.y);
  ctx.moveTo(leg2.foot.x, leg2.foot.y);
  ctx.lineTo(leg2.foot.x + 15, leg2.foot.y);
  ctx.stroke();
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(24, -114);
  ctx.lineTo(128, -198);
  ctx.stroke();
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(128, -198);
  ctx.lineTo(188, -110);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(156, -222, 23, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(156, -243);
  ctx.lineTo(186, -234);
  ctx.stroke();
  ctx.restore();
}

function drawScene(cx, dir) {
  ctx.clearRect(0, 0, W, H);
  if (Math.abs(bike.v) > 90 && run.mode !== 'idle') {
    const rearX = cx - dir * 122.5 * S;
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = Math.min(0.75, Math.abs(bike.v) / 900) * (1 - i * 0.28);
      const y = roadY - 150 + i * 54;
      ctx.beginPath();
      ctx.moveTo(rearX - dir * (22 + i * 32), y);
      ctx.lineTo(rearX - dir * (66 + i * 32), y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  drawBike(cx, dir);
}

function setCopyFwd(t) {
  oldCopy.style.opacity = String(1 - win(t, COPY_OUT[0], COPY_OUT[1]));
  const piece = (el, a, b) => {
    const k = win(t, a, b);
    el.style.opacity = String(k);
    el.style.transform = `translateY(${(1 - easeOut(k)) * 16}px)`;
  };
  piece(newHead, COPY_IN.head[0], COPY_IN.head[1]);
  piece(newLede, COPY_IN.lede[0], COPY_IN.lede[1]);
  piece(newLink, COPY_IN.link[0], COPY_IN.link[1]);
}

function frame(now) {
  const dt = clampNum((now - bike.prev) / 1000, 0.001, 0.05);
  bike.prev = now;
  const t = run.mode === 'fwd' || run.mode === 'done' ? now - run.at : -1;
  const rt = run.mode === 'rev' ? now - run.at : -1;
  let cxU;
  if (run.mode === 'fwd') cxU = IDLE_CX + (EXIT_CX - IDLE_CX) * rollP(t);
  else if (run.mode === 'done') cxU = EXIT_CX;
  else if (run.mode === 'rev') cxU = 1560 - 1900 * clamp01((rt - 140) / 1700);
  else cxU = IDLE_CX;
  const cx = cxU * (W / 1280);
  const dir = run.mode === 'rev' ? -1 : 1;
  bike.v = (cx - lastCx) / dt;
  lastCx = cx;
  const dTh = (bike.v * dt) / (118 * S);
  bike.theta += dTh;
  bike.phi += dTh * 2.3;

  if (run.mode === 'fwd') {
    const edge = Math.min(cx - 122.5 * S - 26, -200 + CATCH_UP * (cx - IDLE_CX * (W / 1280)));
    setMask(edge, false);
    setCopyFwd(t);
    if (t >= ROLL_END) {
      run.mode = 'done';
      setMask(W + FEATHER + 240, false);
    }
  } else if (run.mode === 'done') {
    setMask(W + FEATHER + 240, false);
  } else if (run.mode === 'rev') {
    const edgeR = cx + 122.5 * S + 26;
    setMask(edgeR, true);
    const keep = clamp01((edgeR - 260) / 380);
    newHead.style.opacity = String(keep);
    newLede.style.opacity = String(keep);
    newLink.style.opacity = String(keep);
    oldCopy.style.opacity = String(clamp01((620 - edgeR) / 360));
    if (rt >= 1900) {
      run.mode = 'idle';
      nextView.style.visibility = 'hidden';
      bike.theta = 0.65;
      bike.phi = 0.9;
      setMask(-200 - FEATHER, false);
      oldCopy.style.opacity = '1';
    }
  } else {
    setMask(-200 - FEATHER, false); // fully closed while idle
  }
  drawScene(cx, dir);
  requestAnimationFrame(frame);
}

document.querySelector('.ride-btn').addEventListener('click', () => {
  if (run.mode !== 'idle') return;
  if (REDUCE) {
    run.mode = 'done';
    run.at = performance.now();
    bike.cx = EXIT_CX * (W / 1280);
    lastCx = bike.cx;
    nextView.style.visibility = 'visible';
    setMask(W + FEATHER + 240, false);
    oldCopy.style.opacity = '0';
    newHead.style.opacity = '1';
    newLede.style.opacity = '1';
    newLink.style.opacity = '1';
    return;
  }
  run.mode = 'fwd';
  run.at = performance.now();
  nextView.style.visibility = 'visible';
});

document.querySelector('.home-link').addEventListener('click', () => {
  if (run.mode !== 'done') return;
  if (REDUCE) {
    run.mode = 'idle';
    bike.cx = IDLE_CX * (W / 1280);
    lastCx = bike.cx;
    nextView.style.visibility = 'hidden';
    setMask(-200 - FEATHER, false);
    oldCopy.style.opacity = '1';
    return;
  }
  run.mode = 'rev';
  run.at = performance.now();
});

window.addEventListener('resize', layout);
layout();
bike.prev = performance.now();
requestAnimationFrame(frame);
