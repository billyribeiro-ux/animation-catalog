import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const outPhase = document.getElementById('out-phase');
const outSum = document.getElementById('out-sum');
const outAngle = document.getElementById('out-angle');
const outBar = document.getElementById('out-bar');
const outEq = document.getElementById('out-eq');

const OPERAND = [0, 0, 2, 8, 4, 7]; // 2847 added twice -> 5694
const OPERAND_VAL = 2847;
const TURNS = 2;

const state = { progress: 0 };
let vw = 1280;
let vh = 720;
let dpr = 1;
let grainCanvas = null;

function buildGrain() {
  const c = document.createElement('canvas');
  c.width = 180;
  c.height = 180;
  const g = c.getContext('2d');
  const img = g.createImageData(c.width, c.height);
  let seed = 48271;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (rand() - 0.5) * 42;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 13;
  }
  g.putImageData(img, 0, 0);
  grainCanvas = c;
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Compute realistic stepped-drum digit values + carry wave per column (index 0 = 10^5 .. 5 = 10^0)
function computeRegister(p) {
  const totalTurns = p * TURNS; // 0..2
  const completed = Math.floor(Math.min(TURNS - 0.0001, totalTurns));
  const turnFrac = totalTurns - completed; // 0..1 within current turn
  const drumAngle = totalTurns * Math.PI * 2;
  const stepLift = Math.sin(clamp(turnFrac / 0.85, 0, 1) * Math.PI) * 0.88;

  // Base digits before current turn and target digits after current turn
  const baseVal = completed * OPERAND_VAL;
  const nextVal = (completed + 1) * OPERAND_VAL;
  const baseDigits = String(baseVal).padStart(6, '0').split('').map(Number);
  const nextDigits = String(nextVal).padStart(6, '0').split('').map(Number);

  // Determine which columns have a carry crossing during this turn
  // Turn 0 (0 -> 2847): no carry; Turn 1 (2847 -> 5694): carry 7+7=14 (col 5 -> 4), 8+8=16 (col 3 -> 2)
  const carryActive = new Array(6).fill(0);
  const digits = new Array(6).fill(0);
  const engagements = new Array(6).fill(0);

  if (p <= 0.001) {
    return {
      digits: [0, 0, 0, 0, 0, 0],
      carryActive,
      engagements,
      completedTurns: 0,
      turnFrac: 0,
      drumAngle: 0,
      stepLift: 0,
      displayVal: 0,
      activeScan: -1,
    };
  }
  if (p >= 0.999) {
    const finalVal = TURNS * OPERAND_VAL;
    return {
      digits: String(finalVal).padStart(6, '0').split('').map(Number),
      carryActive,
      engagements,
      completedTurns: TURNS,
      turnFrac: 1,
      drumAngle: TURNS * Math.PI * 2,
      stepLift: 0,
      displayVal: finalVal,
      activeScan: -1,
    };
  }

  // Sweeping engagement across stepped drum (0.12..0.72 of turn)
  // Carry pins fire sequentially from right (10^0) to left (10^5) across 0.42..0.92
  const addWindow = smoothstep(0.1, 0.62, turnFrac);
  const scanNorm = clamp((turnFrac - 0.14) / 0.72, 0, 1);

  for (let i = 5; i >= 0; i--) {
    const colFromRight = 5 - i;
    const colStart = 0.12 + colFromRight * 0.045;
    const colEnd = colStart + 0.36;
    const colProgress = smoothstep(colStart, colEnd, turnFrac);

    const b = baseDigits[i];
    const addDigit = OPERAND[i];

    // Check raw carry from right
    let prevSum = 0;
    let carryIn = 0;
    for (let k = 5; k > i; k--) {
      const s = baseDigits[k] + OPERAND[k] + carryIn;
      carryIn = s >= 10 ? 1 : 0;
      prevSum = s;
    }
    void prevSum;

    const rawNoCarry = b + addDigit;
    const rawWithCarry = rawNoCarry + carryIn;

    // Stepped teeth advance digit
    let dFloat = b + addDigit * colProgress;
    if (carryIn > 0) {
      const carryStart = 0.42 + (colFromRight - 1) * 0.08;
      const carryEnd = carryStart + 0.24;
      const cProg = smoothstep(carryStart, carryEnd, turnFrac);
      dFloat += carryIn * cProg;
      // Bell-crank pulse peaks cleanly mid-carry
      const bell = Math.sin(clamp((turnFrac - carryStart) / (carryEnd - carryStart), 0, 1) * Math.PI);
      carryActive[i] = Math.max(carryActive[i], bell);
    }
    if (rawWithCarry >= 10) {
      const triggerStart = 0.38 + colFromRight * 0.075;
      const triggerEnd = triggerStart + 0.26;
      const bell = Math.sin(clamp((turnFrac - triggerStart) / (triggerEnd - triggerStart), 0, 1) * Math.PI);
      carryActive[i] = Math.max(carryActive[i], bell);
    }

    digits[i] = ((dFloat % 10) + 10) % 10;

    // Engagement of stepped drum teeth at this moment
    if (addDigit > 0) {
      const activeBump = Math.sin(clamp((turnFrac - colStart) / (colEnd - colStart), 0, 1) * Math.PI);
      engagements[i] = activeBump * (addDigit / 9);
    } else if (carryActive[i] > 0.02) {
      engagements[i] = carryActive[i] * 0.65;
    }
  }

  // Smooth integer display readout reflecting rounded progression
  const roundedDigits = digits.map((d) => Math.floor(d + 0.05) % 10);
  const approxVal = Math.round(lerp(baseVal, nextVal, addWindow));

  return {
    digits,
    carryActive,
    engagements,
    completedTurns: completed + (turnFrac > 0.9 ? 1 : 0),
    turnFrac,
    drumAngle,
    stepLift,
    displayVal: approxVal,
    roundedDigits,
    activeScan: scanNorm,
  };
}

