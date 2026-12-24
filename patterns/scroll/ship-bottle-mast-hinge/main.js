import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const el = (id) => document.getElementById(id);

const nodes = {
  shipGroup: el('shipGroup'),
  mastMizzen: el('mastMizzen'),
  mastMain: el('mastMain'),
  mastFore: el('mastFore'),
  stayBowFore: el('stayBowFore'),
  stayForeMain: el('stayForeMain'),
  stayMainMizzen: el('stayMainMizzen'),
  stayMizzenStern: el('stayMizzenStern'),
  stayForeDeck: el('stayForeDeck'),
  stayMainDeck: el('stayMainDeck'),
  hingeArc: el('hingeArc'),
  angleTag: el('angleTag'),
  pullThread: el('pullThread'),
  bobbin: el('bobbin'),
  corkGroup: el('corkGroup'),
  corkShadow: el('corkShadow'),
  waxSeal: el('waxSeal'),
  neckTwine: el('neckTwine'),
  headline: el('headline'),
  deck: el('deck'),
  stageDot: el('stageDot'),
  stageLabel: el('stageLabel'),
  stagePct: el('stagePct'),
  angleVal: el('angleVal'),
  tensionVal: el('tensionVal'),
  footNote: el('footNote'),
  progressFill: el('progressFill'),
};

const sails = [...document.querySelectorAll('.sails')];
const flags = [...document.querySelectorAll('.flag')];

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Local coordinates of mast tips given hinge origin and rotation (deg, 0 = vertical up, -86 = flat left)
function mastTip(ox, oy, len, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [ox + Math.cos(rad) * len, oy + Math.sin(rad) * len];
}

