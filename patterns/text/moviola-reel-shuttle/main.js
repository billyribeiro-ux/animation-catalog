import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const FRAMES = [
  { id: 7, key: '4820+07', label: 'SC 04 · SLATE', img: '/assets/abstract-01.jpg' },
  { id: 8, key: '4820+08', label: 'SC 04 · WIDE', img: '/assets/abstract-05.jpg' },
  { id: 9, key: '4820+09', label: 'SC 04 · PAN L', img: '/assets/abstract-02.jpg' },
  { id: 10, key: '4820+10', label: 'SC 04 · CLOSE', img: '/assets/abstract-07.jpg' },
  { id: 11, key: '4820+11', label: 'SYNC BEEP', img: '/assets/abstract-03.jpg', beep: true },
  { id: 12, key: '4820+12', label: 'TITLE CARD', titleCard: true },
  { id: 13, key: '4820+13', label: 'BLACK LEADER', leader: true },
  { id: 14, key: '4820+14', label: 'SC 05 · OPEN', img: '/assets/abstract-08.jpg' },
];

const filmCanvas = document.getElementById('film-canvas');
const fCtx = filmCanvas.getContext('2d');
const soundCanvas = document.getElementById('sound-canvas');
const sCtx = soundCanvas.getContext('2d');

const reelLeft = document.getElementById('reel-left');
const reelRight = document.getElementById('reel-right');
const packLeft = document.getElementById('pack-left');
const packRight = document.getElementById('pack-right');
const leverArm = document.getElementById('lever-arm');
const shuttleLabel = document.getElementById('shuttle-label');
const modeLed = document.getElementById('mode-led');
const modeText = document.getElementById('mode-text');
const gateFrame = document.getElementById('gate-frame');
const gateTag = document.getElementById('gate-tag');
const squeakBadge = document.getElementById('squeak-badge');
const scopeDb = document.getElementById('scope-db');
const noteText = document.getElementById('note-text');
const noteSub = document.getElementById('note-sub');
const cKey = document.getElementById('c-key');
const cFps = document.getElementById('c-fps');
const cWeave = document.getElementById('c-weave');
const cPct = document.getElementById('c-pct');
const leftFt = document.getElementById('left-ft');
const rightFt = document.getElementById('right-ft');
const progressFill = document.getElementById('progress-fill');

// Preload local abstract stills for the film frames
const imgMap = new Map();
function loadImages() {
  const jobs = FRAMES.filter((f) => f.img).map(
    (f) =>
      new Promise((resolve) => {
        const im = new Image();
        im.onload = () => {
          imgMap.set(f.img, im);
          resolve();
        };
        im.onerror = () => resolve();
        im.src = f.img;
      })
  );
  return Promise.all(jobs);
}

let fw = 1192;
let fh = 300;
let sw = 680;
let sh = 86;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const fRect = filmCanvas.parentElement.getBoundingClientRect();
  fw = Math.max(420, Math.round(fRect.width));
  fh = Math.max(200, Math.round(fRect.height));
  filmCanvas.width = Math.round(fw * dpr);
  filmCanvas.height = Math.round(fh * dpr);
  fCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const sRect = soundCanvas.parentElement.getBoundingClientRect();
  sw = Math.max(260, Math.round(sRect.width));
  sh = Math.max(60, Math.round(sRect.height));
  soundCanvas.width = Math.round(sw * dpr);
  soundCanvas.height = Math.round(sh * dpr);
  sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Compute shuttle physics curve across p in [0, 1]