function drawRoundedRect(x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawBackdrop() {
  // Rich drafting-slate vignette
  const grad = ctx.createRadialGradient(vw * 0.64, vh * 0.44, 40, vw * 0.56, vh * 0.5, Math.max(vw, vh) * 0.78);
  grad.addColorStop(0, '#22242a');
  grad.addColorStop(0.48, '#17181c');
  grad.addColorStop(1, '#0d0e11');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, vw, vh);

  // Subtle architectural grid lines
  ctx.save();
  ctx.strokeStyle = 'rgba(217, 168, 91, 0.045)';
  ctx.lineWidth = 1;
  const step = 48;
  const startX = Math.floor(vw * 0.31 / step) * step;
  for (let x = startX; x < vw; x += step) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, vh);
    ctx.stroke();
  }
  for (let y = 0; y < vh; y += step) {
    ctx.beginPath();
    ctx.moveTo(startX - step, y + 0.5);
    ctx.lineTo(vw, y + 0.5);
    ctx.stroke();
  }

  // Fine registration crosshairs
  ctx.strokeStyle = 'rgba(217, 168, 91, 0.14)';
  const marks = [
    [vw * 0.34, vh * 0.1],
    [vw * 0.94, vh * 0.1],
    [vw * 0.34, vh * 0.9],
    [vw * 0.94, vh * 0.9],
  ];
  for (const [mx, my] of marks) {
    ctx.beginPath();
    ctx.moveTo(mx - 6, my);
    ctx.lineTo(mx + 6, my);
    ctx.moveTo(mx, my - 6);
    ctx.lineTo(mx, my + 6);
    ctx.stroke();
  }
  ctx.restore();

  if (grainCanvas) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    const pat = ctx.createPattern(grainCanvas, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, vw, vh);
    }
    ctx.restore();
  }
}