// Quadratic curve that droops when slack and snaps straight when taut
function stayPath(p1, p2, slack) {
  const mx = (p1[0] + p2[0]) * 0.5;
  const my = (p1[1] + p2[1]) * 0.5 + slack;
  return `M ${p1[0].toFixed(1)} ${p1[1].toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
}

function render(rawP) {
  const p = clamp(rawP, 0, 1);

  // Beat 1 (0.00 -> 0.34): hull slides cleanly through bottle neck into molded sea putty
  const enterT = smooth(0.0, 0.34, p);
  const shipX = lerp(392, 0, enterT);
  const shipY = lerp(-50, 0, enterT);
  nodes.shipGroup.setAttribute('transform', `translate(${shipX.toFixed(1)}, ${shipY.toFixed(1)})`);

  // Beat 2 (0.28 -> 0.78): pull-line hinges all three masts from flat (-86 deg) to erect (0 deg)
  const raiseT = smooth(0.28, 0.78, p);
  const mastDeg = lerp(-86, 0, raiseT);
  const erectAngle = Math.round(90 + mastDeg); // 4° -> 90°

  // Slight realistic stagger so foremast leads slightly as the pull-line tightens
  const degFore = lerp(-86, 0, smooth(0.26, 0.74, p));
  const degMain = lerp(-86, 0, smooth(0.30, 0.78, p));
  const degMizzen = lerp(-86, 0, smooth(0.34, 0.82, p));

  nodes.mastFore.setAttribute('transform', `translate(538, 458) rotate(${degFore.toFixed(2)})`);
  nodes.mastMain.setAttribute('transform', `translate(446, 458) rotate(${degMain.toFixed(2)})`);
  nodes.mastMizzen.setAttribute('transform', `translate(352, 458) rotate(${degMizzen.toFixed(2)})`);

  // Sails unfold gracefully as masts rise upright; flags ripple smartly once standing
  const sailScaleX = lerp(0.26, 1.0, raiseT);
  const sailOp = lerp(0.55, 1.0, raiseT);
  sails.forEach((s) => {
    s.setAttribute('transform', `scale(${sailScaleX.toFixed(3)}, 1)`);
    s.setAttribute('opacity', sailOp.toFixed(2));
  });
  const flagScaleX = lerp(0.42, 1.0, smooth(0.55, 0.9, p));
  flags.forEach((f) => {
    f.setAttribute('transform', `scale(${flagScaleX.toFixed(3)}, 1)`);
  });

  // Compute live masthead tips for dynamic standing rigging & pull-line routing
  const bowEye = [642, 441];
  const sternTip = [302, 450];
  const tipFore = mastTip(538, 458, 128, degFore);
  const tipMain = mastTip(446, 458, 148, degMain);
  const tipMizzen = mastTip(352, 458, 112, degMizzen);

  // Slackness drops from droopy loops (38px) to razor-taut harp strings (0px)
  const slack = lerp(38, 0, smooth(0.32, 0.84, p));
  nodes.stayBowFore.setAttribute('d', stayPath(bowEye, tipFore, slack * 0.65));
  nodes.stayForeMain.setAttribute('d', stayPath(tipFore, tipMain, slack * 0.9));
  nodes.stayMainMizzen.setAttribute('d', stayPath(tipMain, tipMizzen, slack));
  nodes.stayMizzenStern.setAttribute('d', stayPath(tipMizzen, sternTip, slack * 0.85));
  nodes.stayForeDeck.setAttribute('d', stayPath(tipFore, [502, 456], slack * 0.5));
  nodes.stayMainDeck.setAttribute('d', stayPath(tipMain, [404, 456], slack * 0.5));

  // Brass hinge protractor readout visible during raising stage (peaks around 0.5)
  const arcOp = Math.sin(clamp((p - 0.25) / 0.52) * Math.PI);
  nodes.hingeArc.setAttribute('opacity', (arcOp * 0.88).toFixed(2));
  nodes.angleTag.textContent = `${erectAngle}°`;

  // Pull-line runs from foremast head (in global coords) through bowsprit eye out the neck to bobbin
  const pullExitT = smooth(0.78, 0.92, p);
  const globForeX = tipFore[0] + shipX;
  const globForeY = tipFore[1] + shipY;
  const globBowX = bowEye[0] + shipX;
  const globBowY = bowEye[1] + shipY;
  const bobX = lerp(1148, 1168, smooth(0.28, 0.78, p));
  const bobY = lerp(418, 408, smooth(0.28, 0.78, p));
  nodes.bobbin.setAttribute('transform', `translate(${bobX.toFixed(1)}, ${bobY.toFixed(1)})`);
  nodes.bobbin.setAttribute('opacity', (1 - pullExitT).toFixed(2));

  nodes.pullThread.setAttribute('opacity', (1 - smooth(0.8, 0.92, p)).toFixed(2));
  nodes.pullThread.setAttribute(
    'd',
    `M ${globForeX.toFixed(1)} ${globForeY.toFixed(1)} L ${globBowX.toFixed(1)} ${globBowY.toFixed(1)} Q ${lerp(globBowX, bobX, 0.48).toFixed(1)} ${lerp(globBowY, bobY, 0.5).toFixed(1)} ${(bobX - 10).toFixed(1)} ${(bobY - 6).toFixed(1)}`
  );

  // Beat 3 (0.78 -> 1.00): cork drives home into bottle neck, twine knots, crimson wax seals it
  const sealT = smooth(0.76, 0.96, p);
  const corkX = lerp(1135, 1004, sealT);
  const corkY = lerp(542, 408, sealT);
  nodes.corkGroup.setAttribute('transform', `translate(${corkX.toFixed(1)}, ${corkY.toFixed(1)})`);
  nodes.corkShadow.setAttribute('opacity', ((1 - sealT) * 0.72).toFixed(2));
  nodes.waxSeal.setAttribute('opacity', smooth(0.84, 0.98, p).toFixed(2));
  nodes.neckTwine.setAttribute('opacity', smooth(0.86, 0.98, p).toFixed(2));

  // HUD readouts
  nodes.progressFill.style.transform = `scaleX(${p.toFixed(3)})`;
  nodes.stagePct.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  nodes.angleVal.textContent = `${String(erectAngle).padStart(2, '0')}°`;

  if (p < 0.34) {
    nodes.stageLabel.textContent = '01 · Hull Entry';
    nodes.stageDot.style.background = '#27788c';
    nodes.tensionVal.textContent = 'Slack';
    nodes.headline.textContent = 'Slide the hull in.';
    nodes.deck.textContent = 'With every mast folded flat against the lashed deck, the entire clipper passes through the sea-blue neck on a single line.';
    nodes.footNote.textContent = 'Brass deck hinges · Pull-line erection sequence';
  } else if (p < 0.78) {
    nodes.stageLabel.textContent = '02 · Masts Hinged';
    nodes.stageDot.style.background = '#a87b2d';
    nodes.tensionVal.textContent = 'Drawing';
    nodes.headline.textContent = 'Raise the rig.';
    nodes.deck.textContent = 'Drawing the thread straight out through the neck lifts all three masts together as slack stays pull clean into line.';
    nodes.footNote.textContent = 'Hinge tension balancing fore, main & mizzen stays';
  } else {
    nodes.stageLabel.textContent = '03 · Wax Sealed';
    nodes.stageDot.style.background = '#b32f24';
    nodes.tensionVal.textContent = 'Taut';
    nodes.headline.textContent = 'Sealed in sea glass.';
    nodes.deck.textContent = 'The line is clipped short, the rigging locked rigid, and a cork drenched in crimson sealing wax closes the bottle for good.';
    nodes.footNote.textContent = 'Compass-stamped wax seal · Twine collar knotted';
  }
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