// 0.00 -> forward run at frame index 1.0 (frame 008, SC 04 WIDE) at +24 fps
// 0.48 -> whipped back-shuttle reverse through frame index 3.35 at -72 fps (heavy blur + squeak!)
// 1.00 -> gently rocked & locked dead center on frame index 5.0 (frame 012, FINAL CUT title card)
function sampleShuttle(p) {
  const t = Math.max(0, Math.min(1, p));
  if (t <= 0.25) {
    // Forward run from frame 8 -> 13.6
    const u = t / 0.25;
    return {
      framePos: 1.0 + u * 4.4,
      vel: 24 + u * 18,
      blur: u * 0.28,
      squeak: u * 0.22,
      jitter: u * 1.4,
    };
  }
  if (t <= 0.66) {
    // Hard reverse back-shuttle scrub peaking around t = 0.48
    const u = (t - 0.25) / 0.41;
    const bell = Math.sin(u * Math.PI);
    return {
      framePos: 5.4 - u * 2.9,
      vel: -18 - bell * 56,
      blur: 0.25 + bell * 0.85,
      squeak: 0.30 + bell * 0.70,
      jitter: 1.2 + bell * 4.2,
    };
  }
  // Careful hand-rock forward & lock onto frame 5.0 (index 5 = frame 12 FINAL CUT)
  const u = (t - 0.66) / 0.34;
  const easeOut = 1 - Math.pow(1 - u, 3);
  const settle = Math.exp(-u * 6.5) * Math.sin(u * 14) * 0.04;
  const vel = (1 - easeOut) * 32;
  return {
    framePos: 2.5 + easeOut * 2.5 + settle,
    vel: u > 0.94 ? 0 : vel,
    blur: Math.max(0, (1 - u * 1.25) * 0.35),
    squeak: Math.max(0, (1 - u * 1.35) * 0.25),
    jitter: Math.max(0, (1 - u * 1.3) * 1.8),
  };
}

