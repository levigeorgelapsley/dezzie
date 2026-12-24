// Line everybody up for a look (?debug=1; load shots.js and view.js first): lineup(f, side, {kinds, n, gap}) stands n people in a
// row at a share of the lap, `side` units off the middle; animals(f, side) does the birds/sheep and penguins/cows. Both give a camera for shots().
window.lineup = (f, side, { from = 0, n = 8, gap = 26, d = 80, up = 34, face = 1, state = 'stand', kinds = null, fov = 40 } = {}) => {
  const N = DZ.N, t = DZ.T[Math.floor(N * f)], tx = Math.cos(t.a), ty = Math.sin(t.a), at = (i, s) => [t.x + t.nx * s + tx * i, t.y + t.ny * s + ty * i];
  const ps = DZ.peds.filter(p => !kinds || kinds.includes(p.kind)).slice(from, from + n);
  DZ.peds.forEach(p => { if (!ps.includes(p)) p.x = p.y = -99999; }); DZ.sheep.forEach(p => { p.x = p.y = -99999; });
  ps.forEach((p, k) => { [p.x, p.y] = at((k - (n - 1) / 2) * gap, side); p.state = 'walk'; p.wait = 99; p.vi = -1; p.jump = 0; p.angry = 0; p.say = ''; p.z = 0; if (state === 'fly') { p.state = 'fly'; p.z = 20; p.rot = 0; } });
  const g = cam => { const s = side - face * d, q = at(0, s), a = at(0, side); cam.position.set(q[0], DZ.groundH(...a) + up, q[1]); cam.fov = fov; cam.lookAt(a[0], DZ.groundH(...a) + 15, a[1]); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }; g.f = (f + 0.012) % 1; g.names = ps.map(p => p.kind); return g;
};
window.animals = (f, side, { n = 6, d = 60, up = 26, face = 1, fly = false, cows = false, gap = 17, aim = 6 } = {}) => {
  const N = DZ.N, t = DZ.T[Math.floor(N * f)], tx = Math.cos(t.a), ty = Math.sin(t.a), at = (i, s) => [t.x + t.nx * s + tx * i, t.y + t.ny * s + ty * i];
  (cows ? DZ.cows : DZ.sheep).slice(0, n).forEach((w, k) => { [w.x, w.y] = at((k - (n - 1) / 2) * gap, side); w.wait = 99; w.a ??= t.a; if (!cows) { w.state = fly ? 'fly' : 'walk'; w.z = fly ? 14 : 0; } });
  const g = cam => { const q = at(0, side - face * d), a = at(0, side); cam.position.set(q[0], DZ.groundH(...a) + up, q[1]); cam.fov = 40; cam.lookAt(a[0], DZ.groundH(...a) + aim, a[1]); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }; g.f = (f + 0.012) % 1; return g;
};
// parked(k, az, d, up): car k (0 the player, then the others) by itself on the grid at a share of the lap, seen from az radians round from its nose
window.parked = (k, az, d = 95, up = 34, { f = 0.2, aim = 11, fov = 42, arm = 0 } = {}) => {
  const c = DZ.cars[k], t = DZ.T[Math.floor(DZ.N * f)];
  const g = cam => { DZ.cars.forEach((o, i) => { if (i !== k) { o.x = o.y = -9e4; } }); c.x = t.x; c.y = t.y; c.angle = t.a; c.vx = c.vy = 0; c.arm = arm; c.steer = 0;
    const h = DZ.groundH(t.x, t.y), a = t.a + az; cam.position.set(t.x + Math.cos(a) * d, h + up, t.y + Math.sin(a) * d); cam.fov = fov; cam.lookAt(t.x, h + aim, t.y); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }; g.f = f; return g;
};
// showcar(type, az, d, up): one of the maps' car models by itself (for the ones not in this race)
window.showcar = (type, az, d = 95, up = 34, { f = 0.2, aim = 14, fov = 42, arm = false } = {}) => {
  const t = DZ.T[Math.floor(DZ.N * f)], G = DZ.scene.getObjectByName('showcar-' + type) || (() => { const g = DZ.R.cars.values().next().value.G.clone(false); g.name = 'showcar-' + type; g.clear(); const r = DZ.CTB[type](g, w => g.add(w), { look: 0, paint: '#888' }); g.userData.arm = r.arm; DZ.scene.add(g); return g; })();
  const h = DZ.groundH(t.x, t.y); if (G.userData.arm) G.userData.arm.visible = arm;
  const g = cam => { DZ.scene.children.forEach(o => { if (/^showcar-/.test(o.name)) o.visible = o === G; }); G.position.set(t.x, h, t.y); G.rotation.set(0, -t.a, 0); DZ.cars.forEach(c => { c.x = c.y = -9e4; }); const a = t.a + az; cam.position.set(t.x + Math.cos(a) * d, h + up, t.y + Math.sin(a) * d); cam.fov = fov; cam.lookAt(t.x, h + aim, t.y); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }; g.f = f; return g;
};
