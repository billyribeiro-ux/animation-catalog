/**
 * Lost-wax bronze casting, scrubbed by scroll.
 *
 * A wax figurine on its sprue tree is dipped in the slurry vat coat by coat; the shelled
 * tree stands in the kiln while the wax drains from its cup; a crucible pours bronze into
 * the cup; the shell cracks and falls away in shards, leaving the casting glowing dull
 * red on the sand bed. A chip names the step; every pixel is a pure function of scroll
 * progress, so each stop settles on its beat.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COATS = [0.02, 0.33];     // scroll window of the six dips
const KILN_IN = [0.36, 0.40];   // kiln walls rise
const BURN = [0.42, 0.56];      // wax drains from the cup
const KILN_OUT = [0.54, 0.58];  // kiln walls sink, sand bed shows
const POUR = [0.58, 0.70];      // crucible arrives and pours
const CRUC_OUT = [0.70, 0.76];  // crucible swings away
const CRACK = [0.78, 0.83];     // cracks grow on the shell
const BREAK = [0.83, 0.92];     // shards fall to the floor
const DIP_DEPTH = 0.055;        // fraction of the height the tree sinks into the vat
// ----------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipStep = document.querySelector('[data-chip-step]');
const chipName = document.querySelector('[data-chip-name]');
const chipSub = document.querySelector('[data-chip-sub]');

let W = 8, H = 8;

function layout() {
  W = Math.max(8, stage.clientWidth);
  H = Math.max(8, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const CX = () => 0.60 * W;
const BASE = () => 0.82 * H; // plinth bottom, resting on the dipping stand above the vat
const S = () => ((0.82 - 0.09) * H) / 326; // local units: 0 at cup rim top of tree, 300 at plinth bottom, tree is 326 tall

const coatOf = (p) => 1 + Math.min(5, Math.floor(seg(p, COATS[0], COATS[1]) * 6));
const shellT = (p) => 3 + coatOf(p) * 1.9;

// dip cycle within one coat interval: down, hold, up
function dipAmt(p) {
  const coat = coatOf(p);
  if (coat >= 6 && p > COATS[1]) return 0;
  const start = coat === 1 ? 0 : COATS[0] + ((coat - 1) / 6) * (COATS[1] - COATS[0]);
  const end = COATS[0] + (coat / 6) * (COATS[1] - COATS[0]);
  const t = seg(p, start, end);
  return t < 0.4 ? smooth(t / 0.4) : t < 0.55 ? 1 : 1 - smooth((t - 0.55) / 0.45);
}

// --- statue geometry (local units, centred on x=0) ---------------------------------------------
function torsoPath() {
  ctx.beginPath();
  ctx.moveTo(-22, 54);
  ctx.bezierCurveTo(-20, 90, -14, 105, -13, 122);
  ctx.bezierCurveTo(-26, 142, -32, 165, -40, 200);
  ctx.bezierCurveTo(-45, 238, -43, 258, -40, 266);
  ctx.lineTo(40, 266);
  ctx.bezierCurveTo(43, 258, 45, 238, 40, 200);
  ctx.bezierCurveTo(32, 165, 26, 142, 13, 122);
  ctx.bezierCurveTo(14, 105, 20, 90, 22, 54);
  ctx.bezierCurveTo(10, 47, -10, 47, -22, 54);
  ctx.closePath();
}
const headPath = () => { ctx.beginPath(); ctx.arc(0, 26, 14, 0, Math.PI * 2); };
const armRPath = () => { // raised arm, viewer-left
  ctx.beginPath();
  ctx.moveTo(-16, 60);
  ctx.quadraticCurveTo(-34, 44, -32, 34);
  ctx.quadraticCurveTo(-30, 18, -25, 7);
};
const armLPath = () => {
  ctx.beginPath();
  ctx.moveTo(15, 60);
  ctx.quadraticCurveTo(24, 80, 21, 96);
  ctx.quadraticCurveTo(19, 112, 17, 126);
};
const plinthPath = () => { ctx.beginPath(); ctx.rect(-42, 266, 84, 34); };
const cupPath = () => {
  ctx.beginPath();
  ctx.moveTo(-16, -26);
  ctx.lineTo(16, -26);
  ctx.lineTo(7, -2);
  ctx.lineTo(-7, -2);
  ctx.closePath();
};
const SPRUES = [[0, -6, 0, 268], [0, 40, 11, 27], [0, 62, -30, 40], [0, 150, 27, 150], [0, 218, -36, 224], [0, 260, 40, 272]];

function tree() {
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of SPRUES) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
}
const CONTACTS = [[11, 27], [-30, 40], [27, 150], [-36, 224], [40, 272]];

// shards of the shell: local polygons plus where each lands (dx, final top y as a fraction of H, rot)
const SHARDS = [
  { pts: [[-16, -28], [16, -28], [14, 10], [10, 44], [-14, 44], [-18, 8]], land: [-150, 0.75, -0.5] },
  { pts: [[-30, 50], [-10, 52], [-12, 130], [-34, 150], [-40, 110]], land: [-250, 0.68, 0.7] },
  { pts: [[28, 54], [38, 90], [30, 150], [12, 132], [14, 56]], land: [180, 0.69, -0.9] },
  { pts: [[-40, 160], [-14, 150], [-18, 240], [-40, 262], [-46, 210]], land: [-95, 0.655, 0.4] },
  { pts: [[42, 170], [20, 150], [24, 238], [44, 258], [50, 214]], land: [240, 0.664, -0.5] },
  { pts: [[-44, 266], [44, 266], [44, 300], [-44, 300]], land: [70, 0.84, 0.25] },
];

// draw the whole tree in a given finish
function drawTree(p, cx, baseY, s) {
  const coat = coatOf(p);
  const st = shellT(p);
  const roseA = seg(coat, 3, 6);                     // shell turning opaque
  const burnA = seg(p, BURN[0], BURN[0] + 0.03) * (1 - seg(p, BURN[1] - 0.04, BURN[1]));
  const pourIn = smooth(seg(p, POUR[0], POUR[1]));
  const pourOut = smooth(seg(p, CRUC_OUT[0], CRUC_OUT[1]));
  const cupGlow = seg(p, CRUC_OUT[1] - 0.02, CRUC_OUT[1] + 0.04);
  const bronzeA = smooth(seg(p, 0.80, 0.90));
  const crackA = seg(p, CRACK[0], CRACK[1]);
  const shardT = smooth(seg(p, BREAK[0], BREAK[1]));
  const shellFade = 1 - seg(p, BREAK[0], BREAK[0] + 0.07); // shell rim leaves with the shards
  const kilnA = smooth(seg(p, KILN_IN[0], KILN_IN[1])) * (1 - smooth(seg(p, KILN_OUT[0], KILN_OUT[1])));

  ctx.save();
  ctx.translate(cx, baseY - 300 * s); // local y 300 sits on the plinth line
  ctx.scale(s, s);

  // halo of heat once the bronze is in
  if (bronzeA > 0) {
    const halo = ctx.createRadialGradient(0, 150, 20, 0, 150, 190);
    halo.addColorStop(0, `rgba(255,90,46,${0.20 * bronzeA})`);
    halo.addColorStop(1, 'rgba(255,90,46,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-200, -80, 400, 460);
  }

  // sprues behind the figure
  tree();
  ctx.lineCap = 'round';
  ctx.strokeStyle = bronzeA > 0 ? '#8a5a28' : '#b97f3c';
  ctx.lineWidth = 4.5 + st;
  ctx.globalAlpha = 0.95;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = bronzeA > 0.4 ? mix('#d9863a', '#b0541f', bronzeA) : (roseA > 0.5 ? '#e2b3aa' : '#c8934e');
  ctx.lineWidth = 4.5;
  ctx.stroke();
  cupPath();
  ctx.fillStyle = bronzeA > 0.4 ? '#c4762c' : roseA > 0.5 ? '#eac6bd' : '#c8934e';
  ctx.fill();
  if (shellFade > 0.02) {
    ctx.lineWidth = st;
    ctx.globalAlpha = shellFade;
    ctx.strokeStyle = '#eac6bd';
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // body fills: wax amber under the rose shell, then the bronze
  const fillBody = (pathFn, style) => { pathFn(); ctx.fillStyle = style; ctx.fill(); };
  const waxFill = '#d9a15c';
  const shellFill = '#e7c2b8';
  const bronzeGrad = ctx.createLinearGradient(-45, 0, 45, 300);
  bronzeGrad.addColorStop(0, '#d98a3a');
  bronzeGrad.addColorStop(1, '#8a4520');

  // shell strokes grow outward with every coat, and leave with the shards
  const shellStroke = (pathFn, extra) => {
    if (shellFade <= 0.02) return;
    pathFn();
    ctx.globalAlpha = shellFade;
    ctx.strokeStyle = '#eac6bd';
    ctx.lineWidth = extra;
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  shellStroke(torsoPath, st);
  shellStroke(headPath, st);
  shellStroke(armRPath, 8 + st);
  shellStroke(armLPath, 7 + st);
  shellStroke(plinthPath, st);
  fillBody(torsoPath, waxFill);
  fillBody(headPath, waxFill);
  if (roseA > 0) { ctx.globalAlpha = roseA; fillBody(torsoPath, shellFill); fillBody(headPath, shellFill); ctx.globalAlpha = 1; }
  // arms as strokes
  armRPath(); ctx.strokeStyle = waxFill; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.stroke();
  armLPath(); ctx.stroke();
  if (roseA > 0) { ctx.globalAlpha = roseA * 0.9; armRPath(); ctx.strokeStyle = shellFill; ctx.stroke(); armLPath(); ctx.stroke(); ctx.globalAlpha = 1; }
  fillBody(plinthPath, roseA > 0.5 ? shellFill : '#c8934e');
  // drapery folds
  ctx.strokeStyle = 'rgba(60,30,12,0.28)';
  ctx.lineWidth = 2.2;
  for (const [x1, x2] of [[-10, -16], [2, 4], [12, 18]]) {
    ctx.beginPath();
    ctx.moveTo(x1, 125);
    ctx.quadraticCurveTo((x1 + x2) / 2 + 2, 195, x2, 258);
    ctx.stroke();
  }
  // bronze overlays
  if (bronzeA > 0) {
    ctx.globalAlpha = bronzeA;
    fillBody(torsoPath, bronzeGrad);
    fillBody(headPath, bronzeGrad);
    armRPath(); ctx.strokeStyle = '#c4762c'; ctx.lineWidth = 8; ctx.stroke();
    armLPath(); ctx.stroke();
    fillBody(plinthPath, '#9c4a1e');
    const glow = ctx.createRadialGradient(0, 150, 10, 0, 150, 170);
    glow.addColorStop(0, 'rgba(255,96,46,0.58)');
    glow.addColorStop(1, 'rgba(255,96,46,0)');
    fillBody(torsoPath, glow);
    headPath(); ctx.fillStyle = glow; ctx.fill();
    ctx.strokeStyle = 'rgba(255,194,122,0.5)';
    ctx.lineWidth = 2;
    torsoPath(); ctx.stroke();
    headPath(); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // coat seams on the finished shell (before breakout)
  if (roseA > 0.6 && crackA < 0.05 && bronzeA < 0.2) {
    ctx.strokeStyle = 'rgba(120,72,60,0.22)';
    ctx.lineWidth = 1.6;
    for (const y of [90, 150, 215]) {
      ctx.beginPath();
      ctx.moveTo(-34 - (y - 90) * 0.06, y);
      ctx.quadraticCurveTo(0, y + 10, 36 + (y - 90) * 0.06, y);
      ctx.stroke();
    }
  }
  // cracks before the breakout
  if (crackA > 0) {
    ctx.strokeStyle = `rgba(94,64,56,${0.7 * crackA})`;
    ctx.lineWidth = 2.4;
    for (const c of [[-14, 30, -26, 150, -18, 248], [10, 20, 24, 120, 16, 230], [0, 60, -6, 170, 6, 262]]) {
      ctx.beginPath();
      ctx.moveTo(c[0], c[1]);
      ctx.lineTo(c[2] + 4, c[3] + 8);
      ctx.lineTo(c[4], c[5]);
      ctx.stroke();
    }
  }
  // wax streams out of the cup during the burn-out
  if (burnA > 0) {
    const trayY = 292; // local units: just above the plinth line
    for (const [sx, ex] of [[-8, -30], [8, 32]]) {
      ctx.strokeStyle = `rgba(217,134,58,${0.9 * burnA})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sx, -24);
      ctx.bezierCurveTo(sx - 18, 40, ex - 6, 120, ex, trayY);
      ctx.stroke();
      ctx.strokeStyle = `rgba(242,181,106,${0.9 * burnA})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (let j = 0; j < 3; j++) {
      const ph = ((p * 26 + j * 0.41) % 1);
      const dy = -24 + ph * (trayY + 24);
      ctx.fillStyle = `rgba(232,163,85,${(0.9 - ph * 0.3) * burnA})`;
      ctx.beginPath();
      ctx.arc(-8 + j * 8 + Math.sin(ph * 9) * 3, dy, 2.6 + ph * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // molten meniscus and glow at the cup after the pour
  if (cupGlow > 0) {
    ctx.fillStyle = `rgba(255,154,74,${0.85 * cupGlow})`;
    ctx.beginPath();
    ctx.ellipse(0, -24, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // falling shards, drawn in screen space
  if (shardT > 0) {
    const topY = baseY - 300 * s;
    for (let k = 0; k < SHARDS.length; k++) {
      const sh = SHARDS[k];
      const t = smooth(seg(shardT * SHARDS.length - k * 0.5, 0.35, 1));
      if (t <= 0) continue;
      const fall = t * t;
      const [ldx, lfy, lrot] = sh.land;
      const sx0 = cx + sh.pts[0][0] * s;
      const sy0 = topY + sh.pts[0][1] * s;
      ctx.save();
      ctx.translate(lerp(sx0, sx0 + ldx, t), lerp(sy0, lfy * H, fall));
      ctx.rotate(lrot * t);
      ctx.beginPath();
      for (let i = 0; i < sh.pts.length; i++) {
        const px = (sh.pts[i][0] - sh.pts[0][0]) * s, py = (sh.pts[i][1] - sh.pts[0][1]) * s;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#e6c3ba';
      ctx.fill();
      ctx.strokeStyle = '#c9a094';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }
  return { kilnA, pourIn, pourOut, burnA, cupGlow, bronzeA, shardT };
}

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, t));
  const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
  const bl = Math.round(lerp(pa & 255, pb & 255, t));
  return `rgb(${r},${g},${bl})`;
}

function draw(p) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0e0a07';
  ctx.fillRect(0, 0, W, H);
  const vg = ctx.createRadialGradient(W * 0.58, H * 0.5, H * 0.25, W * 0.55, H * 0.5, H * 1.05);
  vg.addColorStop(0, 'rgba(46,30,18,0.28)');
  vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  const cx = CX(), baseY = BASE(), s = S();
  const vatA = 1 - smooth(seg(p, KILN_IN[0], KILN_IN[1]));
  const sandA = smooth(seg(p, KILN_OUT[0], KILN_OUT[1]));

  // floor
  ctx.strokeStyle = '#241a12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0.375 * W, 0.925 * H);
  ctx.lineTo(0.99 * W, 0.925 * H);
  ctx.stroke();

  // dipping stand: rod and foot holding the tree above the vat
  ctx.strokeStyle = '#241a12';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx, 0.925 * H);
  ctx.lineTo(cx, baseY);
  ctx.stroke();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.ellipse(cx, 0.925 * H, 46, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // slurry vat (step 1), slid away once the kiln arrives
  if (vatA > 0.01) {
    ctx.save();
    ctx.globalAlpha = vatA;
    ctx.translate(-40 * (1 - vatA), 0);
    const vx = 0.44 * W, vw = 0.34 * W, vt = 0.80 * H, vb = 0.925 * H;
    ctx.fillStyle = '#17100b';
    ctx.fillRect(vx, vt, vw, vb - vt);
    ctx.strokeStyle = '#8a5f4a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(vx - 6, vt);
    ctx.lineTo(vx + vw + 6, vt);
    ctx.stroke();
    ctx.fillStyle = '#dcaea4';
    ctx.fillRect(vx + 6, 0.845 * H, vw - 12, vb - 0.845 * H);
    ctx.strokeStyle = 'rgba(255,240,235,0.4)';
    ctx.lineWidth = 2;
    for (const [wx, ww] of [[vx + 40, 70], [vx + 160, 90]]) {
      ctx.beginPath();
      ctx.moveTo(wx, 0.845 * H + 12);
      ctx.quadraticCurveTo(wx + ww / 2, 0.845 * H + 18, wx + ww, 0.845 * H + 12);
      ctx.stroke();
    }
    ctx.restore();
  }

  // stand post holding the tree above the vat
  ctx.strokeStyle = '#3a2a1e';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.lineTo(cx, 0.925 * H);
  ctx.stroke();

  // slurry front skin over the submerged part of the tree while it dips
  if (vatA > 0.01 && dipAmt(p) > 0.02) {
    ctx.save();
    ctx.globalAlpha = vatA;
    const vx = 0.44 * W, vw = 0.34 * W;
    ctx.fillStyle = '#d5a89e';
    ctx.fillRect(vx + 6, 0.845 * H, vw - 12, 40);
    ctx.fillStyle = '#241a13';
    ctx.fillRect(vx, 0.845 * H + 40, vw, 0.925 * H - 0.845 * H - 40);
    ctx.restore();
  }

  // kiln (step 2): arch walls around the tree, ember light washing the shell
  const state = drawTree(p, cx, baseY, s);
  if (state.kilnA > 0.01) {
    ctx.save();
    ctx.globalAlpha = state.kilnA;
    const kx = 0.40 * W, kw = 0.42 * W, kt = 0.05 * H, kb = 0.925 * H;
    const oL = 0.455 * W, oR = 0.765 * W, oShoulder = 0.20 * H, oTop = 0.05 * H;
    // ember light inside the opening, translucent over the shell
    const ember = ctx.createRadialGradient(0.61 * W, 0.88 * H, 10, 0.61 * W, 0.88 * H, 0.26 * W);
    ember.addColorStop(0, 'rgba(255,106,38,0.45)');
    ember.addColorStop(1, 'rgba(255,106,38,0)');
    ctx.fillStyle = ember;
    ctx.beginPath();
    ctx.moveTo(oL, kb);
    ctx.lineTo(oL, oShoulder);
    ctx.quadraticCurveTo(oL, oTop, 0.61 * W, oTop);
    ctx.quadraticCurveTo(oR, oTop, oR, oShoulder);
    ctx.lineTo(oR, kb);
    ctx.closePath();
    ctx.fill();
    // side brick walls
    ctx.fillStyle = '#33241a';
    ctx.fillRect(kx, kt, oL - kx, kb - kt);
    ctx.fillRect(oR, kt, kx + kw - oR, kb - kt);
    // spandrels above the arch
    ctx.beginPath();
    ctx.moveTo(oL, kt);
    ctx.lineTo(oR, kt);
    ctx.lineTo(oR, oShoulder);
    ctx.quadraticCurveTo(oR, oTop, 0.61 * W, oTop);
    ctx.quadraticCurveTo(oL, oTop, oL, oShoulder);
    ctx.closePath();
    ctx.fill();
    // brick joints on the side walls
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    for (let y = kt + 24; y < kb; y += 24) {
      ctx.beginPath(); ctx.moveTo(kx, y); ctx.lineTo(oL, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(oR, y); ctx.lineTo(kx + kw, y); ctx.stroke();
    }
    // arch border
    ctx.strokeStyle = '#3a2a1e';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(oL, kb);
    ctx.lineTo(oL, oShoulder);
    ctx.quadraticCurveTo(oL, oTop, 0.61 * W, oTop);
    ctx.quadraticCurveTo(oR, oTop, oR, oShoulder);
    ctx.lineTo(oR, kb);
    ctx.stroke();
    ctx.restore();
  }

  // sand bed once the kiln sinks
  if (sandA > 0.01) {
    ctx.globalAlpha = sandA;
    ctx.fillStyle = '#1c1410';
    ctx.beginPath();
    ctx.ellipse(cx, 0.905 * H, 0.17 * W, 0.045 * H, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // crucible and pour stream (step 3), up at the cup's height
  if (state.pourIn > 0.01 && state.pourOut < 1) {
    const xc = state.pourOut > 0
      ? lerp(0.755 * W, 1.16 * W, state.pourOut)
      : lerp(1.16 * W, 0.755 * W, state.pourIn);
    const cupTop = baseY - 326 * s;
    const crucY = cupTop - 26;
    // gantry arm from the right edge
    ctx.strokeStyle = '#241a12';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(1.02 * W, crucY - 0.05 * H);
    ctx.lineTo(xc, crucY - 0.035 * H);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(xc, crucY - 0.035 * H);
    ctx.lineTo(xc, crucY - 14);
    ctx.stroke();
    // tilted crucible
    ctx.save();
    ctx.translate(xc, crucY);
    ctx.rotate(-0.5);
    ctx.fillStyle = '#453428';
    ctx.beginPath();
    ctx.moveTo(-44, -30);
    ctx.lineTo(44, -30);
    ctx.lineTo(30, 32);
    ctx.lineTo(-30, 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c2018';
    ctx.fillRect(-44, -30, 88, 10);
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.ellipse(-40, -26, 12, 5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // the stream arcing down into the cup
    ctx.strokeStyle = '#f2a33c';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(xc - 46, crucY + 6);
    ctx.quadraticCurveTo(xc - 100, cupTop - 22, cx, cupTop + 4);
    ctx.stroke();
    ctx.strokeStyle = '#ffd9a0';
    ctx.lineWidth = 3;
    ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const t2 = 0.25 + k * 0.18;
      const sx = lerp(xc - 46, cx, t2) + Math.sin(k * 12.3) * 5;
      const sy = lerp(crucY + 6, cupTop + 4, t2 * t2);
      ctx.fillStyle = 'rgba(255,210,122,0.9)';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // splash in the cup
    const splash = ctx.createRadialGradient(cx, cupTop, 2, cx, cupTop, 26);
    splash.addColorStop(0, 'rgba(255,223,158,0.9)');
    splash.addColorStop(1, 'rgba(255,223,158,0)');
    ctx.fillStyle = splash;
    ctx.fillRect(cx - 26, cupTop - 26, 52, 52);
  }

  // bronze reflection on the floor at the end
  if (state.bronzeA > 0) {
    ctx.fillStyle = `rgba(255,90,46,${0.10 * state.bronzeA})`;
    ctx.beginPath();
    ctx.ellipse(cx, 0.925 * H, 0.13 * W, 0.025 * H, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- chip: the step names exactly what is drawn ------------------------------------------------
let lastStep = '';
function updateChip(p) {
  const coat = coatOf(p);
  let step, name, sub;
  if (p < KILN_IN[0]) {
    step = 'STEP 1 / 4'; name = 'INVESTING';
    sub = coat <= 1 ? 'FIRST COAT SET · SLURRY VAT BELOW' : `COAT ${coat} OF 6 · DIPPING`;
  } else if (p < POUR[0] - 0.03) {
    step = 'STEP 2 / 4'; name = 'BURN-OUT';
    sub = 'WAX DRAINS FROM THE CUP';
  } else if (p < CRACK[0]) {
    step = 'STEP 3 / 4'; name = 'POURING';
    sub = 'MOLTEN BRONZE INTO THE CUP';
  } else {
    step = 'STEP 4 / 4'; name = 'BROKE OUT';
    sub = 'THE CASTING GLOWS DULL RED';
  }
  const key = step + name + sub;
  if (key === lastStep) return;
  lastStep = key;
  chipStep.textContent = step;
  chipName.textContent = name;
  chipSub.textContent = sub;
}

function render(p) { draw(p); updateChip(p); }

layout();
render(0);

const drive = { p: 0 };
gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
  defaults: { ease: 'none' },
}).to(drive, { p: 1, duration: 1, onUpdate: () => render(drive.p) }, 0);

window.addEventListener('resize', () => { layout(); render(drive.p); });
document.fonts.ready.then(() => { layout(); render(drive.p); ScrollTrigger.refresh(); });