function drawCurtaBody(cx, cy, s, reg, p) {
  const bodyW = 248 * s;
  const bodyH = 290 * s;
  const bodyTop = cy - 78 * s;
  const bodyBot = bodyTop + bodyH;
  const collarH = 62 * s;
  const collarTop = bodyTop - collarH;

  // Soft cast shadow on drafting table
  ctx.save();
  const shGrad = ctx.createRadialGradient(cx + 12 * s, bodyBot + 18 * s, 20 * s, cx + 10 * s, bodyBot + 18 * s, 190 * s);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.68)');
  shGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.28)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(cx + 10 * s, bodyBot + 16 * s, 185 * s, 32 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Base knurled pedestal foot
  const footGrad = ctx.createLinearGradient(cx - bodyW * 0.56, 0, cx + bodyW * 0.56, 0);
  footGrad.addColorStop(0, '#101114');
  footGrad.addColorStop(0.24, '#32353d');
  footGrad.addColorStop(0.55, '#191b20');
  footGrad.addColorStop(0.84, '#444853');
  footGrad.addColorStop(1, '#0e0f12');
  ctx.fillStyle = footGrad;
  drawRoundedRect(cx - bodyW * 0.54, bodyBot - 16 * s, bodyW * 1.08, 30 * s, 6 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 168, 91, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Main cylindrical anodized body shell
  const shellGrad = ctx.createLinearGradient(cx - bodyW / 2, 0, cx + bodyW / 2, 0);
  shellGrad.addColorStop(0, '#15171b');
  shellGrad.addColorStop(0.16, '#2b2e35');
  shellGrad.addColorStop(0.32, '#1f2228');
  shellGrad.addColorStop(0.62, '#14161a');
  shellGrad.addColorStop(0.82, '#343841');
  shellGrad.addColorStop(1, '#111216');
  ctx.fillStyle = shellGrad;
  drawRoundedRect(cx - bodyW / 2, bodyTop, bodyW, bodyH, 8 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.2 * s;
  ctx.stroke();

  // Knurling flutes along lower skirt
  ctx.save();
  for (let i = -11; i <= 11; i++) {
    const fx = cx + i * 10.2 * s;
    const edgeFade = 1 - Math.abs(i) / 13;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.055 * edgeFade})`;
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(fx, bodyBot - 38 * s);
    ctx.lineTo(fx, bodyBot - 16 * s);
    ctx.stroke();
  }
  ctx.restore();

  // Cutaway interior cavity housing the Stepped Leibniz Drum
  const cavX = cx - bodyW * 0.42;
  const cavY = bodyTop + 36 * s;
  const cavW = bodyW * 0.84;
  const cavH = bodyH * 0.65;

  ctx.save();
  drawRoundedRect(cavX, cavY, cavW, cavH, 6 * s);
  const cavBg = ctx.createLinearGradient(cavX, cavY, cavX, cavY + cavH);
  cavBg.addColorStop(0, '#090a0d');
  cavBg.addColorStop(0.5, '#121318');
  cavBg.addColorStop(1, '#08090c');
  ctx.fillStyle = cavBg;
  ctx.fill();
  ctx.clip();

  // Warm interior rim glow when crank is shifting
  const heat = Math.sin(clamp(reg.turnFrac, 0, 1) * Math.PI) * (p > 0.01 && p < 0.99 ? 1 : 0);
  if (heat > 0.02) {
    const ig = ctx.createRadialGradient(cx, cavY + cavH * 0.5, 10 * s, cx, cavY + cavH * 0.5, 115 * s);
    ig.addColorStop(0, `rgba(245, 178, 72, ${0.22 * heat})`);
    ig.addColorStop(1, 'rgba(245, 178, 72, 0)');
    ctx.fillStyle = ig;
    ctx.fillRect(cavX, cavY, cavW, cavH);
  }

  // Central steel drive spindle
  const shaftW = 16 * s;
  const shaftGrad = ctx.createLinearGradient(cx - shaftW / 2, 0, cx + shaftW / 2, 0);
  shaftGrad.addColorStop(0, '#44484f');
  shaftGrad.addColorStop(0.42, '#c8ccd4');
  shaftGrad.addColorStop(0.65, '#6d727c');
  shaftGrad.addColorStop(1, '#26292e');
  ctx.fillStyle = shaftGrad;
  ctx.fillRect(cx - shaftW / 2, cavY - 10 * s, shaftW, cavH + 20 * s);

  // Horizontal bearing bridges top/bottom
  ctx.fillStyle = '#31353e';
  ctx.fillRect(cavX, cavY + 12 * s, cavW, 8 * s);
  ctx.fillRect(cavX, cavY + cavH - 20 * s, cavW, 8 * s);

  // Iconic Stepped Leibniz Drum — rotates + shifts vertically slightly with crank
  const drumW = 92 * s;
  const drumH = 114 * s;
  const drumLiftOffset = -reg.stepLift * 14 * s;
  const drumX = cx - drumW / 2;
  const drumY = cavY + (cavH - drumH) / 2 + drumLiftOffset + 4 * s;

  // Drum core cylinder
  const drumGrad = ctx.createLinearGradient(drumX, 0, drumX + drumW, 0);
  drumGrad.addColorStop(0, '#3a2b16');
  drumGrad.addColorStop(0.22, '#9c7538');
  drumGrad.addColorStop(0.46, '#e2be79');
  drumGrad.addColorStop(0.74, '#7d5b28');
  drumGrad.addColorStop(1, '#2a1e0e');
  ctx.fillStyle = drumGrad;
  drawRoundedRect(drumX, drumY, drumW, drumH, 4 * s);
  ctx.fill();

  // 9 stepped horizontal tooth bars revolving around the drum (front-facing helix always visible!)
  const tiers = 9;
  const spinPhase = reg.drumAngle;
  for (let t = 0; t < tiers; t++) {
    const ty = drumY + 8 * s + t * ((drumH - 16 * s) / (tiers - 1));
    // Leibniz staircase: bottom tier has 9 teeth, top tier has 1 tooth (flipped or classic 9->1)
    const spanNorm = (tiers - t) / tiers; // 1.0 down to 0.11
    const toothCount = Math.max(1, Math.round(spanNorm * 6));
    for (let k = 0; k < toothCount; k++) {
      // Wrap tooth positions smoothly across cylindrical face so drum always reads as toothed mid-crank
      const rawPhase = ((k / Math.max(toothCount, 1)) + spinPhase / (Math.PI * 2) * 0.65) % 1;
      const u = (rawPhase + 1) % 1; // 0..1 across front hemisphere
      const ang = lerp(-Math.PI * 0.46, Math.PI * 0.46, u);
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang);
      const tx = cx + sinA * (drumW * 0.45);
      const tw = Math.max(4.5 * s, (11 * s) * (0.48 + cosA * 0.52));
      const th = 7.2 * s;
      const engaging = p > 0.02 && p < 0.98 && Math.abs(sinA) > 0.55;
      ctx.fillStyle = engaging ? '#ffba66' : cosA > 0.5 ? '#f5d896' : '#a87d3c';
      drawRoundedRect(tx - tw / 2, ty - th / 2, tw, th, 1.5 * s);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 14, 6, 0.58)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  // Carry-tooth collar ring at top of stepped drum
  ctx.fillStyle = '#c49347';
  ctx.fillRect(drumX - 6 * s, drumY - 12 * s, drumW + 12 * s, 9 * s);
  // Active protruding carry pin rotating around top ring
  const pinAng = spinPhase + 1.1;
  const pinCos = Math.cos(pinAng);
  const pinX = cx + Math.sin(pinAng) * (drumW * 0.58);
  const hasCarryNow = reg.carryActive.some((c) => c > 0.12);
  ctx.fillStyle = hasCarryNow ? '#ff7c38' : '#f2d391';
  drawRoundedRect(pinX - 5 * s, drumY - 15 * s, 10 * s, 14 * s, 2 * s);
  ctx.fill();
  if (hasCarryNow) {
    ctx.shadowColor = '#ff7c38';
    ctx.shadowBlur = 12 * s;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Flanking vertical Setting Slide shafts (left & right of drum)
  const slidePositions = [
    { x: cavX + 24 * s, digit: OPERAND[2], label: '2', side: 'L' },
    { x: cavX + 44 * s, digit: OPERAND[3], label: '8', side: 'L' },
    { x: cavX + cavW - 44 * s, digit: OPERAND[4], label: '4', side: 'R' },
    { x: cavX + cavW - 24 * s, digit: OPERAND[5], label: '7', side: 'R' },
  ];

  for (let idx = 0; idx < slidePositions.length; idx++) {
    const sp = slidePositions[idx];
    // Vertical steel slide square rod
    ctx.fillStyle = '#535863';
    ctx.fillRect(sp.x - 2.5 * s, cavY + 18 * s, 5 * s, cavH - 36 * s);

    // Follower pinion gear riding at height corresponding to operand digit (0..9)
    const gearY = drumY + 12 * s + (9 - sp.digit) * ((drumH - 24 * s) / 9);
    const activeGlow = reg.engagements[idx + 2];

    // Pinion brass gear teeth
    ctx.fillStyle = activeGlow > 0.15 ? '#ffb14a' : '#b7bec9';
    drawRoundedRect(sp.x - 8 * s, gearY - 6 * s, 16 * s, 12 * s, 2 * s);
    ctx.fill();
    ctx.strokeStyle = '#181a1f';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Engaged tick line bridging to drum when sweeping
    if (activeGlow > 0.12) {
      ctx.strokeStyle = `rgba(255, 178, 72, ${clamp(activeGlow, 0, 1)})`;
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(sp.x + (sp.side === 'L' ? 8 * s : -8 * s), gearY);
      ctx.lineTo(cx + (sp.side === 'L' ? -drumW * 0.49 : drumW * 0.49), gearY);
      ctx.stroke();
    }

    // Small digit cap badge
    ctx.fillStyle = '#1b1d23';
    drawRoundedRect(sp.x - 7.5 * s, cavY + cavH - 18 * s, 15 * s, 13 * s, 2 * s);
    ctx.fill();
    ctx.fillStyle = '#e6c27a';
    ctx.font = `600 ${Math.round(9.5 * s)}px "Inter Var", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sp.label, sp.x, cavY + cavH - 11.5 * s);
  }

  ctx.restore();

  // Machined cutaway brass bevel frame
  ctx.strokeStyle = 'rgba(217, 168, 91, 0.55)';
  ctx.lineWidth = 1.6 * s;
  drawRoundedRect(cavX, cavY, cavW, cavH, 6 * s);
  ctx.stroke();

  // Small brass plaque under cutaway: SETTING SLIDES 002847
  const plaqueY = bodyBot - 60 * s;
  ctx.fillStyle = '#1a1b1f';
  drawRoundedRect(cx - 78 * s, plaqueY, 156 * s, 20 * s, 3 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 168, 91, 0.36)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(236, 232, 223, 0.8)';
  ctx.font = `600 ${Math.round(9.5 * s)}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SETTING SLIDES · 002847', cx, plaqueY + 10.5 * s);

  // Clean front label & counter badge tucked right below brass collar divider (never occluded by crank!)
  ctx.fillStyle = 'rgba(217, 168, 91, 0.88)';
  ctx.font = `600 ${Math.round(9 * s)}px "Inter Var", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('RESULT REGISTER', cavX + 2 * s, bodyTop + 18 * s);

  const ctrX = cavX + cavW - 60 * s;
  const ctrY = bodyTop + 9 * s;
  ctx.fillStyle = '#14161a';
  drawRoundedRect(ctrX, ctrY, 60 * s, 18 * s, 2.5 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 168, 91, 0.52)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#f4cf88';
  ctx.font = `600 ${Math.round(9.5 * s)}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`CTR  0${reg.completedTurns}`, ctrX + 30 * s, ctrY + 9.5 * s);

  // Upper Result Register Collar (wider machined band holding 6 rolling digit windows)
  const collarW = bodyW * 1.12;
  const collarH2 = 68 * s;
  const collarTop2 = bodyTop - collarH2;
  const collarGrad = ctx.createLinearGradient(cx - collarW / 2, 0, cx + collarW / 2, 0);
  collarGrad.addColorStop(0, '#181a1f');
  collarGrad.addColorStop(0.18, '#383d47');
  collarGrad.addColorStop(0.42, '#23262d');
  collarGrad.addColorStop(0.75, '#424752');
  collarGrad.addColorStop(1, '#121317');
  ctx.fillStyle = collarGrad;
  drawRoundedRect(cx - collarW / 2, collarTop2, collarW, collarH2, 7 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 168, 91, 0.5)';
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();

  // Brushed brass divider trim line under collar
  ctx.fillStyle = '#d9a85b';
  ctx.fillRect(cx - collarW / 2 + 6 * s, bodyTop - 2 * s, collarW - 12 * s, 2.5 * s);

  // 6 Result Register Digit Windows
  const winW = 31 * s;
  const winH = 38 * s;
  const winGap = 5.5 * s;
  const totalWinW = 6 * winW + 5 * winGap;
  const winStartX = cx - totalWinW / 2;
  const winY = collarTop2 + 19 * s;

  for (let i = 0; i < 6; i++) {
    const wx = winStartX + i * (winW + winGap);
    const dFloat = reg.digits[i];
    const carry = reg.carryActive[i];
    const dLow = Math.floor(dFloat) % 10;
    const dHigh = (dLow + 1) % 10;
    const frac = dFloat - Math.floor(dFloat);

    // Aperture bezel
    ctx.fillStyle = '#090a0c';
    drawRoundedRect(wx, winY, winW, winH, 3 * s);
    ctx.fill();

    // Rolling digit drum inside clip
    ctx.save();
    drawRoundedRect(wx + 1, winY + 1, winW - 2, winH - 2, 2.5 * s);
    ctx.clip();

    // Subtle curved drum lighting
    const drumBg = ctx.createLinearGradient(0, winY, 0, winY + winH);
    drumBg.addColorStop(0, '#07080a');
    drumBg.addColorStop(0.5, carry > 0.15 ? '#2f1c0f' : '#181a1f');
    drumBg.addColorStop(1, '#07080a');
    ctx.fillStyle = drumBg;
    ctx.fillRect(wx, winY, winW, winH);

    ctx.font = `700 ${Math.round(23 * s)}px "Mona Sans Var", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const midY = winY + winH / 2 + 1 * s;
    const rollDist = 28 * s;

    ctx.fillStyle = p >= 0.999 ? '#f4cf88' : carry > 0.15 ? '#ff9d52' : '#f2eee4';
    ctx.fillText(String(dLow), wx + winW / 2, midY - frac * rollDist);
    if (frac > 0.02) {
      ctx.fillStyle = carry > 0.15 ? '#ffb973' : '#e6e0d4';
      ctx.fillText(String(dHigh), wx + winW / 2, midY + (1 - frac) * rollDist);
    }

    ctx.restore();

    // Bezel highlight (glows amber during carry, brass-gold when settled at final sum)
    ctx.strokeStyle =
      p >= 0.999
        ? 'rgba(244, 207, 136, 0.92)'
        : carry > 0.12
          ? `rgba(255, 136, 56, ${0.55 + carry * 0.45})`
          : 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = (p >= 0.999 || carry > 0.12 ? 1.8 : 1.0) * s;
    drawRoundedRect(wx, winY, winW, winH, 3 * s);
    ctx.stroke();

    // Little carry indicator chevron arrow between windows pointing left
    if (i > 0 && carry > 0.15) {
      const ax = wx - winGap / 2;
      const ay = winY - 6 * s;
      ctx.strokeStyle = `rgba(255, 136, 56, ${carry})`;
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(ax + 7 * s, ay + 2 * s);
      ctx.quadraticCurveTo(ax, ay - 9 * s, ax - 7 * s, ay + 2 * s);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 136, 56, ${carry})`;
      ctx.beginPath();
      ctx.moveTo(ax - 7 * s, ay + 2 * s);
      ctx.lineTo(ax - 2 * s, ay - 1 * s);
      ctx.lineTo(ax - 5 * s, ay - 5 * s);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Top knurled cap dome & rotating Crank Arm
  const capY = collarTop2 - 34 * s;
  const capW = bodyW * 0.62;
  const capH = 26 * s;

  // Neck shaft linking collar to cap
  ctx.fillStyle = '#2a2d34';
  ctx.fillRect(cx - 28 * s, capY + 12 * s, 56 * s, 26 * s);

  // Circular crank track ring (subtle orbital reference)
  const crankOrbitRX = 128 * s;
  const crankOrbitRY = 34 * s;
  const crankCenterY = capY - 2 * s;

  ctx.save();
  ctx.strokeStyle = 'rgba(217, 168, 91, 0.24)';
  ctx.setLineDash([4 * s, 5 * s]);
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.ellipse(cx, crankCenterY, crankOrbitRX, crankOrbitRY, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Swept rotation trail arc showing crank motion during turn
  const trailSpan = clamp(reg.turnFrac, 0, 1) * Math.PI * 2;
  const crankAngle = reg.drumAngle + 0.55; // parked right-front at 0
  if (p > 0.01 && p < 0.99) {
    ctx.strokeStyle = 'rgba(245, 178, 72, 0.85)';
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    for (let k = 0; k <= 36; k++) {
      const a = crankAngle - trailSpan * (1 - k / 36);
      const px = cx + Math.cos(a) * crankOrbitRX;
      const py = crankCenterY + Math.sin(a) * crankOrbitRY;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Compute handle tip in 3/4 oval projection
  const handleX = cx + Math.cos(crankAngle) * crankOrbitRX;
  const handleY = crankCenterY + Math.sin(crankAngle) * crankOrbitRY;
  const handleFront = Math.sin(crankAngle) >= 0;

  function drawCrankArmAndKnob() {
    // Tapered chrome crank arm
    ctx.save();
    ctx.strokeStyle = '#9aa1ad';
    ctx.lineWidth = 11 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, crankCenterY);
    ctx.lineTo(handleX, handleY);
    ctx.stroke();

    ctx.strokeStyle = '#eef0f4';
    ctx.lineWidth = 3.6 * s;
    ctx.beginPath();
    ctx.moveTo(cx, crankCenterY - 2 * s);
    ctx.lineTo(handleX, handleY - 2 * s);
    ctx.stroke();

    // Vertical post + sculpted bakelite teardrop knob
    const postH = 38 * s;
    ctx.strokeStyle = '#cfd4dd';
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.moveTo(handleX, handleY);
    ctx.lineTo(handleX, handleY - postH + 10 * s);
    ctx.stroke();

    const kGrad = ctx.createRadialGradient(
      handleX - 5 * s,
      handleY - postH - 6 * s,
      3 * s,
      handleX,
      handleY - postH,
      19 * s
    );
    kGrad.addColorStop(0, '#5a5f69');
    kGrad.addColorStop(0.5, '#1d1f24');
    kGrad.addColorStop(1, '#08090c');
    ctx.fillStyle = kGrad;
    ctx.beginPath();
    ctx.ellipse(handleX, handleY - postH, 16 * s, 21 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(217, 168, 91, 0.45)';
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
    ctx.restore();
  }

  if (!handleFront) drawCrankArmAndKnob();

  // Central machined cap disk
  const capGrad = ctx.createLinearGradient(cx - capW / 2, 0, cx + capW / 2, 0);
  capGrad.addColorStop(0, '#14161a');
  capGrad.addColorStop(0.35, '#3b3f49');
  capGrad.addColorStop(0.7, '#22252b');
  capGrad.addColorStop(1, '#0d0e11');
  ctx.fillStyle = capGrad;
  drawRoundedRect(cx - capW / 2, capY, capW, capH, 6 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Brass crank pivot hub
  ctx.fillStyle = '#d9a85b';
  ctx.beginPath();
  ctx.ellipse(cx, crankCenterY, 22 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#473419';
  ctx.beginPath();
  ctx.ellipse(cx, crankCenterY, 9 * s, 3.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  if (handleFront) drawCrankArmAndKnob();
}

// Right-side clean schematic showing stepped-drum column teeth & carry ripple bars
function drawColumnSchematic(x, y, w, h, reg, p) {
  ctx.save();
  // Panel surface
  ctx.fillStyle = 'rgba(15, 16, 20, 0.78)';
  drawRoundedRect(x, y, w, h, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 168, 91, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Header
  ctx.fillStyle = 'rgba(217, 168, 91, 0.85)';
  ctx.font = '600 9.5px "Inter Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('COLUMN ENGAGEMENT & CARRY', x + 16, y + 14);

  const labels = ['10⁵', '10⁴', '10³', '10²', '10¹', '10⁰'];
  const chartTop = y + 48;
  const chartH = h - 134;
  const colGap = 10;
  const colW = (w - 32 - colGap * 5) / 6;

  // Baseline grid ticks (0..9)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  for (let r = 0; r <= 9; r += 3) {
    const ry = chartTop + chartH - (r / 9) * chartH;
    ctx.beginPath();
    ctx.moveTo(x + 14, ry);
    ctx.lineTo(x + w - 14, ry);
    ctx.stroke();
  }

  for (let i = 0; i < 6; i++) {
    const cx = x + 16 + i * (colW + colGap);
    const val = reg.digits[i];
    const carry = reg.carryActive[i];
    const eng = reg.engagements[i];

    // Background well
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    drawRoundedRect(cx, chartTop, colW, chartH, 2);
    ctx.fill();

    // Stacked horizontal tooth bars representing current column digit height
    const litCount = Math.round(val);
    const segH = (chartH - 18) / 9;
    for (let t = 0; t < 9; t++) {
      const sy = chartTop + chartH - 4 - (t + 1) * segH;
      const isLit = t < litCount;
      ctx.fillStyle = isLit
        ? carry > 0.14
          ? '#ff853d'
          : p >= 0.999
            ? '#f2ca7d'
            : '#c79950'
        : 'rgba(255, 255, 255, 0.07)';
      ctx.fillRect(cx + 3, sy + 2, colW - 6, Math.max(4, segH - 4));
    }

    // Engagement marker diamond floating beside active column
    if (eng > 0.1) {
      ctx.fillStyle = '#ff9848';
      ctx.fillRect(cx + 2, chartTop - 10, colW - 4, 4);
    }

    // Column power label
    ctx.fillStyle = carry > 0.14 ? '#ff9848' : 'rgba(236, 232, 223, 0.55)';
    ctx.font = '600 9.5px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labels[i], cx + colW / 2, chartTop + chartH + 10);

    // Current digit value under label
    ctx.fillStyle = p >= 0.999 ? '#f4cf88' : '#ece8df';
    ctx.font = '700 13px "Mona Sans Var", sans-serif';
    ctx.fillText(String(Math.floor(val) % 10), cx + colW / 2, chartTop + chartH + 28);

    // Carry arc leaping left across top of adjacent column
    if (i > 0 && carry > 0.12) {
      const prevCx = cx - colGap - colW / 2;
      const curCx = cx + colW / 2;
      ctx.strokeStyle = `rgba(255, 132, 56, ${carry})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(curCx, chartTop - 6);
      ctx.quadraticCurveTo((prevCx + curCx) / 2, chartTop - 24, prevCx, chartTop - 6);
      ctx.stroke();
    }
  }

  // Bottom equation footer
  const eqY = y + h - 42;
  ctx.strokeStyle = 'rgba(217, 168, 91, 0.2)';
  ctx.beginPath();
  ctx.moveTo(x + 16, eqY);
  ctx.lineTo(x + w - 16, eqY);
  ctx.stroke();

  const sumStr = String(reg.displayVal).padStart(6, '0');
  const eqLeft =
    p <= 0.001
      ? '000000 + 2847×0'
      : p >= 0.999
        ? '2847 × 2 TURNS'
        : '2847 + 2847 (CARRY)';
  ctx.fillStyle = 'rgba(236, 232, 223, 0.55)';
  ctx.font = '600 9.5px "Inter Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(eqLeft, x + 16, eqY + 21);

  ctx.fillStyle = p >= 0.999 ? '#f4cf88' : '#ece8df';
  ctx.font = '700 15px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${p > 0.01 && p < 0.99 ? '→ ' : '= '}${sumStr}`, x + w - 16, eqY + 21);

  ctx.restore();
}

