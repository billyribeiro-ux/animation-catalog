import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('drumCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const CX = W / 2;
const CY = H / 2;

const dialRotor = document.getElementById('dialRotor');
const dialNeedle = document.getElementById('dialNeedle');
const servoArc = document.getElementById('servoArc');
const lblWash = document.getElementById('lblWash');
const lblRinse = document.getElementById('lblRinse');
const lblSpin = document.getElementById('lblSpin');
const lampWash = document.getElementById('lampWash');
const lampRinse = document.getElementById('lampRinse');
const lampSpin = document.getElementById('lampSpin');
const nameWash = document.getElementById('nameWash');
const nameRinse = document.getElementById('nameRinse');
const nameSpin = document.getElementById('nameSpin');
const lcdTime = document.getElementById('lcdTime');
const lcdRpm = document.getElementById('lcdRpm');
const dirBadge = document.getElementById('dirBadge');
const dirVal = document.getElementById('dirVal');
const angleVal = document.getElementById('angleVal');
const kickerText = document.getElementById('kickerText');
const stageCopy = document.getElementById('stageCopy');
const chassis = document.getElementById('chassis');
const dialProgressArc = document.getElementById('dialProgressArc');
const pills = [...document.querySelectorAll('.step-pill')];

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(t) {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
}

// Precompute drum perforation rings once
const holes = [];
for (let r = 84; r <= 238; r += 26) {
  const count = Math.round(r * 0.24);
  for (let i = 0; i < count; i++) {
    holes.push({ r, a: (i / count) * Math.PI * 2 });
  }
}

function setLamp(lens, label, intensity, color, glow) {
  const v = clamp(intensity);
  lens.style.background = v > 0.1 ? color : '#2f353d';
  lens.style.boxShadow =
    v > 0.1
      ? `0 0 ${Math.round(8 + v * 20)}px ${glow}, inset 0 1px 2px rgba(255,255,255,0.65)`
      : 'inset 0 2px 3px rgba(0,0,0,0.6)';
  lens.style.opacity = String(lerp(0.65, 1, v));
  label.style.color = v > 0.35 ? '#f4f6f8' : '#7b848e';
}

function drawDrum(p) {
  ctx.clearRect(0, 0, W, H);

  const blurMix = smooth((p - 0.62) / 0.34);
  const reverseMix = Math.sin(clamp(p / 0.7) * Math.PI);
  // Subtle micro-vibration during spin
  const vibeX = Math.sin(p * Math.PI * 26) * 4.5 * blurMix;
  const vibeY = Math.cos(p * Math.PI * 30) * 3.0 * blurMix;

  ctx.save();
  ctx.translate(CX + vibeX, CY + vibeY);

  // Outer drop shadow on porcelain front
  ctx.beginPath();
  ctx.arc(0, 14, 344, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fill();

  // Outer brushed aluminum door ring
  const ringGrad = ctx.createLinearGradient(-340, -340, 340, 340);
  ringGrad.addColorStop(0, '#c8ced4');
  ringGrad.addColorStop(0.28, '#4e545c');
  ringGrad.addColorStop(0.54, '#dce1e6');
  ringGrad.addColorStop(0.78, '#2b3036');
  ringGrad.addColorStop(1, '#8c949c');
  ctx.beginPath();
  ctx.arc(0, 0, 336, 0, Math.PI * 2);
  ctx.fillStyle = ringGrad;
  ctx.fill();

  // Dark inner door gasket
  ctx.beginPath();
  ctx.arc(0, 0, 290, 0, Math.PI * 2);
  ctx.fillStyle = '#181c21';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 272, 0, Math.PI * 2);
  ctx.fillStyle = '#252a30';
  ctx.fill();

  // Clip interior drum window
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 260, 0, Math.PI * 2);
  ctx.clip();

  // Drum interior metallic radial background
  const drumBg = ctx.createRadialGradient(-30, -40, 20, 0, 0, 270);
  drumBg.addColorStop(0, '#444b54');
  drumBg.addColorStop(0.55, '#2c3239');
  drumBg.addColorStop(1, '#121519');
  ctx.fillStyle = drumBg;
  ctx.fillRect(-270, -270, 540, 540);

  // Drum rotation angle: clockwise in wash, reversing counter-clockwise in rinse, fast blur in spin
  let angle;
  if (p < 0.5) {
    angle = lerp(0.15, -1.65, p / 0.5);
  } else {
    angle = -1.65 + (p - 0.5) * 28.0;
  }

  // Sharp drum geometry fades as radial motion blur takes over
  const sharpAlpha = 1 - blurMix * 0.88;
  ctx.save();
  ctx.rotate(angle);
  ctx.globalAlpha = sharpAlpha;

  // Stainless steel rear plate ring
  ctx.beginPath();
  ctx.arc(0, 0, 224, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(206, 214, 222, 0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Perforations
  ctx.fillStyle = '#111519';
  for (let i = 0; i < holes.length; i++) {
    const h = holes[i];
    const x = Math.cos(h.a) * h.r;
    const y = Math.sin(h.a) * h.r;
    ctx.beginPath();
    ctx.arc(x, y, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Three curved stainless drum lifters / baffles
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 3);
    const baffleGrad = ctx.createLinearGradient(0, -18, 0, 18);
    baffleGrad.addColorStop(0, '#cfd6de');
    baffleGrad.addColorStop(0.5, '#68717a');
    baffleGrad.addColorStop(1, '#2f353c');
    ctx.fillStyle = baffleGrad;
    ctx.beginPath();
    ctx.roundRect(104, -22, 152, 44, 16);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // High-RPM Spin Motion Blur Vortex
  if (blurMix > 0.04) {
    ctx.save();
    ctx.globalAlpha = blurMix;
    for (let i = 0; i < 24; i++) {
      const r = 46 + i * 9.2;
      const start = angle * (0.4 + (i % 3) * 0.25) + i * 0.9;
      const span = 1.6 + (i % 4) * 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, r, start, start + span);
      const isWarm = i % 5 === 0;
      ctx.strokeStyle = isWarm
        ? `rgba(255, 130, 74, ${0.14 + (i % 3) * 0.09})`
        : `rgba(220, 232, 245, ${0.14 + (i % 4) * 0.09})`;
      ctx.lineWidth = 3.5 + (i % 3) * 3.8;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Blurred ghosted baffle streaks
    for (let k = 0; k < 6; k++) {
      ctx.save();
      ctx.rotate(angle + (k * Math.PI) / 3);
      ctx.beginPath();
      ctx.arc(0, 0, 178, -0.45, 0.45);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 34;
      ctx.stroke();
      ctx.restore();
    }

    // Centrifugal water mist rim
    const mist = ctx.createRadialGradient(0, 0, 140, 0, 0, 258);
    mist.addColorStop(0, 'rgba(255, 110, 48, 0)');
    mist.addColorStop(0.75, 'rgba(220, 238, 255, 0.2)');
    mist.addColorStop(1, 'rgba(255, 115, 58, 0.42)');
    ctx.fillStyle = mist;
    ctx.fillRect(-260, -260, 520, 520);
    ctx.restore();
  }

  // Water & foam inside drum (prominent in wash & rinse, flung to rim in spin)
  const waterLevel = 1 - blurMix * 0.92;
  if (waterLevel > 0.05) {
    ctx.save();
    ctx.globalAlpha = waterLevel;
    const tilt = lerp(-0.32, 0.36, smooth((p - 0.18) / 0.38));
    const waveY = lerp(52, 28, reverseMix);
    ctx.rotate(tilt);

    const wGrad = ctx.createLinearGradient(0, waveY, 0, 260);
    if (p < 0.45) {
      wGrad.addColorStop(0, 'rgba(72, 166, 255, 0.72)');
      wGrad.addColorStop(1, 'rgba(18, 66, 134, 0.9)');
    } else {
      wGrad.addColorStop(0, 'rgba(54, 224, 198, 0.68)');
      wGrad.addColorStop(1, 'rgba(14, 92, 92, 0.88)');
    }
    ctx.beginPath();
    ctx.moveTo(-290, waveY);
    ctx.bezierCurveTo(-120, waveY - 36, 120, waveY + 42, 290, waveY - 12);
    ctx.lineTo(290, 320);
    ctx.lineTo(-290, 320);
    ctx.closePath();
    ctx.fillStyle = wGrad;
    ctx.fill();

    // Sudsy foam crest
    ctx.beginPath();
    ctx.moveTo(-280, waveY);
    ctx.bezierCurveTo(-120, waveY - 36, 120, waveY + 42, 280, waveY - 12);
    ctx.strokeStyle = 'rgba(242, 250, 255, 0.92)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Foam bubbles
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (let i = 0; i < 14; i++) {
      const bx = -200 + i * 31 + Math.sin(p * 12 + i) * 6;
      const by = waveY + Math.sin(i * 1.4 + p * 8) * 14;
      const br = 5 + (i % 4) * 3.5;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Convex glass reflection arcs
  const glass = ctx.createLinearGradient(-220, -240, 180, 180);
  glass.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  glass.addColorStop(0.32, 'rgba(255, 255, 255, 0.06)');
  glass.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  glass.addColorStop(1, 'rgba(255, 255, 255, 0.14)');
  ctx.fillStyle = glass;
  ctx.fillRect(-260, -260, 520, 520);

  ctx.beginPath();
  ctx.arc(0, 0, 224, Math.PI * 1.08, Math.PI * 1.48);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore(); // end interior clip

  // Door handle recess on right edge
  ctx.beginPath();
  ctx.roundRect(272, -52, 42, 104, 16);
  ctx.fillStyle = '#1b1f25';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Chassis vibration speed brackets in spin phase
  if (blurMix > 0.25) {
    ctx.strokeStyle = `rgba(255, 98, 41, ${blurMix * 0.72})`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 358, -0.34, 0.34);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 358, Math.PI - 0.34, Math.PI + 0.34);
    ctx.stroke();
  }

  ctx.restore();
}

function render(progress) {
  const p = clamp(progress);

  // Servo stepped dial angle: -58° (WASH) -> 0° (RINSE) -> +58° (SPIN)
  const dialAngle = lerp(-58, 58, p);
  dialRotor.setAttribute('transform', `rotate(${dialAngle} 130 92)`);
  angleVal.textContent = `${dialAngle > 0 ? '+' : ''}${Math.round(dialAngle)}°`;

  // Progress arc color & dash
  const activeColor = p < 0.35 ? '#2f8fff' : p < 0.7 ? '#16d3b2' : '#ff6229';
  dialNeedle.setAttribute('fill', activeColor);
  dialProgressArc.setAttribute('stroke', activeColor);

  const sweepEnd = Math.PI + lerp(0.08, 1.0, p) * Math.PI;
  const x2 = 130 + 68 * Math.cos((dialAngle - 90) * (Math.PI / 180));
  const y2 = 92 + 68 * Math.sin((dialAngle - 90) * (Math.PI / 180));
  const large = dialAngle > 58 ? 1 : 0;
  dialProgressArc.setAttribute('d', `M 72 56 A 68 68 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`);

  // Mid-advance servo ghost indicator
  const midGlow = Math.sin(clamp((p - 0.2) / 0.6) * Math.PI);
  servoArc.setAttribute('opacity', String(midGlow * 0.92));

  // Hand over status lamps smoothly in sequence
  const wAmt = 1 - smooth((p - 0.14) / 0.28);
  const rAmt = smooth((p - 0.22) / 0.24) * (1 - smooth((p - 0.58) / 0.24));
  const sAmt = smooth((p - 0.64) / 0.28);

  setLamp(lampWash, nameWash, wAmt, '#2f8fff', 'rgba(47,143,255,0.88)');
  setLamp(lampRinse, nameRinse, rAmt, '#16d3b2', 'rgba(22,211,178,0.88)');
  setLamp(lampSpin, nameSpin, sAmt, '#ff6229', 'rgba(255,98,41,0.92)');

  lblWash.setAttribute('fill', wAmt > 0.35 ? '#7bc0ff' : '#6c7680');
  lblRinse.setAttribute('fill', rAmt > 0.35 ? '#6df5dd' : '#6c7680');
  lblSpin.setAttribute('fill', sAmt > 0.35 ? '#ff9f78' : '#6c7680');

  // Time & RPM readout
  const mins = Math.round(lerp(48, 4, p));
  lcdTime.textContent = `00:${String(mins).padStart(2, '0')}`;
  const rpm = Math.round(lerp(400, 1400, smooth((p - 0.35) / 0.65)));
  lcdRpm.textContent = `${rpm} RPM`;
  lcdRpm.style.color = activeColor;

  // Editorial panel sync
  document.documentElement.style.setProperty('--kicker-col', activeColor);
  if (p < 0.33) {
    kickerText.textContent = 'Servo Cycle · Step 01';
    stageCopy.textContent = 'Detent needle locked on Wash 40° while the drum turns clockwise through soapy water and the cobalt lamp holds steady.';
    dirVal.textContent = 'CW · 48 RPM';
    dirBadge.textContent = '↻ CW · WASH 40°';
    pills.forEach((el, i) => (el.className = 'step-pill' + (i === 0 ? ' active-wash' : '')));
  } else if (p < 0.68) {
    kickerText.textContent = 'Servo Cycle · Step 02';
    stageCopy.textContent = 'Servo steps the dial midway into Rinse: the cobalt lamp hands off to cyan as the drum reverses direction with sloshing foam.';
    dirVal.textContent = 'CCW · REVERSE';
    dirBadge.textContent = '↺ CCW · RINSE ADVANCE';
    pills.forEach((el, i) => (el.className = 'step-pill' + (i === 1 ? ' active-rinse' : '')));
  } else {
    kickerText.textContent = 'Servo Cycle · Step 03';
    stageCopy.textContent = 'Dial snaps onto Spin 1400: the amber lamp flares hot and centrifugal force blurs the stainless drum into a high-speed ring.';
    dirVal.textContent = 'CW · 1400 RPM';
    dirBadge.textContent = '◎ 1400 RPM · EXTRACT';
    pills.forEach((el, i) => (el.className = 'step-pill' + (i === 2 ? ' active-spin' : '')));
  }

  // Slight chassis tremble during spin
  const shake = p > 0.72 ? Math.sin(p * Math.PI * 30) * 2.2 * smooth((p - 0.72) / 0.28) : 0;
  chassis.style.transform = `translate3d(${shake.toFixed(2)}px, 0, 0)`;

  drawDrum(p);
}

const proxy = { t: 0 };
render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(0.5);
} else {
  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.t),
  });
}
