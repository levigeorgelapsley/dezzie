// Contact sheet of the real picture, run in the browser console with ?debug=1:
//   fetch('tools/shots.js').then(r=>r.text()).then(eval); shots([0.02, 0.2, 0.4, 0.6, 0.8, 0.95])
// Each spot is a share of the lap (Dezzie's put there, chase camera), or { f, side, up, back, look: [x, y, z] } / a function
// (cam, T, N) for a free camera. The sheet covers the page until it's clicked; shots.off() takes it away.
window.shots = function (spots = [0.02, 0.18, 0.36, 0.55, 0.72, 0.9], { cols = 0, w = 0, frames = 3 } = {}) {
  if (DZ.state === 'title') DZ.startRace();
  const gl = DZ.renderer.domElement, n = spots.length; cols = cols || (n < 2 ? 1 : n < 5 ? 2 : 3);
  const W = w || innerWidth, cw = Math.floor(W / cols), ch = Math.floor(cw * gl.height / gl.width), cv = document.createElement('canvas'); cv.width = cw * cols; cv.height = ch * Math.ceil(n / cols);
  const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high';
  spots.forEach((s, k) => {
    const free = typeof s === 'function', f = typeof s === 'number' ? s : free ? s.f ?? 0.02 : s.f, t = DZ.T[Math.floor(DZ.N * f) % DZ.N], p = DZ.player;
    p.x = t.x; p.y = t.y; p.angle = t.a + (s.turn || 0); p.vx = p.vy = 0; p.shake = 0; p.sunk = 0; if ('idx' in p) p.idx = Math.floor(DZ.N * f) % DZ.N; DZ.VIEWS[0].yaw = null;
    DZ.camHook = free ? s : s.cam ? s.cam : null;
    for (let i = 0; i < frames; i++) DZ.render(0.016);
    x.drawImage(gl, (k % cols) * cw, Math.floor(k / cols) * ch, cw, ch); x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3; x.font = 'bold 13px sans-serif'; const l = s.label || (typeof s === 'number' ? s : k); x.strokeText(l, (k % cols) * cw + 6, Math.floor(k / cols) * ch + 16); x.fillText(l, (k % cols) * cw + 6, Math.floor(k / cols) * ch + 16);
  });
  DZ.camHook = null; shots.off();
  const im = document.createElement('img'); im.id = 'shotsheet'; im.src = cv.toDataURL('image/jpeg', 0.93); im.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;object-fit:contain;background:#000;z-index:99999'; im.onclick = () => im.remove(); document.body.appendChild(im);
  return cv.width + 'x' + cv.height;
};
shots.off = () => { const o = document.getElementById('shotsheet'); if (o) o.remove(); };