function updateHUD(reg, p) {
  let phaseLabel = '00 · ZEROED RINGS';
  if (p >= 0.96) phaseLabel = '02 · SUM SETTLED';
  else if (p > 0.04) phaseLabel = '01 · MID-CRANK SHIFT';

  outPhase.textContent = phaseLabel;
  outSum.textContent = String(reg.displayVal).padStart(6, '0');
  const deg = Math.round((p * TURNS * 360) % 360);
  const shownDeg = p >= 0.999 ? 360 : deg;
  outAngle.textContent = `${shownDeg}° · T${reg.completedTurns}`;
  outBar.style.width = `${(p * 100).toFixed(1)}%`;
  outEq.textContent = `0 + 2847×${reg.completedTurns}`;
}

function render() {
  const p = clamp(state.progress, 0, 1);
  const reg = computeRegister(p);

  drawBackdrop();

  // Adaptive composition keeping left editorial column totally clear
  const compact = vw < 760;
  if (compact) {
    const s = Math.min(vw / 420, vh / 640) * 0.92;
    drawCurtaBody(vw * 0.5, vh * 0.54, s, reg, p);
  } else {
    const artLeft = Math.max(365, vw * 0.31);
    const artWidth = vw - artLeft - 36;
    const showSchematic = artWidth >= 560;
    const s = clamp(Math.min(artWidth / (showSchematic ? 760 : 420), vh / 610), 0.58, 1.12);

    const curtaX = showSchematic ? artLeft + artWidth * 0.31 : artLeft + artWidth * 0.5;
    const curtaY = vh * 0.54;
    drawCurtaBody(curtaX, curtaY, s, reg, p);

    if (showSchematic) {
      const schW = Math.min(310, artWidth * 0.42);
      const schH = Math.min(392, vh * 0.62);
      const schX = vw - schW - Math.max(40, vw * 0.038);
      const schY = (vh - schH) / 2 + 12;
      drawColumnSchematic(schX, schY, schW, schH, reg, p);
    }
  }

  updateHUD(reg, p);
}

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render();
}

async function init() {
  buildGrain();
  await Promise.all([
    document.fonts.load('700 28px "Mona Sans Var"'),
    document.fonts.load('600 12px "Inter Var"'),
  ]);
  await document.fonts.ready;

  resize();
  window.addEventListener('resize', resize);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    state.progress = 1;
    render();
    return;
  }

  gsap.to(state, {
    progress: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: render,
  });
}

init();
