import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const el = (id) => document.getElementById(id);

const nodes = {
  skyStop0: el('skyStop0'),
  skyStop1: el('skyStop1'),
  skyStop2: el('skyStop2'),
  turfStop0: el('turfStop0'),
  turfStop1: el('turfStop1'),
  turfMoonRim: el('turfMoonRim'),
  treeMoonRim: el('treeMoonRim'),
  stars: el('stars'),
  raidGlowGroup: el('raidGlowGroup'),
  moonGroup: el('moonGroup'),
  searchlights: el('searchlights'),
  beamLeft: el('beamLeft'),
  beamRight: el('beamRight'),
  wardenLight: el('wardenLight'),
  wardenHalo: el('wardenHalo'),
  earthGroup: el('earthGroup'),
  shockRings: el('shockRings'),
  hatchDoor: el('hatchDoor'),
  hatchMoonBeam: el('hatchMoonBeam'),
  interiorMoonWash: el('interiorMoonWash'),
  helmetGroup: el('helmetGroup'),
  candleBody: el('candleBody'),
  candleDrip: el('candleDrip'),
  candleWick: el('candleWick'),
  waxPool: el('waxPool'),
  flameGroup: el('flameGroup'),
  candleWash: el('candleWash'),
  cp0: el('cp0'),
  cp1: el('cp1'),
  burnerFlame: el('burnerFlame'),
  kettleSteam: el('kettleSteam'),
  exteriorSteam: el('exteriorSteam'),
  dustLayer: el('dustLayer'),
  dustStreaks: el('dustStreaks'),
  dustSpecks: el('dustSpecks'),
  settledDust: el('settledDust'),
  phaseDot: el('phaseDot'),
  phaseLabel: el('phaseLabel'),
  phaseTime: el('phaseTime'),
  candleBar: el('candleBar'),
  kettleBar: el('kettleBar'),
  headline: el('headline'),
  deck: el('deck'),
  pctLabel: el('pctLabel'),
  scrollFill: el('scrollFill'),
};

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function lerpHex(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(lerp(ar, br, t));
  const g = Math.round(lerp(ag, bg, t));
  const bl = Math.round(lerp(ab, bb, t));
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

function triColor(c0, c1, c2, p) {
  if (p < 0.5) return lerpHex(c0, c1, p * 2);
  return lerpHex(c1, c2, (p - 0.5) * 2);
}

function bell(p, center, width) {
  const d = (p - center) / width;
  return Math.exp(-d * d * 2.4);
}

function render(rawP) {
  const p = clamp(rawP, 0, 1);

  // Raid peak centered at 0.5 (dust, tremor, searchlights, horizon flash)
  const raid = bell(p, 0.5, 0.25);
  // All-clear dawn moonrise grows from 0.58 -> 1.0
  const clear = smooth(0.54, 0.96, p);
  // Opening dusk warmth fades out rapidly into deep raid
  const dusk = 1 - smooth(0.0, 0.35, p);

  // Sky shifts: twilight slate -> pitch blackout raid -> luminous indigo moonlight
  nodes.skyStop0.setAttribute('stop-color', triColor('#121c33', '#05070e', '#101d36', p));
  nodes.skyStop1.setAttribute('stop-color', triColor('#253657', '#0b0e18', '#1d3254', p));
  nodes.skyStop2.setAttribute('stop-color', triColor('#485468', '#1d161b', '#354f74', p));

  nodes.turfStop0.setAttribute('stop-color', triColor('#354834', '#222b22', '#3a5449', p));
  nodes.turfStop1.setAttribute('stop-color', triColor('#1f2a1f', '#141914', '#21302a', p));
  nodes.turfMoonRim.setAttribute('opacity', (clear * 0.72).toFixed(3));
  nodes.treeMoonRim.setAttribute('opacity', (clear * 0.65).toFixed(3));
  nodes.stars.setAttribute('opacity', lerp(0.55, 0.95, clear).toFixed(3));

  // Searchlights sweep boldly at peak raid
  nodes.searchlights.setAttribute('opacity', (raid * 0.96).toFixed(3));
  nodes.beamLeft.setAttribute('transform', `translate(180, 365) rotate(${lerp(8, 34, p).toFixed(2)})`);
  nodes.beamRight.setAttribute('transform', `translate(1070, 365) rotate(${lerp(-18, -44, p).toFixed(2)})`);

  // Horizon raid blast glow + warden beacon
  nodes.raidGlowGroup.setAttribute('opacity', (raid * 0.92).toFixed(3));
  nodes.wardenLight.setAttribute('opacity', lerp(0.28, 1.0, raid).toFixed(3));
  nodes.wardenHalo.setAttribute('opacity', (0.08 + raid * 0.65).toFixed(3));

  // All-clear moon rises into the clear right-center sky
  const moonY = lerp(330, 198, smooth(0.46, 1.0, p));
  const moonX = lerp(895, 845, smooth(0.46, 1.0, p));
  nodes.moonGroup.setAttribute('transform', `translate(${moonX.toFixed(1)}, ${moonY.toFixed(1)})`);
  nodes.moonGroup.setAttribute('opacity', lerp(0.08, 1.0, smooth(0.52, 0.95, p)).toFixed(3));

  // Muffled thud tremor shifts earth/shelter cutaway & swings helmet
  const joltX = Math.sin(p * Math.PI * 14) * raid * 5.5;
  const joltY = Math.cos(p * Math.PI * 11) * raid * 4.5;
  nodes.earthGroup.setAttribute('transform', `translate(${joltX.toFixed(2)}, ${joltY.toFixed(2)})`);
  nodes.shockRings.setAttribute('opacity', (raid * 0.88).toFixed(3));
  nodes.helmetGroup.setAttribute(
    'transform',
    `translate(508, 354) rotate(${(raid * -11 + Math.sin(p * 26) * raid * 4).toFixed(2)})`
  );

  // Dust cascades from corrugated roof during thuds, then settles on floor
  nodes.dustLayer.setAttribute('opacity', (raid * 0.96).toFixed(3));
  nodes.dustStreaks.setAttribute('transform', `translate(0, ${(raid * 22).toFixed(1)})`);
  nodes.dustSpecks.setAttribute('transform', `translate(${(raid * -4).toFixed(1)}, ${(raid * 36).toFixed(1)})`);
  nodes.settledDust.setAttribute('opacity', (smooth(0.62, 0.96, p) * 0.85).toFixed(3));

  // Entrance hatch opens wide as the all-clear sounds, pouring silver moonlight down steps
  const hatchAngle = lerp(-4, -52, smooth(0.64, 0.98, p));
  nodes.hatchDoor.setAttribute('transform', `translate(294, 374) rotate(${hatchAngle.toFixed(2)})`);
  const moonBeamOp = smooth(0.66, 0.98, p);
  nodes.hatchMoonBeam.setAttribute('opacity', (moonBeamOp * 0.92).toFixed(3));
  nodes.interiorMoonWash.setAttribute('opacity', (moonBeamOp * 0.55).toFixed(3));

  // Candle burns down steadily from tall (47px) -> mid (28px) -> low stub (11px)
  const candleH = lerp(48, 11, p);
  const candleTop = 523 - candleH;
  nodes.candleBody.setAttribute('y', candleTop.toFixed(1));
  nodes.candleBody.setAttribute('height', candleH.toFixed(1));
  nodes.candleDrip.setAttribute(
    'd',
    `M623,${(candleTop + 1).toFixed(1)} Q621,${(candleTop + candleH * 0.42).toFixed(1)} 624,${(candleTop + candleH * 0.58).toFixed(1)}`
  );
  nodes.candleWick.setAttribute('y1', candleTop.toFixed(1));
  nodes.candleWick.setAttribute('y2', (candleTop - 6).toFixed(1));
  nodes.waxPool.setAttribute('rx', lerp(9, 16, p).toFixed(1));
  nodes.waxPool.setAttribute('opacity', lerp(0.45, 0.92, p).toFixed(2));

  // Flame scales bright & leans sideways during raid drafts, sinks low at all-clear
  const flameScale = lerp(1.08, 0.58, p) + raid * 0.14;
  const flameLean = raid * 16;
  nodes.flameGroup.setAttribute(
    'transform',
    `translate(628, ${(candleTop - 6).toFixed(1)}) rotate(${flameLean.toFixed(1)}) scale(${flameScale.toFixed(3)})`
  );

  // Candle warm wall pool radius dims gently as stub burns low, letting moonlight claim left edge
  nodes.candleWash.setAttribute('cy', (candleTop - 8).toFixed(1));
  nodes.candleWash.setAttribute('r', lerp(300, 178, clear).toFixed(1));
  nodes.cp0.setAttribute('stop-opacity', (lerp(0.92, 0.68, clear) + raid * 0.06).toFixed(2));
  nodes.cp1.setAttribute('stop-opacity', lerp(0.56, 0.34, clear).toFixed(2));

  // Kettle burner wakes up mid-way and pours billowing steam out the spout & roof vent
  const boil = smooth(0.38, 0.96, p);
  nodes.burnerFlame.setAttribute('opacity', lerp(0.18, 0.95, boil).toFixed(2));
  nodes.kettleSteam.setAttribute('opacity', lerp(0.06, 0.96, boil).toFixed(2));
  nodes.kettleSteam.setAttribute('transform', `translate(0, ${lerp(18, -6, boil).toFixed(1)}) scale(1, ${lerp(0.55, 1.08, boil).toFixed(2)})`);
  nodes.exteriorSteam.setAttribute('opacity', (smooth(0.68, 1.0, p) * 0.62).toFixed(2));

  // HUD readouts & editorial copy progression
  nodes.candleBar.style.transform = `scaleX(${lerp(1, 0.18, p).toFixed(3)})`;
  nodes.kettleBar.style.transform = `scaleX(${lerp(0.12, 1, boil).toFixed(3)})`;
  nodes.scrollFill.style.transform = `scaleX(${p.toFixed(3)})`;
  nodes.pctLabel.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;

  const minsTotal = Math.round(lerp(22 * 60 + 15, 28 * 60 + 8, p));
  const hh = String(Math.floor(minsTotal / 60) % 24).padStart(2, '0');
  const mm = String(minsTotal % 60).padStart(2, '0');
  nodes.phaseTime.textContent = `${hh}:${mm}`;

  if (p < 0.32) {
    nodes.phaseLabel.textContent = 'Dusk · Blackout';
    nodes.phaseDot.style.background = '#f7b65c';
    nodes.phaseDot.style.boxShadow = '0 0 10px #f7b65c';
    nodes.headline.textContent = 'Wait out the raid.';
    nodes.deck.textContent = 'Scroll through the hours beneath three feet of turf—dust shaken loose from the iron roof, then the silver all-clear.';
  } else if (p < 0.72) {
    nodes.phaseLabel.textContent = 'Overhead · Raid';
    nodes.phaseDot.style.background = '#f06444';
    nodes.phaseDot.style.boxShadow = '0 0 12px #f06444';
    nodes.headline.textContent = 'Muffled thuds above.';
    nodes.deck.textContent = 'Searchlights cross the sky as concussions shake pale dust free from the corrugated arch inside the candlelight.';
  } else {
    nodes.phaseLabel.textContent = 'All Clear';
    nodes.phaseDot.style.background = '#a9c7ec';
    nodes.phaseDot.style.boxShadow = '0 0 12px #a9c7ec';
    nodes.headline.textContent = 'The all-clear moon.';
    nodes.deck.textContent = 'The timber hatch swings open to silver air while the candle burns low and the tin kettle pours warm steam.';
  }

  // Silence unused variable lint check while keeping dusk tint accessible
  void dusk;
}

render(0);

const proxy = { p: 0 };

if (!REDUCED) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
} else {
  render(1);
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