function drawSingleStrip(offsetX, offsetY, frameW, alpha, isLocked) {
  const stripTop = 20 + offsetY;
  const stripH = fh - 40;
  const frameH = stripH - 76;
  const frameTop = stripTop + 34;

  fCtx.save();
  fCtx.globalAlpha = alpha;

  // Celluloid strip ribbon
  fCtx.fillStyle = '#151311';
  fCtx.fillRect(0, stripTop, fw, stripH);

  // Top & bottom subtle rim rules
  fCtx.fillStyle = 'rgba(239, 230, 210, 0.14)';
  fCtx.fillRect(0, stripTop, fw, 1);
  fCtx.fillRect(0, stripTop + stripH - 1, fw, 1);

  const center = fw * 0.5;
  const pitch = frameW + 24;

  // Draw frames across visible width
  FRAMES.forEach((frame, idx) => {
    const cx = center + (idx - offsetX) * pitch;
    const fx = cx - frameW * 0.5;
    if (fx > fw + 60 || fx + frameW < -60) return;

    // Sprocket holes (4 per frame, top & bottom)
    fCtx.fillStyle = '#070605';
    for (let s = 0; s < 5; s++) {
      const sx = fx + 12 + s * ((frameW - 24) / 4) - 9;
      fCtx.beginPath();
      fCtx.roundRect(sx, stripTop + 10, 18, 14, 3);
      fCtx.roundRect(sx, stripTop + stripH - 24, 18, 14, 3);
      fCtx.fill();
    }

    // Edge keycode ink
    fCtx.fillStyle = 'rgba(245, 185, 91, 0.72)';
    fCtx.font = '600 9px "Inter Var", system-ui, sans-serif';
    fCtx.textAlign = 'left';
    fCtx.fillText(frame.key, fx + 4, stripTop + stripH - 31);

    // Variable-area optical soundtrack stripe right edge under picture
    fCtx.strokeStyle = 'rgba(239, 230, 210, 0.44)';
    fCtx.lineWidth = 1.2;
    fCtx.beginPath();
    for (let wx = fx + 84; wx < fx + frameW - 6; wx += 4) {
      const wave = Math.sin(wx * 0.19 + idx * 2.1) * (frame.titleCard ? 0.6 : 4.2);
      if (wx === fx + 84) fCtx.moveTo(wx, stripTop + stripH - 34 + wave);
      else fCtx.lineTo(wx, stripTop + stripH - 34 + wave);
    }
    fCtx.stroke();

    // Frame aperture window
    fCtx.save();
    fCtx.beginPath();
    fCtx.roundRect(fx, frameTop, frameW, frameH, 4);
    fCtx.clip();

    if (frame.titleCard) {
      // Hero Title Card Frame: FINAL CUT
      const bg = fCtx.createRadialGradient(cx, frameTop + frameH * 0.5, 16, cx, frameTop + frameH * 0.5, frameW * 0.6);
      bg.addColorStop(0, '#231e19');
      bg.addColorStop(1, '#090807');
      fCtx.fillStyle = bg;
      fCtx.fillRect(fx, frameTop, frameW, frameH);

      // Hairline editorial border inside frame
      fCtx.strokeStyle = isLocked ? 'rgba(57, 224, 145, 0.68)' : 'rgba(239, 230, 210, 0.36)';
      fCtx.lineWidth = 1.2;
      fCtx.strokeRect(fx + 14, frameTop + 14, frameW - 28, frameH - 28);

      fCtx.fillStyle = isLocked ? '#39e091' : '#f5b95b';
      fCtx.font = '600 10px "Inter Var", system-ui, sans-serif';
      fCtx.textAlign = 'center';
      fCtx.fillText('SCENE 04  ·  TAKE 03', cx, frameTop + 38);

      fCtx.fillStyle = '#f4edde';
      fCtx.font = '800 46px "Mona Sans Var", "Inter Var", system-ui, sans-serif';
      fCtx.fillText('FINAL CUT', cx, frameTop + frameH * 0.5 + 16);

      fCtx.fillStyle = 'rgba(239, 230, 210, 0.66)';
      fCtx.font = '500 10px "Inter Var", system-ui, sans-serif';
      fCtx.fillText('SPLICE LOCK  ·  KEYCODE 4820+12', cx, frameTop + frameH - 26);

      // Wax-pencil red splice arrow mark at top-left corner
      fCtx.strokeStyle = '#ff5938';
      fCtx.lineWidth = 2;
      fCtx.beginPath();
      fCtx.moveTo(fx + 22, frameTop + 26);
      fCtx.lineTo(fx + 38, frameTop + 42);
      fCtx.moveTo(fx + 38, frameTop + 26);
      fCtx.lineTo(fx + 22, frameTop + 42);
      fCtx.stroke();
    } else if (frame.leader) {
      fCtx.fillStyle = '#12100d';
      fCtx.fillRect(fx, frameTop, frameW, frameH);
      fCtx.strokeStyle = 'rgba(239, 230, 210, 0.25)';
      fCtx.lineWidth = 1;
      fCtx.beginPath();
      fCtx.moveTo(fx, frameTop);
      fCtx.lineTo(fx + frameW, frameTop + frameH);
      fCtx.moveTo(fx + frameW, frameTop);
      fCtx.lineTo(fx, frameTop + frameH);
      fCtx.stroke();
      fCtx.fillStyle = 'rgba(239, 230, 210, 0.45)';
      fCtx.font = '600 14px "Inter Var", system-ui, sans-serif';
      fCtx.textAlign = 'center';
      fCtx.fillText('HEAD LEADER', cx, frameTop + frameH * 0.5 + 5);
    } else {
      const im = imgMap.get(frame.img);
      if (im) {
        // Cover fit photography inside film frame
        const imgAspect = im.width / im.height;
        const boxAspect = frameW / frameH;
        let dw = frameW;
        let dh = frameH;
        let dx = fx;
        let dy = frameTop;
        if (imgAspect > boxAspect) {
          dw = frameH * imgAspect;
          dx = fx - (dw - frameW) * 0.5;
        } else {
          dh = frameW / imgAspect;
          dy = frameTop - (dh - frameH) * 0.5;
        }
        fCtx.drawImage(im, dx, dy, dw, dh);
      } else {
        fCtx.fillStyle = '#26211c';
        fCtx.fillRect(fx, frameTop, frameW, frameH);
      }

      // Warm celluloid subtle grade & label band
      fCtx.fillStyle = 'rgba(18, 12, 6, 0.28)';
      fCtx.fillRect(fx, frameTop, frameW, frameH);

      fCtx.fillStyle = 'rgba(12, 10, 8, 0.72)';
      fCtx.fillRect(fx + 10, frameTop + frameH - 30, 124, 20);
      fCtx.fillStyle = '#efe6d2';
      fCtx.font = '600 10px "Inter Var", system-ui, sans-serif';
      fCtx.textAlign = 'left';
      fCtx.fillText(frame.label, fx + 18, frameTop + frameH - 16);

      if (frame.beep) {
        fCtx.strokeStyle = '#ff5938';
        fCtx.lineWidth = 2;
        fCtx.beginPath();
        fCtx.arc(cx, frameTop + frameH * 0.5, 28, 0, Math.PI * 2);
        fCtx.stroke();
        fCtx.fillStyle = '#ff5938';
        fCtx.font = '700 14px "Inter Var", system-ui, sans-serif';
        fCtx.textAlign = 'center';
        fCtx.fillText('2-POP', cx, frameTop + frameH * 0.5 + 5);
      }
    }

    fCtx.restore();

    // Crisp frame separation border
    fCtx.strokeStyle = 'rgba(239, 230, 210, 0.22)';
    fCtx.lineWidth = 1;
    fCtx.strokeRect(fx, frameTop, frameW, frameH);
  });

  fCtx.restore();
}

