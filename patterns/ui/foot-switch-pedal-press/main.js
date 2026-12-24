import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const PEDAL_RAISED_Y = -14; // button top offset in SVG units when open
const PEDAL_PRESSED_Y = -2; // button top offset when fully bottomed / latched
const SCRUB = 0.65;

const shoeGroup = document.getElementById('shoeGroup');
const shoeShadow = document.getElementById('shoeShadow');
const pedalButton = document.getElementById('pedalButton');
const pedalJewel = document.getElementById('pedalJewel');
const clickRipples = document.getElementById('clickRipples');
const ripple1 = document.getElementById('ripple1');
const ripple2 = document.getElementById('ripple2');
const cordPulse = document.getElementById('cordPulse');

const wallWarmWash = document.getElementById('wallWarmWash');
const lightCones = document.getElementById('lightCones');
const oakWarmOverlay = document.getElementById('oakWarmOverlay');
const floorPool = document.getElementById('floorPool');
const shadeHalo = document.getElementById('shadeHalo');
const shadeLit = document.getElementById('shadeLit');
const shadeTopGlow = document.getElementById('shadeTopGlow');
const shadeBulbCore = document.getElementById('shadeBulbCore');
const filamentSpark = document.getElementById('filamentSpark');

const lampDot = document.getElementById('lampDot');
const phaseLabel = document.getElementById('phaseLabel');
const phaseDeck = document.getElementById('phaseDeck');
const travelPill = document.getElementById('travelPill');
const switchPill = document.getElementById('switchPill');
const shadePill = document.getElementById('shadePill');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};

