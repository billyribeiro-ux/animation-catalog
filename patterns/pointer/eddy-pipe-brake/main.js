/**
 * Eddy-pipe brake: a physics-bench demo of Lenz's law.
 *
 * One click fires the release plunger; from then on every drawn thing is a pure function of
 * the time since that click. A steel nut free-falls through the plain tube while eddy
 * currents crawl the neodymium magnet down the copper pipe (a display cutaway keeps the
 * magnet visible). Landing latches a clack or braked stamp, freezes the lane's split timer,
 * and the scene then rests, so any late capture shows the settled end state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DESIGN_W = 1280;
const DESIGN_H = 720;
const RELEASE_X = 838; // plunger centre, design px — also the gate's click point
const RELEASE_Y = 168;
const MAG_X = 720; // copper pipe lane, design px
const NUT_X = 956; // plain tube lane, design px
const MAG_TOP = 206; // magnet top while seated at the rail
const NUT_TOP = 208;
const MAG_H = 34;
const NUT_R = 14;
const PAD_Y = 620; // landing line: top of the felt pads
const MAG_DROP = PAD_Y - (MAG_TOP + MAG_H);
const NUT_DROP = PAD_Y - (NUT_TOP + NUT_R);
const NUT_TIME = 0.32; // seconds the free nut takes to land
const MAGNET_TIME = 1.28; // seconds the eddy-braked magnet takes to land
const MAGNET_CURVE = 1.1; // braking profile exponent (higher = crawls later)
const RING_FADE = 0.3; // seconds a landing ring takes to fade
const CLAMP_SNAP = 0.15; // seconds for the release clamps to snap open
// ----------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const SANS = "'Inter Var', Inter, sans-serif";

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bg = document.createElement('canvas');
const bctx = bg.getContext('2d');
const release = document.querySelector('[data-release]');
const magLed = document.querySelector('[data-mag-led]');
const nutLed = document.querySelector('[data-nut-led]');
const magVal = document.querySelector('[data-mag-val]');
const nutVal = document.querySelector('[data-nut-val]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let u = 1;
let ox = 0;
let oy = 0;
let vw = 1;
let vh = 1;

let started = false;
let t0 = 0;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const designSpace = (c) => c.setTransform(DPR * u, 0, 0, DPR * u, DPR * ox, DPR * oy);
const easeOutBack = (k) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * ((k - 1) ** 3) + c1 * ((k - 1) ** 2);
};
const easeOut = (k) => 1 - (1 - k) ** 3;

function layout() {
  vw = Math.max(320, window.innerWidth);
  vh = Math.max(240, window.innerHeight);
  u = Math.max(0.16, Math.min(1.5, Math.min(vw / DESIGN_W, vh / DESIGN_H)));
  document.documentElement.style.setProperty('--u', u.toFixed(4));
  ox = (vw - DESIGN_W * u) / 2;
  oy = (vh - DESIGN_H * u) / 2;
  canvas.width = Math.round(vw * DPR);
  canvas.height = Math.round(vh * DPR);
  canvas.style.width = vw + 'px';
  canvas.style.height = vh + 'px';
  bg.width = canvas.width;
  bg.height = canvas.height;
  release.style.left = Math.round(ox + (RELEASE_X - 52) * u) + 'px';
  release.style.top = Math.round(oy + (RELEASE_Y - 28) * u) + 'px';
  release.style.width = Math.round(104 * u) + 'px';
  release.style.height = Math.round(56 * u) + 'px';
  placeLed(magLed, 600);
  placeLed(nutLed, 998);
  buildBg();
}

function placeLed(el, x) {
  el.style.left = Math.round(ox + x * u) + 'px';
  el.style.top = Math.round(oy + 672 * u) + 'px';
  el.style.width = Math.round(140 * u) + 'px';
  el.style.height = Math.round(27 * u) + 'px';
}

/* Static bench: paper page, slate panel with its timer mat, rail and posts, the copper pipe
   with its display cutaway and the plain glass tube. */
