/**
 * Rube Goldberg Marble Run.
 * Clock-driven 2D drafting-table contraption: a glowing copper marble rolls down an upper
 * curved ramp, spirals into a conical brass funnel, tips a counterweighted balance lever,
 * cascades through a three-tier switchback zigzag, and rings a swinging brass bell.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 5.8; // total seconds per complete contraption run
const WARMUP = 0.75; // seconds into the run when the page opens
const MARBLE_RADIUS = 11; // marble radius in px at 1280x720
const FUNNEL_TURNS = 3.25; // orbital spirals inside the funnel before drop
const TRAIL_STEPS = 18; // motion-trail samples behind the marble
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageEls = [...document.querySelectorAll('[data-stage]')];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let unit = 1;
let box = { x: 460, y: 46, w: 760, h: 628 };

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  const side = width >= 900;
  box.x = side ? Math.round(width * 0.35) : Math.round(width * 0.06);
  box.y = Math.round(height * 0.07);
  box.w = Math.round(width - box.x - width * 0.045);
  box.h = Math.round(height * 0.86);
}

const pt = (u, v) => ({ x: box.x + u * box.w, y: box.y + v * box.h });
const lerp = (a, b, t) => a + (b - a) * t;

// Contraption state as a pure function of cycle time t in [0, CYCLE)
function runState(t) {
  const ct = ((t % CYCLE) + CYCLE) % CYCLE;
  let u = 0.08;
  let v = 0.12;
  let stage = 0;
  let leverAngle = -0.22; // counterweight holds right arm slightly up
  let bellSwing = 0;
  let ringAge = -1;
  let bounceFlash = null;

  // Stage timing boundaries
  const T1 = 1.05; // Ramp
  const T2 = 2.35; // Funnel
  const T3 = 3.45; // Lever tip & roll
  const T4 = 4.75; // Zigzag 3 tiers
  // T4..CYCLE: Bell strike, ring & reset

  if (ct < T1) {
    // 01 Curved brass ramp: (0.08, 0.13) -> (0.34, 0.25)
    stage = 0;
    const p = ct / T1;
    const accel = p * p * 0.65 + p * 0.35;
    u = lerp(0.08, 0.34, accel);
    v = 0.13 + Math.pow(accel, 1.35) * 0.135;
  } else if (ct < T2) {
    // 02 Spiral Funnel centered at (0.44, 0.31), spout at (0.44, 0.44)
    stage = 1;
    const p = (ct - T1) / (T2 - T1);
    const radiusU = lerp(0.11, 0.008, Math.pow(p, 0.88));
    const radiusV = radiusU * 0.36;
    const theta = Math.PI + p * Math.PI * 2 * FUNNEL_TURNS;
    u = 0.44 + Math.cos(theta) * radiusU;
    v = lerp(0.275, 0.44, Math.pow(p, 1.15)) + Math.sin(theta) * radiusV;
  } else if (ct < T3) {
    // 03 Counterweighted Balance Lever pivoted at (0.37, 0.56)
    stage = 2;
    const p = (ct - T2) / (T3 - T2);
    if (p < 0.22) {
      // Short vertical drop from spout (0.44, 0.44) onto lever right arm
      const dp = p / 0.22;
      u = 0.44;
      v = lerp(0.44, 0.528, dp * dp);
      leverAngle = -0.22;
    } else if (p < 0.52) {
      // Lever tips smoothly from -0.22 rad to +0.26 rad under marble weight
      const tp = (p - 0.22) / 0.3;
      const smooth = tp * tp * (3 - 2 * tp);
      leverAngle = lerp(-0.22, 0.26, smooth);
      const dist = lerp(0.075, 0.105, tp);
      u = 0.37 + Math.cos(leverAngle) * dist;
      v = 0.56 + Math.sin(leverAngle) * dist - 0.018;
    } else {
      // Marble rolls rapidly down the tipped lever arm to right edge -> drops onto zigzag
      const rp = (p - 0.52) / 0.48;
      leverAngle = 0.26 - Math.max(0, rp - 0.72) * 0.45;
      const dist = lerp(0.105, 0.225, rp * rp * 0.4 + rp * 0.6);
      u = 0.37 + Math.cos(0.26) * dist;
      v = 0.56 + Math.sin(0.26) * dist - 0.018 + (rp > 0.82 ? Math.pow((rp - 0.82) / 0.18, 2) * 0.032 : 0);
    }
  } else if (ct < T4) {
    // 04 Three-tier Switchback Zigzag
    stage = 3;
    const p = (ct - T3) / (T4 - T3);
    // Lever gently rebounds back toward rest
    leverAngle = lerp(0.14, -0.22, Math.min(1, p * 2.2));
    if (p < 0.34) {
      // Tier A: left-to-right (0.58, 0.635) -> (0.83, 0.705)
      const q = p / 0.34;
      u = lerp(0.58, 0.83, q);
      v = lerp(0.635, 0.705, q);
      if (q > 0.88) bounceFlash = { u: 0.84, v: 0.71, a: 1 - (q - 0.88) / 0.12 };
    } else if (p < 0.68) {
      // Tier B: right-to-left (0.83, 0.73) -> (0.57, 0.805)
      const q = (p - 0.34) / 0.34;
      u = lerp(0.83, 0.57, q);
      v = lerp(0.73, 0.805, q);
      if (q > 0.88) bounceFlash = { u: 0.56, v: 0.81, a: 1 - (q - 0.88) / 0.12 };
    } else {
      // Tier C: left-to-right (0.57, 0.83) -> (0.835, 0.895) into bell!
      const q = (p - 0.68) / 0.32;
      u = lerp(0.57, 0.835, q);
      v = lerp(0.83, 0.895, q);
    }
  } else {
    // 05 Bell strike, vigorous damped swing, sound rings & pneumatic return pulse
    stage = 4;
    const p = (ct - T4) / (CYCLE - T4);
    ringAge = p;
    bellSwing = Math.sin(p * Math.PI * 6) * Math.exp(-p * 2.6) * 0.42;
    if (p < 0.25) {
      // Marble rebounds slightly from bell dome into return lift tube
      const bp = p / 0.25;
      u = lerp(0.835, 0.94, bp);
      v = lerp(0.895, 0.88, bp) - Math.sin(bp * Math.PI) * 0.03;
    } else {
      // Pneumatic glass lift carries marble briskly up right tube and across top return to ramp
      const lp = (p - 0.25) / 0.75;
      if (lp < 0.55) {
        const up = lp / 0.55;
        u = 0.94;
        v = lerp(0.88, 0.11, up * up * (3 - 2 * up));
      } else {
        const across = (lp - 0.55) / 0.45;
        u = lerp(0.94, 0.08, across);
        v = 0.11 + Math.sin(across * Math.PI) * -0.015;
      }
    }
  }

  return { u, v, stage, leverAngle, bellSwing, ringAge, bounceFlash };
}

function drawBrassRail(u1, v1, u2, v2, label) {
  const a = pt(u1, v1);
  const b = pt(u2, v2);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#334866';
  ctx.lineWidth = 8 * unit;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y + 4 * unit);
  ctx.lineTo(b.x, b.y + 4 * unit);
  ctx.stroke();

  ctx.strokeStyle = '#e2a94b';
  ctx.lineWidth = 4.2 * unit;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  // End rivets
  for (const p of [a, b]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.8 * unit, 0, Math.PI * 2);
    ctx.fillStyle = '#f6dfa4';
    ctx.fill();
  }
  if (label) {
    ctx.font = `500 ${Math.round(10 * unit)}px ${MONO}`;
    ctx.fillStyle = 'rgba(155, 176, 201, 0.7)';
    ctx.fillText(label, a.x + 6 * unit, a.y - 12 * unit);
  }
  ctx.restore();
}

function render(now) {
  const t = now + WARMUP;
  const s = runState(t);

  ctx.clearRect(0, 0, width, height);

  // Blueprint grid inside contraption frame
  ctx.save();
  ctx.fillStyle = 'rgba(18, 28, 43, 0.55)';
  ctx.strokeStyle = 'rgba(125, 146, 173, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 12 * unit);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(125, 146, 173, 0.08)';
  const step = 36 * unit;
  for (let gx = box.x + step; gx < box.x + box.w; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, box.y);
    ctx.lineTo(gx, box.y + box.h);
    ctx.stroke();
  }
  for (let gy = box.y + step; gy < box.y + box.h; gy += step) {
    ctx.beginPath();
    ctx.moveTo(box.x, gy);
    ctx.lineTo(box.x + box.w, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Pneumatic return tube along right & top edge
  const tubeBot = pt(0.94, 0.89);
  const tubeTop = pt(0.94, 0.11);
  const tubeLeft = pt(0.08, 0.11);
  ctx.strokeStyle = 'rgba(125, 146, 173, 0.24)';
  ctx.lineWidth = 14 * unit;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tubeBot.x, tubeBot.y);
  ctx.lineTo(tubeTop.x, tubeTop.y);
  ctx.lineTo(tubeLeft.x, tubeLeft.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(12, 18, 28, 0.72)';
  ctx.lineWidth = 9 * unit;
  ctx.stroke();

  // 01 Curved Upper Ramp
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const f = i / 24;
    const p = pt(lerp(0.06, 0.35, f), 0.148 + Math.pow(f, 1.35) * 0.135);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = '#e2a94b';
  ctx.lineWidth = 5 * unit;
  ctx.lineCap = 'round';
  ctx.stroke();
  // Support struts under ramp
  ctx.strokeStyle = '#2c405c';
  ctx.lineWidth = 2.2 * unit;
  for (const f of [0.15, 0.55, 0.9]) {
    const topP = pt(lerp(0.06, 0.35, f), 0.152 + Math.pow(f, 1.35) * 0.135);
    const botP = pt(lerp(0.06, 0.35, f), 0.31);
    ctx.beginPath();
    ctx.moveTo(topP.x, topP.y);
    ctx.lineTo(botP.x, botP.y);
    ctx.stroke();
  }
  ctx.font = `500 ${Math.round(10 * unit)}px ${MONO}`;
  ctx.fillStyle = 'rgba(226, 169, 75, 0.85)';
  const rLbl = pt(0.08, 0.19);
  ctx.fillText('01 RAMP', rLbl.x, rLbl.y + 26 * unit);
  ctx.restore();

  // 02 Conical Spiral Funnel
  const fTopL = pt(0.32, 0.27);
  const fTopR = pt(0.56, 0.27);
  const fSpoutL = pt(0.422, 0.44);
  const fSpoutR = pt(0.458, 0.44);
  const fCenter = pt(0.44, 0.27);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(fTopL.x, fTopL.y);
  ctx.lineTo(fSpoutL.x, fSpoutL.y);
  ctx.lineTo(fSpoutR.x, fSpoutR.y);
  ctx.lineTo(fTopR.x, fTopR.y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(226, 169, 75, 0.11)';
  ctx.fill();
  ctx.strokeStyle = '#e2a94b';
  ctx.lineWidth = 2.4 * unit;
  ctx.stroke();

  // Funnel top rim ellipse & internal guide rings
  ctx.beginPath();
  ctx.ellipse(fCenter.x, fCenter.y, (fTopR.x - fTopL.x) / 2, 16 * unit, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(226, 169, 75, 0.08)';
  ctx.fill();
  ctx.strokeStyle = '#f2cc7c';
  ctx.lineWidth = 2 * unit;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(fCenter.x, pt(0.44, 0.355).y, (fTopR.x - fTopL.x) * 0.26, 8 * unit, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(226, 169, 75, 0.28)';
  ctx.setLineDash([4 * unit, 4 * unit]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = `500 ${Math.round(10 * unit)}px ${MONO}`;
  ctx.fillStyle = 'rgba(226, 169, 75, 0.85)';
  ctx.fillText('02 FUNNEL', fTopR.x + 12 * unit, fCenter.y + 8 * unit);
  ctx.restore();

  // 03 Counterweighted Balance Lever
  const pivot = pt(0.37, 0.56);
  const leftArm = 0.14 * box.w;
  const rightArm = 0.23 * box.w;
  ctx.save();
  // Fulcrum triangle base
  ctx.beginPath();
  ctx.moveTo(pivot.x, pivot.y);
  ctx.lineTo(pivot.x - 20 * unit, pivot.y + 42 * unit);
  ctx.lineTo(pivot.x + 20 * unit, pivot.y + 42 * unit);
  ctx.closePath();
  ctx.fillStyle = '#24354c';
  ctx.fill();
  ctx.strokeStyle = '#5a7396';
  ctx.lineWidth = 1.6 * unit;
  ctx.stroke();

  // Rotating beam + counterweight
  ctx.translate(pivot.x, pivot.y);
  ctx.rotate(s.leverAngle);
  ctx.fillStyle = '#e2a94b';
  ctx.beginPath();
  ctx.roundRect(-leftArm, -4 * unit, leftArm + rightArm, 8 * unit, 4 * unit);
  ctx.fill();

  // Heavy brass counterweight cylinder on left
  ctx.fillStyle = '#3c5373';
  ctx.strokeStyle = '#e2a94b';
  ctx.lineWidth = 2 * unit;
  ctx.beginPath();
  ctx.roundRect(-leftArm - 6 * unit, -14 * unit, 26 * unit, 28 * unit, 4 * unit);
  ctx.fill();
  ctx.stroke();

  // Pivot bolt
  ctx.beginPath();
  ctx.arc(0, 0, 6 * unit, 0, Math.PI * 2);
  ctx.fillStyle = '#f2efe8';
  ctx.fill();
  ctx.restore();

  ctx.font = `500 ${Math.round(10 * unit)}px ${MONO}`;
  ctx.fillStyle = 'rgba(226, 169, 75, 0.85)';
  ctx.fillText('03 LEVER', pivot.x - 108 * unit, pivot.y + 52 * unit);

  // 04 Switchback Zigzag Rails + Corner Bumpers
  drawBrassRail(0.56, 0.65, 0.84, 0.722, '04 ZIGZAG');
  drawBrassRail(0.84, 0.746, 0.56, 0.822);
  drawBrassRail(0.56, 0.846, 0.84, 0.912);

  // Bounce flash rings at switchback bumpers
  if (s.bounceFlash) {
    const bp = pt(s.bounceFlash.u, s.bounceFlash.v);
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, (10 + (1 - s.bounceFlash.a) * 16) * unit, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 98, 56, ${s.bounceFlash.a * 0.8})`;
    ctx.lineWidth = 2 * unit;
    ctx.stroke();
  }

  // 05 Hanging Brass Acoustic Bell
  const bellAnchor = pt(0.875, 0.815);
  ctx.save();
  // Sound waves radiating when struck
  if (s.ringAge >= 0 && s.ringAge < 0.95) {
    for (let w = 0; w < 3; w++) {
      const age = s.ringAge - w * 0.16;
      if (age > 0 && age < 0.8) {
        const norm = age / 0.8;
        ctx.beginPath();
        ctx.arc(bellAnchor.x, bellAnchor.y + 34 * unit, (22 + norm * 72) * unit, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(246, 206, 108, ${(1 - norm) * 0.72})`;
        ctx.lineWidth = (2.4 - norm * 1.4) * unit;
        ctx.stroke();
      }
    }
  }
  ctx.translate(bellAnchor.x, bellAnchor.y);
  // Bracket bar
  ctx.fillStyle = '#5a7396';
  ctx.fillRect(-16 * unit, -4 * unit, 32 * unit, 6 * unit);
  ctx.rotate(s.bellSwing);
  // Brass dome bell
  ctx.beginPath();
  ctx.moveTo(-10 * unit, 6 * unit);
  ctx.quadraticCurveTo(-20 * unit, 22 * unit, -22 * unit, 44 * unit);
  ctx.lineTo(22 * unit, 44 * unit);
  ctx.quadraticCurveTo(20 * unit, 22 * unit, 10 * unit, 6 * unit);
  ctx.closePath();
  ctx.fillStyle = '#e2a94b';
  ctx.fill();
  ctx.strokeStyle = '#fff0be';
  ctx.lineWidth = 1.6 * unit;
  ctx.stroke();
  // Clapper bead
  ctx.beginPath();
  ctx.arc(0, 48 * unit, 5.5 * unit, 0, Math.PI * 2);
  ctx.fillStyle = '#ff6238';
  ctx.fill();
  ctx.restore();

  ctx.font = `500 ${Math.round(10 * unit)}px ${MONO}`;
  ctx.fillStyle = 'rgba(226, 169, 75, 0.85)';
  ctx.fillText('05 BELL', bellAnchor.x - 24 * unit, bellAnchor.y - 12 * unit);

  // Marble trailing streak
  ctx.save();
  for (let i = 1; i < TRAIL_STEPS; i++) {
    const prevS = runState(t - i * 0.022);
    const p0 = pt(prevS.u, prevS.v);
    const alpha = (1 - i / TRAIL_STEPS) * 0.45;
    ctx.beginPath();
    ctx.arc(p0.x, p0.y, MARBLE_RADIUS * unit * (1 - i / (TRAIL_STEPS + 4)), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 98, 56, ${alpha})`;
    ctx.fill();
  }
  ctx.restore();

  // Copper chrome marble
  const mp = pt(s.u, s.v);
  const mr = MARBLE_RADIUS * unit;
  ctx.save();
  ctx.beginPath();
  ctx.arc(mp.x, mp.y, mr, 0, Math.PI * 2);
  ctx.fillStyle = '#ff6238';
  ctx.fill();
  ctx.lineWidth = 1.8 * unit;
  ctx.strokeStyle = '#ffe5cc';
  ctx.stroke();
  // Specular highlight dot
  ctx.beginPath();
  ctx.arc(mp.x - mr * 0.32, mp.y - mr * 0.32, mr * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = '#fff5ea';
  ctx.fill();
  ctx.restore();

  // Highlight active stage in sidebar list
  for (let i = 0; i < stageEls.length; i++) {
    stageEls[i].classList.toggle('active', i === s.stage);
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
