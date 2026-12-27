// 포장된 모습을 3D로 그립니다. 1 = 10cm
import * as T from '../vendor/three.module.min.js';
import { LOGO } from './logo.js';

const DRINK = { ame: '#2a1610', lat: '#b98a63', flw: '#9a6a45' }, CAKE = { fpl: '#d59a4c', fsc: '#b06f2f', fal: '#c98b45', fac: '#a9602f' };
const P = 0.98; // 컵 간격
const V = (x, y, z) => new T.Vector3(x, y, z);

function paint(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
function knit(g, w, h, s, bg, fg) {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg;
  for (let y = -s; y < h + s; y += s * 0.78) for (let x = 0; x < w; x += s) for (const d of [-1, 1]) {
    const m = x + s / 2, a = d * s * 0.07, b = d * s * 0.44; g.beginPath(); g.moveTo(m + a, y + s * 0.95); g.lineTo(m + a, y + s * 0.5); g.lineTo(m + b, y); g.lineTo(m + b, y + s * 0.45); g.fill();
  }
}
const logo = (g, x, y, w, color) => { g.save(); g.translate(x, y); g.scale(w / 232, w / 232); g.fillStyle = color; g.fill(new Path2D(LOGO), 'evenodd'); g.restore(); };

export function createStage(host) {
  let R; try { R = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch { host.innerHTML = '<p class="nogl">이 기기에서는 포장 그림을 볼 수 없습니다.</p>'; return { show() {}, close() {} }; }
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.98; R.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.append(R.domElement);
  const S = new T.Scene(), C = new T.PerspectiveCamera(24, 1, 1, 400), G = new T.Group(); S.add(G);
  // 부드러운 창가 빛
  const room = new T.Scene(), wall = (c, i, p, s) => { const m = new T.Mesh(new T.BoxGeometry(...s), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })); m.position.set(...p); room.add(m); };
  room.background = new T.Color('#8f9686'); wall('#ffffff', 5, [0, 12, 0], [12, .1, 12]); wall('#fff4e2', 7, [-12, 5, 4], [.1, 8, 9]); wall('#dfe8ff', 2, [12, 4, -3], [.1, 6, 8]);
  const pm = new T.PMREMGenerator(R); S.environment = pm.fromScene(room, 0.03).texture; S.environmentIntensity = 0.5; pm.dispose();
  const sun = new T.DirectionalLight('#fff3df', 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = 0.03; S.add(sun, sun.target);
  const floor = new T.Mesh(new T.PlaneGeometry(400, 400), new T.ShadowMaterial({ opacity: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; S.add(floor);

  const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.75, ...o });
  const cyl = (a, b, h, open) => new T.CylinderGeometry(a, b, h, 40, 1, open);
  const side = paint(1024, 340, (g, w, h) => { knit(g, w, h, 34, '#f6f7f3', '#cfd8c2'); g.fillStyle = '#f6f7f3'; g.fillRect(w / 2 - 150, 0, 300, h); logo(g, w / 2 - 92, 85, 184, '#20251b'); });
  const top = paint(1024, 768, (g, w, h) => { knit(g, w, h, 64, '#53633f', '#687a50'); });
  const sleeve = paint(1024, 256, (g, w, h) => { knit(g, w, h, 42, '#55653f', '#7b8d62'); }); 
  const sweet = paint(512, 384, (g, w, h) => { g.fillStyle = '#f6f7f3'; g.fillRect(0, 0, w, h); logo(g, w / 2 - 75, h / 2 - 58, 150, '#20251b'); });
  const M = {
    clear: new T.MeshPhysicalMaterial({ color: '#fff', roughness: 0.08, transparent: true, opacity: 0.15, depthWrite: false, side: T.DoubleSide }), lid: new T.MeshPhysicalMaterial({ color: '#fff', roughness: 0.12, transparent: true, opacity: 0.16, depthWrite: false }),
    ice: new T.MeshPhysicalMaterial({ color: '#fff', roughness: 0.1, transparent: true, opacity: 0.3, depthWrite: false }), paper: std('#fbfbf8'), cap: std('#20251b', { roughness: 0.45 }), sleeve: std('#fff', { map: sleeve, roughness: 0.95 }),
    card: std('#f6f7f3', { roughness: 0.9 }), inner: std('#e7eae0', { roughness: 0.95 }), print: std('#fff', { map: side, roughness: 0.9 }), top: std('#fff', { map: top, roughness: 0.92 }), sweet: std('#fff', { map: sweet, roughness: 0.9 }),
    pulp: std('#a9aa98', { roughness: 1 }), crate: std('#53633f', { roughness: 0.55 }), yarn: std('#3f4d2f', { roughness: 1 }), steel: std('#c9cdc4', { metalness: 0.85, roughness: 0.3 }), rubber: std('#2b2e27'),
  };
  for (const [k, c] of Object.entries(DRINK)) M['d' + k] = std(c, { roughness: 0.18 }); for (const [k, c] of Object.entries(CAKE)) M['c' + k] = std(c, { roughness: 0.8 });
  const bar = (() => { const s = new T.Shape(), a = .36, b = .17, r = .07; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); const g = new T.ExtrudeGeometry(s, { depth: .12, bevelSize: .035, bevelThickness: .06, bevelSegments: 3 }); g.rotateX(-Math.PI / 2); return g; })();
  const K = { box: new T.BoxGeometry(1, 1, 1), ice: cyl(.45, .31, 1.2, true), iceIn: cyl(.415, .3, .98), iceLid: cyl(.475, .475, .07), rim: new T.TorusGeometry(.455, .022, 8, 40).rotateX(Math.PI / 2), hot: cyl(.43, .3, 1.12), hotLid: cyl(.45, .46, .09), hotTop: cyl(.36, .4, .09), sleeve: cyl(.402, .335, .56, true), dot: cyl(.13, .13, .012), bar, wheel: cyl(.42, .42, .22).rotateZ(Math.PI / 2), rod: cyl(.09, .09, 1), arch: new T.TorusGeometry(.75, .055, 10, 40, Math.PI) };

  let parts, meshes = [], seen = new Set(), t0 = 0, raf = 0, spin = -0.52, bounds = new T.Box3(), last = '', dead = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const put = (key, g, m, x, y, z, s, r) => parts.push({ key, g, m, p: V(x, y, z), s: s || V(1, 1, 1), r: r || 0 });
  const slab = (key, m, x, y, z, w, h, d) => put(key, 'box', m, x, y, z, V(w, h, d));

  function cup(k, item, x, y, z) {
    const [id, temp] = item.split('-');
    if (temp === 'ice') { put(k, 'iceIn', 'd' + id, x, y + .52, z); put(k, 'ice', 'clear', x, y + .6, z); put(k, 'rim', 'paper', x, y + 1.2, z, V(1, .8, 1)); for (const [a, b, q] of [[.15, .1, .4], [-.14, .13, 1.1], [.02, -.17, .2]]) put(k, 'box', 'ice', x + a, y + 1.02, z + b, V(.2, .17, .2), q); put(k, 'iceLid', 'lid', x, y + 1.23, z); }
    else { put(k, 'hot', 'paper', x, y + .56, z); put(k, 'sleeve', 'sleeve', x, y + .62, z); put(k, 'hotLid', 'cap', x, y + 1.15, z); put(k, 'hotTop', 'cap', x, y + 1.23, z); put(k, 'dot', 'd' + id === 'dame' ? 'card' : 'd' + id, x, y + 1.28, z); }
  }
  const SIZE = { carrier: [2, 2], box: [4, 3], crate: [5, 4] };
  const foot = t => t === 'dessert' ? [2.6, 1.3, .55] : [SIZE[t][0] * P + .16, SIZE[t][1] * P + .16, t === 'box' ? 1.5 : t === 'crate' ? 1.5 : 1.3];

  function unit(u, i, x, y, z, closed) {
    const [w, d, h] = foot(u.type), k = `${u.type}${i}`, L = `${k}lid`;
    if (u.type === 'dessert') {
      slab(k, 'inner', x, y + .03, z, w, .06, d); for (const e of [-1, 1]) { slab(k, 'card', x + e * w / 2, y + .24, z, .04, .48, d); slab(k, 'card', x, y + .24, z + e * d / 2, w, .48, .04); }
      if (closed) { slab(L, 'sweet', x, y + .5, z, w + .06, .06, d + .06); slab(L, 'yarn', x, y + .535, z + .42, w + .08, .02, .04); slab(L, 'yarn', x - .95, y + .535, z, .04, .02, d + .08); slab(L, 'yarn', x - .95, y + .26, z + d / 2 + .04, .04, .54, .02); slab(L, 'yarn', x + w / 2 + .04, y + .26, z + .42, .02, .54, .04); }
      else u.items.forEach((it, n) => put(`${k}:${n}:${it}`, 'bar', 'c' + it, x + (n % 3 - 1) * .82, y + .07, z + (Math.floor(n / 3) - .5) * .56));
      return;
    }
    const [nx, nz] = SIZE[u.type];
    if (!(closed && u.type === 'box')) u.items.forEach((it, n) => cup(`${k}:${n}:${it}`, it, x + (n % nx - (nx - 1) / 2) * P, y + .08, z + (Math.floor(n / nx) - (nz - 1) / 2) * P));
    if (u.type === 'carrier') { slab(k, 'pulp', x, y + .1, z, w, .2, d); for (const e of [-1, 1]) { slab(k, 'pulp', x + e * w / 2, y + .26, z, .07, .5, d + .07); slab(k, 'pulp', x, y + .26, z + e * d / 2, w + .07, .5, .07); } slab(k, 'pulp', x, y + .42, z, w, .07, .12); slab(k, 'pulp', x, y + .42, z, .12, .07, d); }
    if (u.type === 'crate') { slab(k, 'crate', x, y + .04, z, w, .08, d); for (const e of [-1, 1]) for (const [yy, hh] of [[.2, .3], [.62, .22], [1.0, .16]]) { slab(k, 'crate', x + e * w / 2, y + yy, z, .1, hh, d + .1); slab(k, 'crate', x, y + yy, z + e * d / 2, w + .1, hh, .1); } for (const a of [-1, 1]) for (const b of [-1, 1]) slab(k, 'crate', x + a * w / 2, y + .72, z + b * d / 2, .2, 1.44, .2); if (closed) slab(L, 'crate', x, y + 1.47, z, w + .2, .08, d + .2); }
    if (u.type === 'box') {
      slab(k, 'inner', x, y + .03, z, w, .06, d); slab(k, 'inner', x, y + .5, z, w - .04, .04, d - .04); const hh = 1.42;
      for (const e of [-1, 1]) { slab(k, 'print', x, y + hh / 2, z + e * d / 2, w, hh, .05); slab(k, 'card', x + e * w / 2, y + hh / 2, z, .05, hh, d + .05); }
      if (closed) { slab(L, 'top', x, y + 1.45, z, w + .08, .07, d + .08); put(L, 'arch', 'yarn', x, y + 1.46, z, V(1, .55, 1.6)); }
    }
  }

  function build(pack, closed, cart) {
    parts = []; const MAX = 18, list = pack.units.slice(0, MAX), rows = [];
    if (closed) { // 같은 것끼리 쌓기
      const stack = { box: 3, crate: 3, dessert: 4, carrier: 1 }, cols = [];
      list.forEach((u, i) => { const c = cols.at(-1); if (c && c.type === u.type && c.n.length < stack[u.type]) c.n.push([u, i]); else cols.push({ type: u.type, n: [[u, i]] }); });
      cols.forEach(c => rows.push({ f: foot(c.type), draw: (x, y, z) => c.n.forEach(([u, i], j) => unit(u, i, x, y + j * (foot(u.type)[2] + .03), z, true)) }));
    } else list.forEach((u, i) => rows.push({ f: foot(u.type), draw: (x, y, z) => unit(u, i, x, y, z, false) }));
    const gap = closed ? .3 : .6, area = rows.reduce((a, r) => a + (r.f[0] + gap) * (r.f[1] + gap), 0), W = Math.max(Math.sqrt(area) * (host.clientWidth > host.clientHeight ? 1.5 : 1.12), 4.4);
    let x = 0, z = 0, deep = 0, lines = [[]]; for (const r of rows) { if (x && x + r.f[0] > W) { z += deep + gap; x = deep = 0; lines.push([]); } r.x = x + r.f[0] / 2; r.z = z; lines.at(-1).push(r); x += r.f[0] + gap; deep = Math.max(deep, r.f[1]); }
    const y0 = cart && closed ? 1.05 : 0; let wide = 0;
    for (const l of lines) { const w = l.at(-1) ? l.at(-1).x + l.at(-1).f[0] / 2 : 0, dd = Math.max(0, ...l.map(r => r.f[1])); wide = Math.max(wide, w); for (const r of l) r.draw(r.x - w / 2, y0, r.z + dd / 2); }
    if (y0) { const D = z + deep, w = wide + .5, d = D + .5; slab('cart', 'steel', 0, .95, D / 2, w, .1, d); slab('cart', 'rubber', 0, 1.02, D / 2, w - .1, .05, d - .1); for (const a of [-1, 1]) for (const b of [-1, 1]) put('cart', 'wheel', 'rubber', a * (w / 2 - .4), .42, D / 2 + b * (d / 2 - .5)); for (const b of [-1, 1]) put('cart', 'rod', 'steel', -w / 2, 3.6, D / 2 + b * (Math.min(d, 4) / 2 - .2), V(1, 5.4, 1)); put('cart', 'rod', 'steel', -w / 2, 6.3, D / 2, V(1, Math.min(d, 4) - .3, 1)); parts.at(-1).lie = true; }
    // 새로 담긴 것만 내려앉힙니다.
    const keys = new Set(parts.map(p => p.key)), fresh = [...keys].filter(k => !seen.has(k)), step = Math.min(28, 700 / (fresh.length || 1)), order = new Map(fresh.map((k, i) => [k, i * step])); seen = keys;
    for (const p of parts) p.wait = order.has(p.key) && !calm.matches ? order.get(p.key) : -1;
    for (const m of meshes) { G.remove(m); m.dispose(); } meshes = [];
    const by = new Map(); for (const p of parts) { const k = p.g + p.m; if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
    bounds.makeEmpty();
    for (const ps of by.values()) { const m = new T.InstancedMesh(K[ps[0].g], M[ps[0].m], ps.length), tr = M[ps[0].m].transparent; m.userData.ps = ps; m.castShadow = !tr || ps[0].m === 'clear'; m.receiveShadow = !tr; m.frustumCulled = false; if (tr) m.renderOrder = ps[0].m === 'lid' ? 3 : ps[0].m === 'clear' ? 2 : 1; meshes.push(m); G.add(m); for (const p of ps) { const h = p.g === 'box' ? p.s.clone().multiplyScalar(.5) : p.lie ? V(.1, .1, p.s.y / 2) : p.g === 'rod' ? V(.1, p.s.y / 2, .1) : V(.45, .6, .45); bounds.expandByPoint(p.p.clone().sub(h)); bounds.expandByPoint(p.p.clone().add(h)); } }
    if (bounds.isEmpty()) bounds.set(V(-2, 0, -2), V(2, 1.4, 2));
    t0 = performance.now(); frame();
  }
  const mat = new T.Matrix4(), quat = new T.Quaternion(), e = new T.Euler(), v = V(0, 0, 0);
  function place(t) { let busy = false; for (const m of meshes) { m.userData.ps.forEach((p, i) => { let k = 1; if (p.wait >= 0) { k = Math.min(1, Math.max(0, (t - p.wait) / 420)); if (k < 1) busy = true; } const q = 1 - (1 - k) ** 3; e.set((p.lie ? Math.PI / 2 : 0), p.r, 0); quat.setFromEuler(e); v.copy(p.p); v.y += (1 - q) * 1.3; mat.compose(v, quat, k ? p.s : V(0, 0, 0)); m.setMatrixAt(i, mat); }); m.instanceMatrix.needsUpdate = true; } return busy; }
  function camera() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return false;
    const size = R.getSize(new T.Vector2()); if (size.x !== w || size.y !== h) R.setSize(w, h);
    const c = bounds.getCenter(V(0, 0, 0)); G.position.set(0, 0, 0); G.rotation.y = spin; const mid = c.clone().applyAxisAngle(V(0, 1, 0), spin); G.position.set(-mid.x, 0, -mid.z);
    C.aspect = w / h; const dir = V(0, .78, 1).normalize(), look = V(0, c.y, 0), up = V(0, 1, 0), right = V(1, 0, 0), vup = V(0, 0, 0).crossVectors(dir, right).normalize(), tan = Math.tan(C.fov * Math.PI / 360); let dist = 6; const pad = 1.12;
    for (let i = 0; i < 8; i++) { const q = V(i & 1 ? bounds.max.x : bounds.min.x, i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z).sub(c).applyAxisAngle(up, spin); const f = q.dot(dir); dist = Math.max(dist, f + Math.abs(q.dot(right)) * pad / (tan * C.aspect), f + Math.abs(q.dot(vup)) * pad / tan); }
    C.position.copy(look).addScaledVector(dir, dist); C.near = Math.max(.1, dist - 60); C.far = dist + 80; C.lookAt(look); C.updateProjectionMatrix();
    const r = bounds.getSize(V(0, 0, 0)).length() / 2 + 1; sun.position.set(-r * .9, r * 1.9, r * .8); sun.target.position.set(0, 0, 0); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: .1, far: r * 5 }); sun.shadow.camera.updateProjectionMatrix(); return true;
  }
  function frame() { if (raf || dead) return; raf = requestAnimationFrame(t => { raf = 0; const busy = place(t - t0); if (camera()) R.render(S, C); if (busy) frame(); }); }
  const ro = new ResizeObserver(frame); ro.observe(host);
  let drag = null; const el = R.domElement; el.style.touchAction = 'pan-y';
  el.addEventListener('pointerdown', ev => { drag = ev.clientX; el.setPointerCapture(ev.pointerId); }); el.addEventListener('pointermove', ev => { if (drag === null) return; spin += (ev.clientX - drag) * .008; drag = ev.clientX; frame(); }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { drag = null; });
  return {
    show(pack, { closed = false, cart = false } = {}) { const sig = JSON.stringify([pack.units.map(u => [u.type, u.items]), closed, cart]); if (sig === last) return; last = sig; build(pack, closed, cart); },
    close() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); R.dispose(); R.forceContextLoss(); el.remove(); },
  };
}
