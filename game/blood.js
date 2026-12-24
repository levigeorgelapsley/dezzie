// Blood: a quick spray of droplets when a car sends a sheep or a grown-up flying, and a small stain on the ground that fades away.
// Kept low key: nothing on the screen itself, the drops are gone in under a second, and there are never more than MAX stains.
// Looks only. (Its own hash, never Math.random, so it can't change how a race runs.)
const MAX = 40, LIFE = 14, FADE = 5;   // seconds a stain lasts, and how much of that it spends fading

function splatTexture(THREE, hash) {   // four different splats on one sheet
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n * 2; const x = c.getContext('2d'); x.fillStyle = '#fff';
  for (let k = 0; k < 4; k++) {
    const cx = (k % 2 + 0.5) * n, cy = ((k >> 1) + 0.5) * n, dot = (a, d, r) => { x.beginPath(); x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0, 7); x.fill(); };
    for (let i = 0; i < 9; i++) dot(hash(k, i) * 6.3, hash(k, i + 20) * 24, 12 + hash(k, i + 40) * 15);   // the middle: overlapping blobs
    for (let i = 0; i < 13; i++) {   // drops thrown outwards, some with a tail back to the middle
      const a = hash(k, i + 60) * 6.3, d = 48 + hash(k, i + 80) * 62, r = 2.5 + hash(k, i + 100) * 6; dot(a, d, r);
      if (i % 3 === 0) { x.beginPath(); x.moveTo(cx + Math.cos(a + 0.12) * 26, cy + Math.sin(a + 0.12) * 26); x.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); x.lineTo(cx + Math.cos(a - 0.12) * 26, cy + Math.sin(a - 0.12) * 26); x.fill(); }
    }
  }
  return new THREE.CanvasTexture(c);
}

export function makeBlood({ THREE, hash, groundH, groundN, scene }) {
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), info = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2);   // (which splat, how strong)
  geo.setAttribute('aInfo', info);
  const mat = new THREE.MeshLambertMaterial({ color: '#5a0808', alphaMap: splatTexture(THREE, hash), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec2 aInfo; varying float vStrong;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      vStrong = aInfo.y; vAlphaMapUv = (uv + vec2(mod(aInfo.x, 2.0), floor(aInfo.x / 2.0))) * 0.5;`);
    sh.fragmentShader = 'varying float vStrong;\n' + sh.fragmentShader.replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n diffuseColor.a *= vStrong;');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, MAX); mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = -4; scene.add(mesh);   // (under the skid marks)
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Nv = new THREE.Vector3();
  let stains = [], n = 0;
  return {
    reset() { stains = []; mesh.count = 0; },
    stain(x, y, size) { stains.push({ x, y, size, k: ++n, life: LIFE }); if (stains.length > MAX) stains.shift(); },
    // droplets for the game's own particle list, thrown the way the car was going
    drops(x, y, a, sp) {
      const out = []; n++;
      for (let i = 0; i < 11; i++) {
        const h = j => hash(n * 13 + i, j), b = a + (h(1) - 0.5) * 1.7, s = (0.25 + h(2) * 0.6) * Math.min(sp, 420) + 30, life = 0.4 + h(3) * 0.35;
        out.push({ x, y, z: 12 + h(4) * 8, vz: 70 + h(5) * 150, vx: Math.cos(b) * s, vy: Math.sin(b) * s, life, max: life, size: 1.6 + h(6) * 2, col: i % 3 ? '#8f0f0f' : '#6a0a0a', grav: 620, type: 'drop', rot: 0 });
      }
      return out;
    },
    update(dt) {
      if (!stains.length) { mesh.count = 0; return; }
      for (const s of stains) s.life -= dt;
      stains = stains.filter(s => s.life > 0);
      stains.forEach((s, i) => {
        const g = groundN(s.x, s.y), grow = s.size * Math.min(1, 0.45 + (LIFE - s.life) * 4);   // (spreads as it lands)
        Q.setFromAxisAngle(UP, hash(s.k, 7) * 6.28).premultiply(T.setFromUnitVectors(UP, Nv.set(g[0], g[1], g[2])));
        mesh.setMatrixAt(i, M.compose(V.set(s.x, groundH(s.x, s.y) + 1, s.y), Q, S.set(grow, 1, grow)));
        info.setXY(i, s.k % 4, 0.8 * Math.min(1, s.life / FADE));
      });
      mesh.count = stains.length; mesh.instanceMatrix.needsUpdate = info.needsUpdate = true;
    },
  };
}