function buildBg() {
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.fillStyle = '#f2ede3';
  bctx.fillRect(0, 0, bg.width, bg.height);
  designSpace(bctx);

  // soft shadow, then the slate bench panel
  bctx.fillStyle = 'rgba(40, 30, 18, 0.16)';
  bctx.beginPath();
  bctx.roundRect(590, 124, 652, 584, 14);
  bctx.fill();
  bctx.beginPath();
  bctx.roundRect(584, 116, 652, 584, 14);
  bctx.fillStyle = '#454e5d';
  bctx.fill();
  bctx.beginPath();
  bctx.roundRect(584, 672, 652, 28, [0, 0, 14, 14]);
  bctx.fillStyle = '#2e3541';
  bctx.fill();
  bctx.fillStyle = 'rgba(12, 16, 22, 0.55)';
  bctx.fillRect(584, 671, 652, 1.5);
  for (const [bx, by] of [[600, 132], [1220, 132], [600, 686], [1220, 686]]) {
    bctx.beginPath();
    bctx.arc(bx, by, 3.5, 0, TAU);
    bctx.fillStyle = '#c9702f';
    bctx.fill();
    bctx.strokeStyle = '#5a2c10';
    bctx.lineWidth = 1;
    bctx.stroke();
  }
  bctx.font = `600 10px ${SANS}`;
  bctx.textAlign = 'left';
  bctx.textBaseline = 'middle';
  bctx.fillStyle = 'rgba(214, 224, 234, 0.55)';
  bctx.fillText('E D D Y - B R A K E   B E N C H   ·   N O . 7', 640, 134);

  // timer mat
  bctx.beginPath();
  bctx.roundRect(604, 612, 612, 58, 8);
  bctx.fillStyle = '#313845';
  bctx.fill();
  bctx.fillStyle = 'rgba(10, 14, 20, 0.5)';
  bctx.fillRect(608, 612, 604, 2);

  // lane guides on the mat
  bctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  bctx.lineWidth = 1;
  bctx.setLineDash([4, 6]);
  for (const lx of [MAG_X, NUT_X]) {
    bctx.beginPath();
    bctx.moveTo(lx, 240);
    bctx.lineTo(lx, 608);
    bctx.stroke();
  }
  bctx.setLineDash([]);

  // felt landing pads
  for (const lx of [MAG_X, NUT_X]) {
    bctx.beginPath();
    bctx.ellipse(lx, 622, 28, 7, 0, 0, TAU);
    bctx.fillStyle = '#574f46';
    bctx.fill();
    bctx.strokeStyle = '#8a7f6e';
    bctx.lineWidth = 1.2;
    bctx.stroke();
    bctx.beginPath();
    bctx.ellipse(lx, 622, 17, 4, 0, 0, TAU);
    bctx.fillStyle = 'rgba(30, 24, 16, 0.4)';
    bctx.fill();
  }

  // release rail on its two posts
  bctx.fillStyle = '#59626f';
  for (const px of [632, 1172]) {
    bctx.fillRect(px, 184, 16, 428);
    bctx.strokeStyle = '#39414c';
    bctx.lineWidth = 1;
    bctx.strokeRect(px + 0.5, 184.5, 15, 427);
  }
  bctx.fillStyle = '#9aa3ae';
  bctx.fillRect(616, 150, 588, 34);
  bctx.fillStyle = '#bcc4cc';
  bctx.fillRect(616, 150, 588, 8);
  bctx.fillStyle = '#7e8892';
  bctx.fillRect(616, 180, 588, 4);
  bctx.strokeStyle = '#59626f';
  bctx.lineWidth = 1;
  bctx.strokeRect(616.5, 150.5, 587, 33);

  // copper pipe: dark bore and flanged collars; the display cutaway is the open slot
  bctx.fillStyle = '#4f240c';
  bctx.fillRect(692, 190, 56, 424);
  bctx.fillStyle = '#5e2a10';
  bctx.fillRect(706, 190, 28, 424);
  const copper = bctx.createLinearGradient(0, 190, 0, 614);
  copper.addColorStop(0, '#c9702f');
  copper.addColorStop(0.5, '#9a4d1e');
  copper.addColorStop(1, '#d98a3f');
  bctx.fillStyle = copper;
  bctx.fillRect(692, 190, 14, 424);
  bctx.fillRect(734, 190, 14, 424);
  bctx.fillStyle = '#4a220d';
  bctx.fillRect(704, 190, 2, 424);
  bctx.fillRect(734, 190, 2, 424);
  bctx.fillStyle = '#c9702f';
  bctx.fillRect(684, 186, 64, 8);
  bctx.fillRect(684, 610, 22, 8); // bottom collars split open for the slot
  bctx.fillRect(734, 610, 14, 8);
  bctx.fillStyle = '#e8a45e';
  bctx.fillRect(684, 186, 64, 2);
  bctx.fillRect(684, 610, 22, 2);
  bctx.fillRect(734, 610, 14, 2);

  // plain glass tube: open top and bottom
  bctx.fillStyle = 'rgba(190, 205, 215, 0.1)';
  bctx.fillRect(940, 190, 32, 424);
  bctx.fillStyle = 'rgba(158, 172, 184, 0.9)';
  bctx.fillRect(934, 190, 6, 424);
  bctx.fillRect(972, 190, 6, 424);
  bctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  bctx.fillRect(936, 190, 1.5, 424);
  bctx.fillStyle = '#b9c2cb';
  bctx.fillRect(930, 186, 52, 6);
  bctx.fillRect(930, 612, 12, 6); // bottom rim split open for the drop
  bctx.fillRect(970, 612, 12, 6);
  bctx.fillStyle = '#8a939d';
  bctx.fillRect(930, 190, 52, 2);
  bctx.fillRect(930, 610, 52, 2);

  // vignette
  const vig = bctx.createRadialGradient(DESIGN_W / 2, DESIGN_H / 2, 340, DESIGN_W / 2, DESIGN_H / 2, 880);
  vig.addColorStop(0, 'rgba(40, 30, 18, 0)');
  vig.addColorStop(1, 'rgba(40, 30, 18, 0.12)');
  bctx.fillStyle = vig;
  bctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
}