function drawSoundWave(state, p, isLocked) {
  sCtx.clearRect(0, 0, sw, sh);
  const midY = sh * 0.63;

  // Center line
  sCtx.strokeStyle = 'rgba(239, 230, 210, 0.14)';
  sCtx.lineWidth = 1;
  sCtx.beginPath();
  sCtx.moveTo(16, midY);
  sCtx.lineTo(sw - 16, midY);
  sCtx.stroke();

  if (isLocked) {
    sCtx.strokeStyle = '#39e091';
    sCtx.lineWidth = 2;
    sCtx.beginPath();
    sCtx.moveTo(16, midY);
    sCtx.lineTo(sw - 16, midY);
    sCtx.stroke();
    return;
  }

  const amp = 5 + state.squeak * 16;
  const freq = state.vel < 0 ? 0.24 : 0.08;
  sCtx.strokeStyle = state.squeak > 0.45 ? '#ff5938' : '#f5b95b';
  sCtx.lineWidth = state.squeak > 0.45 ? 1.8 : 1.6;
  sCtx.beginPath();

  for (let x = 16; x <= sw - 16; x += 3) {
    const nx = (x - 16) / (sw - 32);
    const env = Math.sin(nx * Math.PI);
    const noise =
      Math.sin(x * freq + p * 85) * 0.65 +
      Math.sin(x * freq * 2.9 - p * 140) * 0.35;
    const spike = state.squeak > 0.4 ? Math.sin(x * 0.42 + p * 220) * state.squeak * 0.45 : 0;
    const y = midY + (noise + spike) * amp * (0.28 + env * 0.72);
    if (x === 16) sCtx.moveTo(x, y);
    else sCtx.lineTo(x, y);
  }
  sCtx.stroke();
}

let lastP = 0;

