// Frame cost test, run in the browser console with ?debug=1 (add ?q=high so the tier isn't stepped down meanwhile):
//   fetch('tools/bench.js').then(r=>r.text()).then(eval); await benchRun()
// Puts Dezzie at fixed spots round the lap, draws each view many times and waits for the graphics card to finish every
// frame (a one-pixel read-back), so the times are the real cost of a frame, not capped by the screen's refresh rate.
// (batch > 1 queues several frames before each wait: steadier on a fast card, which otherwise idles between frames)
// ms = whole frame, cpu = the JavaScript part only. low/med/high/ultra are the graphics tiers; ultra (tier 3) only if asked for: benchRun({ tiers: [2, 3] }).
window.benchRun = async function ({ tiers = [0, 1, 2], frames = 24, batch = 1, spots = [0.02, 0.08, 0.25, 0.45, 0.63, 0.85] } = {}) {
  const gl = DZ.renderer.getContext(), px = new Uint8Array(4), out = {};
  const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  if (DZ.state === 'title') DZ.startRace();
  const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  for (const q of tiers) {
    DZ.setQuality(q); for (let k = 0; q === 3 && !(DZ.ultra && DZ.ultra.on) && k < 100; k++) await new Promise(r => setTimeout(r, 100));   // (ultra loads itself the first time)
    if (DZ.setScale) DZ.setScale(1);   // (automatic resolution off: full size for the tier)
    const ms = [], cpu = [];
    for (const f of spots) {
      const i = Math.floor(DZ.N * f), t = DZ.T[i], p = DZ.player;
      p.x = t.x; p.y = t.y; p.angle = t.a; p.vx = p.vy = 0; p.shake = 0; DZ.VIEWS[0].yaw = null;
      for (let k = 0; k < 12; k++) { DZ.render(0.016); wait(); }
      const a = [], b = [];
      for (let k = 0; k < frames; k++) { const t0 = performance.now(); for (let n = 0; n < batch; n++) DZ.render(0.016); const t1 = performance.now(); wait(); a.push((performance.now() - t0) / batch); b.push((t1 - t0) / batch); }
      ms.push(med(a)); cpu.push(med(b));
      await new Promise(r => setTimeout(r, 30));
    }
    const avg = a => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), b = DZ.renderer.domElement;
    out[['low', 'med', 'high', 'ultra'][q]] = { ms: avg(ms), cpu: avg(cpu), worst: +Math.max(...ms).toFixed(2), size: b.width + 'x' + b.height, spots: ms.map(v => +v.toFixed(1)) };
  }
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  out.gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '?';
  return out;
};