function hexNut(x, y, a) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const ang = a + (i * TAU) / 6;
    const px = x + Math.cos(ang) * NUT_R;
    const py = y + Math.sin(ang) * NUT_R;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#9aa4ae';
  ctx.fill();
  ctx.strokeStyle = '#6d777f';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, TAU);
  ctx.fillStyle = '#454e58';
  ctx.fill();
}

function stamp(x, y, word, at, t) {
  const k = (t - at) / 0.12;
  if (k <= 0) return;
  const s = k >= 1 ? 1 : easeOutBack(clamp01(k));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.1);
  ctx.scale(s, s);
  ctx.globalAlpha = Math.min(1, k * 2.5);
  ctx.fillStyle = '#8a3418';
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? 16 : 7;
    const a = (i / 16) * TAU;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = Math.min(1, k * 2.5);
  ctx.font = `700 13px ${SANS}`;
  ctx.fillStyle = '#8a3418';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(word, x + 23, y + 1);
  ctx.globalAlpha = 1;
}

function landingRing(x, at, t) {
  const k = (t - at) / RING_FADE;
  if (k <= 0 || k >= 1) return;
  ctx.globalAlpha = (1 - k) * 0.85;
  ctx.strokeStyle = '#8a3418';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, 622, 14 + 52 * k, 5 + 19 * k, 0, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/* The big last beat: once both objects are down, the mat stamps the brake delta. */
function brakeBanner(t) {
  const k = (t - MAGNET_TIME) / 0.16;
  if (k <= 0) return;
  const s = k >= 1 ? 1 : easeOutBack(clamp01(k));
  ctx.save();
  ctx.translate(838, 637);
  ctx.scale(s, s);
  ctx.globalAlpha = Math.min(1, k * 2.5);
  ctx.beginPath();
  ctx.roundRect(-72, -19, 144, 38, 4);
  ctx.fillStyle = '#232a33';
  ctx.fill();
  ctx.strokeStyle = '#c9702f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 11px ${SANS}`;
  ctx.fillStyle = '#d9dee6';
  ctx.fillText('E D D Y   B R A K E', 0, -8);
  ctx.font = `700 17px ${SANS}`;
  ctx.fillStyle = '#ffb376';
  ctx.fillText(`+${(MAGNET_TIME - NUT_TIME).toFixed(2)} s`, 0, 9);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function draw(now) {
  const t = started ? Math.max(0, (now - t0) / 1000) : 0;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bg, 0, 0);
  designSpace(ctx);

  const magFall = t > 0 ? Math.min(1, (t / MAGNET_TIME) ** MAGNET_CURVE) : 0;
  const nutFall = t > 0 ? Math.min(1, (t / NUT_TIME) ** 2) : 0;
  const magY = MAG_TOP + MAG_DROP * magFall;
  const nutY = NUT_TOP + NUT_DROP * nutFall;

  // the magnet, visible in the copper pipe's cutaway slot
  ctx.beginPath();
  ctx.roundRect(MAG_X - 11, magY, 22, MAG_H, 2);
  ctx.fillStyle = '#c9ced6';
  ctx.fill();
  ctx.strokeStyle = '#7e8791';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#b6442a';
  ctx.fillRect(MAG_X - 10, magY + 2, 20, 8);
  ctx.fillStyle = '#3a4a5c';
  ctx.fillRect(MAG_X - 10, magY + MAG_H - 10, 20, 8);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fillRect(MAG_X - 6, magY + 2, 2, MAG_H - 4);

  // the nut, spinning as it drops, frozen when seated
  hexNut(NUT_X, nutY + NUT_R, t >= NUT_TIME ? NUT_TIME * 14 : t * 14);

  // release clamps: closed jaws at rest, snapped open for good after the click
  const openK = t > 0 ? easeOut(clamp01(t / CLAMP_SNAP)) : 0;
  const jawA = 0.14 + openK * 0.8;
  for (const lx of [MAG_X, NUT_X]) {
    ctx.fillStyle = '#59626f';
    ctx.beginPath();
    ctx.roundRect(lx - 13, 166, 26, 18, 3);
    ctx.fill();
    ctx.strokeStyle = '#39414c';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = '#c9702f';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(lx + s * 9, 184);
      ctx.lineTo(lx + s * (9 + 16 * Math.sin(jawA)), 184 + 18 * Math.cos(jawA));
      ctx.stroke();
    }
  }

  // eddy currents: dark rings travelling with the magnet while it crawls
  if (magFall > 0 && magFall < 1) {
    const my = magY + MAG_H / 2;
    ctx.strokeStyle = '#3f1d0a';
    ctx.lineWidth = 2;
    for (const [oy2, alpha, rx] of [[12, 0.8, 29], [0, 0.65, 29], [-12, 0.45, 27]]) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.ellipse(MAG_X, my + oy2, rx, 5.5, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  landingRing(NUT_X, NUT_TIME, t);
  landingRing(MAG_X, MAGNET_TIME, t);
  brakeBanner(t);
  stamp(668, 650, 'BRAKED', MAGNET_TIME, t);
  stamp(1000, 650, 'CLACK', NUT_TIME, t);

  // split timers: live until their own object lands, then latched
  const nutStr = Math.min(t, NUT_TIME).toFixed(2);
  const magStr = Math.min(t, MAGNET_TIME).toFixed(2);
  if (nutVal.textContent !== nutStr) nutVal.textContent = nutStr;
  if (magVal.textContent !== magStr) magVal.textContent = magStr;
  nutLed.classList.toggle('done', t >= NUT_TIME);
  magLed.classList.toggle('done', t >= MAGNET_TIME);

  requestAnimationFrame(draw);
}

release.addEventListener('click', () => {
  if (started) return;
  started = true;
  t0 = performance.now();
  release.classList.add('latched');
  release.querySelector('.rlabel').textContent = 'Released';
});

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(draw);
document.fonts.ready.then(buildBg);