function render(rawT) {
  const t = clamp01(rawT);

  // 1) Shoe kinematics:
  //    t=0.0  hovering above & slightly left of pedal
  //    t=0.5  sole firmly planted pressing the pedal flat
  //    t=1.0  stepped slightly back & raised clear so latched switch and warm floor show
  let shoeX = -32;
  let shoeY = -44;
  let shoeRot = -10;
  let shadowOpacity = 0.34;
  let shadowScale = 0.92;

  if (t <= 0.5) {
    const u = smooth(0, 0.5, t);
    shoeX = -32 + u * 26;
    shoeY = -44 + u * 149; // lands sole right atop pedalButton around y=585..596
    shoeRot = -10 + u * 11;
    shadowOpacity = 0.3 + u * 0.28;
    shadowScale = 0.9 + u * 0.16;
  } else {
    const u = smooth(0.5, 1.0, t);
    shoeX = -6 - u * 136;
    shoeY = 105 - u * 96;
    shoeRot = 1 - u * 14;
    shadowOpacity = 0.58 - u * 0.3;
    shadowScale = 1.06 - u * 0.22;
  }

  shoeGroup.setAttribute('transform', `translate(${shoeX.toFixed(1)}, ${shoeY.toFixed(1)}) rotate(${shoeRot.toFixed(2)} 420 460)`);
  shoeShadow.setAttribute('cx', (468 + shoeX * 0.65).toFixed(1));
  shoeShadow.setAttribute('opacity', shadowOpacity.toFixed(2));
  shoeShadow.setAttribute('rx', (108 * shadowScale).toFixed(1));

  // 2) Pedal plunger depresses during 0.28..0.5, then holds latched lower (y = -5) once clicked
  let btnY = PEDAL_RAISED_Y;
  if (t < 0.5) {
    const d = smooth(0.24, 0.49, t);
    btnY = PEDAL_RAISED_Y + d * (PEDAL_PRESSED_Y - PEDAL_RAISED_Y);
  } else {
    const rebound = smooth(0.5, 0.66, t);
    btnY = PEDAL_PRESSED_Y - rebound * 3; // settles flush latched at -5
  }
  pedalButton.setAttribute('transform', `translate(0, ${btnY.toFixed(1)})`);

  // 3) Click ripple burst peaks right around t = 0.5
  const clickWindow = Math.sin(clamp01((t - 0.36) / 0.32) * Math.PI);
  const rippleProgress = clamp01((t - 0.36) / 0.32);
  clickRipples.setAttribute('opacity', Math.pow(clickWindow, 0.65).toFixed(2));
  ripple1.setAttribute('rx', (68 + rippleProgress * 46).toFixed(1));
  ripple1.setAttribute('ry', (24 + rippleProgress * 18).toFixed(1));
  ripple2.setAttribute('rx', (84 + rippleProgress * 70).toFixed(1));
  ripple2.setAttribute('ry', (30 + rippleProgress * 26).toFixed(1));

  // Cord pulse races rightward to lamp base between 0.44..0.72
  const pulseOn = smooth(0.42, 0.5, t) * (1 - smooth(0.68, 0.84, t));
  const pulseTravel = smooth(0.42, 0.78, t);
  cordPulse.setAttribute('opacity', (pulseOn * 0.92).toFixed(2));
  cordPulse.setAttribute('stroke-dashoffset', (100 - pulseTravel * 124).toFixed(1));

  // 4) Shade & room corner warm glow (starts igniting at t=0.46, blooms richly by t=1.0)
  const spark = smooth(0.45, 0.62, t);
  const warmth = smooth(0.52, 0.96, t);
  const latched = t >= 0.47;

  filamentSpark.setAttribute('opacity', (spark * 0.95).toFixed(2));
  shadeBulbCore.setAttribute('opacity', (spark * 0.45 + warmth * 0.55).toFixed(2));
  shadeLit.setAttribute('opacity', (spark * 0.28 + warmth * 0.68).toFixed(2));
  shadeTopGlow.setAttribute('opacity', (warmth * 0.85).toFixed(2));
  shadeHalo.setAttribute('opacity', (warmth * 0.46).toFixed(2));

  lightCones.setAttribute('opacity', (spark * 0.16 + warmth * 0.82).toFixed(2));
  wallWarmWash.setAttribute('opacity', (spark * 0.15 + warmth * 0.85).toFixed(2));
  oakWarmOverlay.setAttribute('opacity', (warmth * 0.82).toFixed(2));
  floorPool.setAttribute('opacity', (warmth * 0.92).toFixed(2));

  pedalJewel.setAttribute('fill', latched ? '#ffcf73' : '#6b5c3e');
  lampDot.style.background = latched ? '#f5b35d' : '#7c818a';
  lampDot.style.boxShadow = latched ? '0 0 12px rgba(245, 179, 93, 0.85)' : 'none';

  // 5) HUD copy & pills
  const travelMm = Math.max(0, Math.round(((PEDAL_PRESSED_Y - btnY) / (PEDAL_PRESSED_Y - PEDAL_RAISED_Y)) * 80) / 10);
  travelPill.textContent = `${travelMm > 0 ? '+' : ''}${travelMm.toFixed(1)} mm`;

  if (t < 0.36) {
    phaseLabel.textContent = '01 · Approach';
    phaseDeck.textContent =
      'The reading corner sits cool in evening shadow. A step approaches the raised brass-trimmed pedal resting on wide oak boards.';
    switchPill.textContent = 'Open · Off';
    switchPill.style.color = '#faf5ec';
    shadePill.textContent = 'Unlit';
  } else if (t < 0.72) {
    phaseLabel.textContent = '02 · Toggle click';
    phaseDeck.textContent =
      'The sole bottoms the plunger into its housing. A crisp mechanical click closes the contact and sends current racing along the braided cord.';
    switchPill.textContent = 'Click · Closing';
    switchPill.style.color = '#ffd584';
    shadePill.textContent = 'Igniting';
  } else {
    phaseLabel.textContent = '03 · Corner warmed';
    phaseDeck.textContent =
      'Step cleared, the latched pedal glows faintly underfoot while the pleated linen shade bathes both plaster walls and honey oak in tungsten light.';
    switchPill.textContent = 'Latched · On';
    switchPill.style.color = '#ffd584';
    shadePill.textContent = '2700 K Glow';
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { t: 0 };

render(0);

gsap.to(proxy, {
  t: 1,
  ease: 'none',
  onUpdate: () => render(proxy.t),
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? false : SCRUB,
  },
});

window.addEventListener('resize', () => ScrollTrigger.refresh());
