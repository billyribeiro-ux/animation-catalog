// Proof of mode: which WebGL renderer does the gate's browser use in each mode?
// Launches the same chromium build the gate uses, with the gate's own launch helper
// (which holds the cross-process launch lock), and reads WEBGL_debug_renderer_info.
import { BROWSER_ARGS, launchChromium, load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const GPU_ARGS = ['--enable-unsafe-swiftshader', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'];
const modes = [
  ['software', BROWSER_ARGS],
  ['gpu', GPU_ARGS],
];
const { chromium } = await load('playwright');
for (const [name, args] of modes) {
  const browser = await launchChromium(chromium, { args });
  const page = await browser.newPage();
  const info = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!gl) return { error: 'no WebGL context' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      UNMASKED_VENDOR_WEBGL: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : null,
      UNMASKED_RENDERER_WEBGL: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
      RENDERER: gl.getParameter(gl.RENDERER),
      VERSION: gl.getParameter(gl.VERSION),
    };
  });
  // Also what the compositor says about the GPU, for good measure.
  let gpuStrings = null;
  try {
    gpuStrings = await page.evaluate(() => navigator.userAgentData ? navigator.userAgentData : null);
  } catch {}
  console.log(`mode=${name} args=${args.join(' ')}`);
  console.log(`  vendor=${info.UNMASKED_VENDOR_WEBGL}`);
  console.log(`  renderer=${info.UNMASKED_RENDERER_WEBGL}`);
  console.log(`  RENDERER=${info.RENDERER} VERSION=${info.VERSION}`);
  await browser.close();
}