function render(p) {
  lastP = Math.max(0, Math.min(1, p));
  const state = sampleShuttle(lastP);
  const isLocked = lastP >= 0.94;
  const isBackShuttle = state.vel < -15;

  // Render filmstrip canvas with directional horizontal blur ghosts during shuttle
  fCtx.clearRect(0, 0, fw, fh);
  const frameW = 324;
  const jitterY = isLocked ? 0 : Math.sin(lastP * 170) * state.jitter;

  if (state.blur > 0.14) {
    const ghostCount = isBackShuttle ? 7 : 3;
    const spread = state.blur * 0.56 * (state.vel < 0 ? 1 : -1);
    for (let g = ghostCount; g >= 1; g--) {
      const frac = g / ghostCount;
      const alpha = (1 - frac) * 0.36;
      drawSingleStrip(state.framePos + frac * spread, jitterY * (0.4 + frac * 0.6), frameW, alpha, false);
    }
  }
  drawSingleStrip(state.framePos, jitterY, frameW, 1, isLocked);

  // Subtle horizontal speed-streak lines across film during fast back-shuttle
  if (isBackShuttle) {
    fCtx.save();
    fCtx.strokeStyle = `rgba(255, 224, 168, ${(state.blur * 0.28).toFixed(2)})`;
    fCtx.lineWidth = 1.4;
    for (let i = 0; i < 14; i++) {
      const ly = 36 + ((i * 37) % (fh - 72));
      const lx = ((lastP * 900 + i * 193) % fw);
      const lw = 80 + (i % 4) * 55;
      fCtx.beginPath();
      fCtx.moveTo(lx, ly);
      fCtx.lineTo(lx + lw, ly);
      fCtx.stroke();
    }
    fCtx.restore();
  }

  // Soft side vignette darkening frames outside the illuminated viewing gate
  const leftV = fCtx.createLinearGradient(0, 0, fw * 0.38, 0);
  leftV.addColorStop(0, 'rgba(10, 9, 8, 0.72)');
  leftV.addColorStop(1, 'rgba(10, 9, 8, 0)');
  fCtx.fillStyle = leftV;
  fCtx.fillRect(0, 0, fw * 0.38, fh);

  const rightV = fCtx.createLinearGradient(fw * 0.62, 0, fw, 0);
  rightV.addColorStop(0, 'rgba(10, 9, 8, 0)');
  rightV.addColorStop(1, 'rgba(10, 9, 8, 0.72)');
  fCtx.fillStyle = rightV;
  fCtx.fillRect(fw * 0.62, 0, fw * 0.38, fh);

  // Reels spin in exact sync with film position
  const reelDeg = (state.framePos - 1.0) * 142;
  reelLeft.style.transform = `rotate(${reelDeg.toFixed(1)}deg)`;
  reelRight.style.transform = `rotate(${reelDeg.toFixed(1)}deg)`;
  const transferred = Math.max(0, Math.min(1, state.framePos / 6));
  packLeft.setAttribute('r', (39 - transferred * 11).toFixed(1));
  packRight.setAttribute('r', (24 + transferred * 11).toFixed(1));
  leftFt.textContent = `${String(Math.round(52 - transferred * 20)).padStart(3, '0')} FT`;
  rightFt.textContent = `${String(Math.round(12 + transferred * 20)).padStart(3, '0')} FT`;

  // Analog shuttle rocker lever angle
  const leverDeg = Math.max(-54, Math.min(54, state.vel * 0.72));
  leverArm.style.transform = `rotate(${leverDeg.toFixed(1)}deg)`;

  // Optical sound canvas
  drawSoundWave(state, lastP, isLocked);

  // UI chrome & indicators
  const nearestIdx = Math.max(0, Math.min(FRAMES.length - 1, Math.round(state.framePos)));
  cKey.textContent = FRAMES[nearestIdx].key;
  cFps.textContent = `${state.vel >= 0 ? '+' : ''}${Math.round(state.vel)} FPS`;
  cWeave.textContent = `${isLocked ? '0.0' : (Math.abs(jitterY) * 0.9 + 0.2).toFixed(1)} px`;
  cPct.textContent = `${String(Math.round(lastP * 100)).padStart(2, '0')}%`;
  progressFill.style.width = `${(lastP * 100).toFixed(1)}%`;

  squeakBadge.style.opacity = isBackShuttle ? Math.min(1, state.squeak * 1.1).toFixed(2) : '0';

  if (isLocked) {
    modeLed.style.background = '#39e091';
    modeLed.style.boxShadow = '0 0 10px #39e091';
    modeText.textContent = 'Parked · Cut Locked';
    shuttleLabel.textContent = 'Detent · 0 FPS';
    shuttleLabel.style.color = '#39e091';
    gateFrame.style.borderColor = '#39e091';
    gateFrame.style.boxShadow = '0 0 0 1px rgba(0,0,0,0.9), 0 0 38px rgba(57, 224, 145, 0.24)';
    gateTag.textContent = 'Cut Point · Locked';
    gateTag.style.color = '#39e091';
    gateTag.style.borderColor = 'rgba(57, 224, 145, 0.55)';
    scopeDb.textContent = 'Mute · Parked';
    scopeDb.style.color = '#39e091';
    noteText.textContent = 'The splice drops cleanly into the gate — the title card holds rock steady for the mark.';
    noteSub.textContent = 'Frame 012 Locked · Ready for Tape Splice';
    progressFill.style.background = '#39e091';
  } else if (isBackShuttle) {
    modeLed.style.background = '#ff5938';
    modeLed.style.boxShadow = '0 0 10px #ff5938';
    modeText.textContent = `REV ${Math.round(state.vel)} FPS · Back-Shuttle`;
    shuttleLabel.textContent = `Reverse Scrub · ${Math.round(state.vel)} FPS`;
    shuttleLabel.style.color = '#ff5938';
    gateFrame.style.borderColor = '#ff5938';
    gateFrame.style.boxShadow = '0 0 0 1px rgba(0,0,0,0.9), 0 0 34px rgba(255, 89, 56, 0.24)';
    gateTag.textContent = 'Gate · Jitter + Blur';
    gateTag.style.color = '#ff5938';
    gateTag.style.borderColor = 'rgba(255, 89, 56, 0.55)';
    scopeDb.textContent = '+3 dB · Squeak Peak';
    scopeDb.style.color = '#ff5938';
    noteText.textContent = 'Rocking hard into reverse blurs the picture across the gate while the optical head squeaks.';
    noteSub.textContent = 'Hunting Back to the 2-Pop & Splice Mark';
    progressFill.style.background = '#ff5938';
  } else {
    modeLed.style.background = '#f5b95b';
    modeLed.style.boxShadow = '0 0 10px #f5b95b';
    modeText.textContent = `FWD +${Math.round(state.vel)} FPS · Running`;
    shuttleLabel.textContent = `Hand Shuttle · +${Math.round(state.vel)} FPS`;
    shuttleLabel.style.color = '#f5b95b';
    gateFrame.style.borderColor = 'rgba(245, 185, 91, 0.86)';
    gateFrame.style.boxShadow = '0 0 0 1px rgba(0,0,0,0.9), 0 0 38px rgba(245, 185, 91, 0.16)';
    gateTag.textContent = 'Viewing Gate · Live';
    gateTag.style.color = '#f5b95b';
    gateTag.style.borderColor = 'rgba(245, 185, 91, 0.5)';
    scopeDb.textContent = '-12 dB · Sync';
    scopeDb.style.color = '#f5b95b';
    noteText.textContent = 'Editing by hand and ear — running picture forward until the dialogue cue hits the sound head.';
    noteSub.textContent = 'Workprint Reel 04 · Splice Target FR 012';
    progressFill.style.background = '#f5b95b';
  }
}

async function init() {
  resize();
  await Promise.all([
    document.fonts.load('800 46px "Mona Sans Var"'),
    document.fonts.load('600 11px "Inter Var"'),
    loadImages(),
  ]);
  render(0);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    render(1);
    return;
  }

  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.55,
    },
    onUpdate: () => render(proxy.p),
  });

  window.addEventListener('resize', () => {
    resize();
    render(lastP);
  });
}

init();
