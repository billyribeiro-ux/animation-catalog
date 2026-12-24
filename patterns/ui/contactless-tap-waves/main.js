import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const RING_CIRCUMFERENCE = 289.03;
const CHECK_LEN = 64;

const el = {
  card: document.getElementById('frostedCard'),
  cardShadow: document.getElementById('cardShadow'),
  cardSheen: document.getElementById('cardSheen'),
  cardGlow: document.getElementById('cardGlow'),
  waves: [
    document.getElementById('wave1'),
    document.getElementById('wave2'),
    document.getElementById('wave3'),
    document.getElementById('wave4'),
  ],
  screenPulse1: document.getElementById('screenPulse1'),
  screenPulse2: document.getElementById('screenPulse2'),
  nfcGlyph: document.getElementById('nfcGlyph'),
  screenHint: document.getElementById('screenHint'),
  screenApproved: document.getElementById('screenApproved'),
  approveCircle: document.getElementById('approveCircle'),
  approveCheck: document.getElementById('approveCheck'),
  leds: [
    document.getElementById('led1'),
    document.getElementById('led2'),
    document.getElementById('led3'),
    document.getElementById('led4'),
  ],
  statusPill: document.getElementById('statusPill'),
  statusDot: document.getElementById('statusDot'),
  statusText: document.getElementById('statusText'),
  progressFill: document.getElementById('progressFill'),
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function render(p) {
  const t = clamp01(p);

  // Card trajectory:
  // 0.0 -> hovering clearly above & right of terminal
  // 0.5 -> tapped squarely onto the terminal screen over the NFC zone
  // 1.0 -> lifted cleanly down-right clear of the terminal so the approved screen shines unobstructed
  const approach = smooth(0, 0.42, t);
  const depart = smooth(0.62, 0.96, t);

  const cardX = lerp(185, -30, approach) + depart * 228;
  const cardY = lerp(-128, -22, approach) + depart * 158;
  const cardRot = lerp(-16, -1.5, approach) + depart * 13.5;
  const cardScale = lerp(1.06, 0.94, approach) - depart * 0.06;

  el.card.style.transform = `translate(${cardX.toFixed(1)}px, ${cardY.toFixed(1)}px) rotate(${cardRot.toFixed(2)}deg) scale(${cardScale.toFixed(3)})`;

  // Dynamic shadow tightens as card meets terminal
  const shadowOffsetX = lerp(38, 6, approach) + depart * 30;
  const shadowOffsetY = lerp(52, 10, approach) + depart * 34;
  const shadowAlpha = lerp(0.18, 0.42, approach) - depart * 0.16;
  const shadowScale = lerp(0.92, 0.96, approach) - depart * 0.06;
  el.cardShadow.style.transform = `translate(${(cardX + shadowOffsetX).toFixed(1)}px, ${(cardY + shadowOffsetY).toFixed(1)}px) rotate(${cardRot.toFixed(2)}deg) scale(${shadowScale.toFixed(3)})`;
  el.cardShadow.style.opacity = Math.max(0.12, shadowAlpha).toFixed(3);

  // Specular glass sheen sweeps across as card tilts
  const sheenX = lerp(-30, 42, t);
  el.cardSheen.style.transform = `translateX(${sheenX.toFixed(1)}%)`;

  // Tap intensity peaks around p = 0.50
  const tapWave = smooth(0.24, 0.48, t) * (1 - smooth(0.56, 0.82, t));
  el.cardGlow.style.opacity = tapWave.toFixed(3);

  // Concentric SVG ripples radiating outward across the studio surface
  el.waves.forEach((ring, i) => {
    const phase = clamp01((t - 0.18 - i * 0.068) / 0.44);
    const radius = 64 + phase * (195 + i * 44);
    const fade = Math.sin(phase * Math.PI) * (1 - smooth(0.68, 0.88, t));
    ring.setAttribute('r', radius.toFixed(1));
    ring.setAttribute('stroke-width', (6.2 - i * 1.1).toFixed(1));
    ring.setAttribute('opacity', Math.max(0, fade * 0.96).toFixed(3));
  });

  // In-screen ripples & glyph color shift during reading (kept tight inside glyph zone)
  const s1 = smooth(0.28, 0.56, t);
  const s2 = smooth(0.36, 0.64, t);
  el.screenPulse1.style.transform = `scale(${(0.7 + s1 * 0.52).toFixed(3)})`;
  el.screenPulse1.style.opacity = (tapWave * (1 - s1 * 0.35) * 0.95).toFixed(3);
  el.screenPulse2.style.transform = `scale(${(0.65 + s2 * 0.72).toFixed(3)})`;
  el.screenPulse2.style.opacity = (tapWave * (1 - s2 * 0.4) * 0.68).toFixed(3);

  el.nfcGlyph.setAttribute('stroke', tapWave > 0.25 ? '#2dd4bf' : '#f3f6f8');
  el.screenHint.textContent = t < 0.26 ? 'Hold card here' : 'Reading NFC…';

  // LED progress sequence across top bezel of matte terminal
  const approved = smooth(0.62, 0.84, t);
  el.leds.forEach((led, idx) => {
    const lit = t >= 0.26 + idx * 0.12;
    if (approved > 0.5) {
      led.style.background = '#34d399';
      led.style.boxShadow = '0 0 8px rgba(52,211,153,0.9)';
    } else if (lit) {
      led.style.background = '#2dd4bf';
      led.style.boxShadow = '0 0 7px rgba(45,212,191,0.8)';
    } else {
      led.style.background = 'rgba(255,255,255,0.14)';
      led.style.boxShadow = 'none';
    }
  });

  // Circular screen wipe to approving emerald screen
  const wipePct = smooth(0.58, 0.82, t) * 145;
  el.screenApproved.style.clipPath = `circle(${wipePct.toFixed(1)}% at 50% 50%)`;

  // Approving green ring & checkmark stroke draw
  const ringDraw = smooth(0.68, 0.9, t);
  const checkDraw = smooth(0.78, 0.95, t);
  el.approveCircle.setAttribute('stroke-dashoffset', (RING_CIRCUMFERENCE * (1 - ringDraw)).toFixed(2));
  el.approveCheck.setAttribute('stroke-dashoffset', (CHECK_LEN * (1 - checkDraw)).toFixed(2));

  // Status receipt pill
  if (t < 0.25) {
    el.statusText.textContent = 'Ready to tap';
    el.statusPill.style.background = 'rgba(18,22,25,0.08)';
    el.statusPill.style.color = '#121619';
    el.statusDot.style.background = '#64748b';
  } else if (t < 0.65) {
    el.statusText.textContent = 'Reading NFC…';
    el.statusPill.style.background = 'rgba(13,148,136,0.16)';
    el.statusPill.style.color = '#0f766e';
    el.statusDot.style.background = '#0d9488';
  } else {
    el.statusText.textContent = 'Approved';
    el.statusPill.style.background = 'rgba(16,185,129,0.18)';
    el.statusPill.style.color = '#047857';
    el.statusDot.style.background = '#10b981';
  }

  el.progressFill.style.transform = `scaleX(${t.toFixed(4)})`;
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(1);
} else {
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}
