// The bar in 3D for the tables page. Geometry and light come baked from Blender (blender/room.py, blender/room_web.py):
// every surface already carries its Cycles lighting, so the page only shows it, adds the turning mirror-ball dots,
// cuts away the walls and ceiling that face the camera from outside, and lights the table a guest chooses.
// It knows nothing about availability: every place can be requested, and the bar confirms.
// Coordinates here are Blender's (metres, z up); one group turns them into three's y-up world.
import { AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, LinearFilter,
  LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, NoColorSpace, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, ShaderMaterial,
  Texture, Vector2, Vector3, WebGLRenderer } from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const V = (x, y, z) => new Vector3(x, y, z);
const toThree = v => new Vector3(v.x, v.z, -v.y);

const VERT = `varying vec2 vUv; varying vec3 vW;
void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = vec3(w.x, -w.z, w.y); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `precision highp float; varying vec2 vUv; varying vec3 vW;
uniform sampler2D map; uniform float glow, dim, fade, time, dots, gain, pulse, lift; uniform vec3 ball;
float bayer(vec2 p) { vec2 q = mod(floor(p), 4.); float i = q.x + q.y * 4.;
  return (i == 0. ? 0. : i == 1. ? 8. : i == 2. ? 2. : i == 3. ? 10. : i == 4. ? 12. : i == 5. ? 4. : i == 6. ? 14. : i == 7. ? 6. : i == 8. ? 3. : i == 9. ? 11. : i == 10. ? 1. : i == 11. ? 9. : i == 12. ? 15. : i == 13. ? 7. : i == 14. ? 13. : 5.) / 16. + 1. / 32.; }
vec3 spots(vec3 p) {
  vec3 d = p - ball; float r = length(d); d /= r;
  float a = atan(d.y, d.x) + time * .32, e = asin(clamp(d.z, -1., 1.));
  vec2 g = vec2(a, e) * 7.6394; vec2 c = floor(g), f = fract(g) - .5;
  float h = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
  float s = smoothstep(.2, .07, length(f * vec2(1., 1.3))) * step(.58, h) * smoothstep(-.02, -.18, e);
  vec3 col = h < .72 ? vec3(1., .16, .14) : h < .82 ? vec3(.2, 1., .35) : h < .92 ? vec3(.25, .42, 1.) : vec3(1.);
  return col * s / (1. + r * r * .18);
}
void main() {
  if (fade > .002 && bayer(gl_FragCoord.xy) < fade) discard;
  vec3 c = texture2D(map, vUv).rgb;
  c += (sqrt(c) - c) * lift;          // lift the seating's midtones; blacks stay black, highlights stay put
  float l = dot(c, vec3(.299, .587, .114));
  c = mix(c, vec3(l) * .6, dim * .8) * (1. - dim * .5);
  c = c * (1. + glow * (.45 + .25 * pulse)) + vec3(1., .7, .32) * glow * (.05 + .05 * pulse);
  c += spots(vW) * dots * (1. - dim * .7);
  gl_FragColor = vec4(c * gain, 1.);
}`;
const HALO = `precision highp float; varying vec2 vUv; uniform float on, sel, time; uniform vec3 tint;
void main() {
  vec2 p = vUv * 2. - 1.; float r = length(p);
  float ring = smoothstep(.06, .0, abs(r - .86)) + smoothstep(.86, .2, r) * .14;
  float dash = .55 + .45 * step(.5, fract(atan(p.y, p.x) * 3.8197 - time * .6));
  float a = ring * mix(1., dash, sel) * (on * (.55 + .2 * sin(time * 2.2)) + sel * .9);
  gl_FragColor = vec4(tint * a, 1.);
}`;
const HALOV = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

// The room's open floor, for clamping the camera's target
const ROOM = { x0: .4, x1: 9.2, y0: .4, y1: 11.2 };
const HOME = { target: V(4.75, 5.6, .3), az: Math.atan2(-3.9 - 5.6, -1.6 - 4.75), el: .9, dist: 13.2 };
// the room's corners, floor and table height, which the overview keeps in frame with a margin
// (the room is an L: the main floor, and the VIP platform reaching past it at the back right)
const OUTLINE = [[0, 0], [8.4, 0], [8.4, 6.65], [9.6, 6.8], [9.6, 11.65], [7.05, 11.65], [7.05, 8.1], [0, 8.1]];
const CORNERS = OUTLINE.flatMap(([x, y]) => [V(x, y, 0), V(x, y, 1.1)]);

export function open({ canvas, root, reduced = false, small = false, units: unitInfo = {}, bookable = null, onReady, onFail, onPick, onHover, onProgress, intro = true }) {
  let dead = false, raf = 0, failed = false;
  const fail = why => { if (failed || dead) return; failed = true; console.warn('room3d', why); destroy(); onFail?.(why); };
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: !small, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { setTimeout(() => { if (!dead) onFail?.(e); }, 0); return { destroy() { dead = true; }, set() {}, focus() {}, skip() {}, inset() {}, zoom() {}, home() {} }; }
  renderer.setClearColor(0x050407, 1);
  let ratio = Math.min(devicePixelRatio || 1, small ? 1.5 : 2); renderer.setPixelRatio(ratio);
  const scene = new Scene(), world = new Group(); world.rotation.x = -Math.PI / 2; scene.add(world);
  const camera = new PerspectiveCamera(42, 1, .05, 80);
  // The overview: a wide screen looks across the room from the aquarium side, so the long side runs across it;
  // a tall one looks up the room from the window. The distance is the closest that keeps every corner inside 92%.
  const probe = new PerspectiveCamera();
  function homeFor(aspect) {
    const tall = aspect < .85, az = tall ? -Math.PI / 2 - .1 : -2.66, el = tall ? 1.08 : .96, target = V(4.9, 5.1, .2);
    probe.fov = camera.fov; probe.aspect = aspect; probe.near = .05; probe.far = 80; probe.updateProjectionMatrix();
    const at = d => { probe.position.copy(toThree(V(Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)).multiplyScalar(d).add(target)));
      probe.lookAt(toThree(target)); probe.updateMatrixWorld(true);
      return CORNERS.every(c => { const q = toThree(c).project(probe); return Math.abs(q.x) < .92 && Math.abs(q.y) < .92 && q.z < 1; }); };
    let lo = 4, hi = 40; for (let i = 0; i < 20; i++) { const d = (lo + hi) / 2; if (at(d)) hi = d; else lo = d; }
    return { target, az, el, dist: hi };
  }
  const lost = e => { e.preventDefault(); fail('context lost'); };
  canvas.addEventListener('webglcontextlost', lost);

  const shared = { time: { value: 0 }, dots: { value: reduced ? .32 : .42 }, gain: { value: 1.1 }, lift: { value: .16 }, ball: { value: V(3.9, 3.7, 2.25) } };
  const parts = {}, halos = {}, proxies = [], atlases = {};
  let info = null;

  // ---------- loading
  const files = ['room.json', 'room.bin', `shell-${small ? 2048 : 4096}.webp`, `fix-${small ? 2048 : 4096}.webp`, `seat-${small ? 2048 : 4096}.webp`, 'bottles.webp', 'street.webp'];
  let done = 0; const tick = () => onProgress?.(++done / files.length);
  const image = name => new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => { tick(); res(im); }; im.onerror = () => rej(new Error(name)); im.src = root + name; });
  const tex = im => { const t = new Texture(im); t.colorSpace = NoColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.needsUpdate = true; return t; };
  Promise.all([fetch(root + files[0]).then(r => { tick(); return r.json(); }), fetch(root + files[1]).then(r => { tick(); return r.arrayBuffer(); }),
    image(files[2]), image(files[3]), image(files[4]), image(files[5]), image(files[6])])
    .then(([json, bin, shell, fix, seat, bottles, street]) => { if (!dead) build(json, bin, { shell: tex(shell), fix: tex(fix), seat: tex(seat), card: tex(bottles), street: tex(street) }); })
    .catch(fail);

  function material(map, extra = {}) {
    return new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { map: { value: map }, glow: { value: 0 }, dim: { value: 0 }, fade: { value: 0 }, pulse: { value: 0 }, ...shared }, ...extra });
  }
  function build(json, bin, maps) {
    info = json; Object.assign(atlases, maps);
    const C = json.centre, E = json.extent;
    for (const [name, p] of Object.entries(json.parts)) {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Int16Array(bin, p.pos[0] * 1, p.pos[1]), 3, true));
      g.setAttribute('uv', new BufferAttribute(new Uint16Array(bin, p.uv[0], p.uv[1]), 2, true));
      g.setIndex(new BufferAttribute(new Uint32Array(bin, p.ix[0], p.ix[1]), 1));
      const m = new Mesh(g, material(maps[p.atlas], name === 'street' ? { side: DoubleSide } : {}));
      m.position.set(...C); m.scale.setScalar(E); m.frustumCulled = false; world.add(m);
      parts[name] = { mesh: m, meta: p, glow: 0, dim: 0, fade: 0, want: { glow: 0, dim: 0 } };
    }
    // the bottle wall: one rendered card in front of the shelves
    const [a, b] = [json.card.min, json.card.max];
    const card = new Mesh(new PlaneGeometry(b[0] - a[0], b[2] - a[2]), material(maps.card));
    card.position.set((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2); card.rotation.x = Math.PI / 2; world.add(card);
    // a halo on the floor and an invisible column to tap, for every bookable unit
    for (const [name, p] of Object.entries(json.parts)) {
      if (!name.startsWith('u:')) continue;
      const id = name.slice(2), ui = unitInfo[id] || {};
      if (bookable && !bookable.includes(id)) continue;          // the DJ's table is part of the room, not a choice
      const c = ui.centre || p.centre, r = ui.radius || Math.max(.38, Math.hypot(p.max[0] - p.min[0], p.max[1] - p.min[1]) / 2 + .12);
      const floor = id.startsWith('V1') ? .225 : .006;
      const hm = new ShaderMaterial({ vertexShader: HALOV, fragmentShader: HALO, transparent: true, depthWrite: false, blending: AdditiveBlending,
        uniforms: { on: { value: 0 }, sel: { value: 0 }, time: shared.time, tint: { value: new Color(1, .72, .34) } } });
      const halo = new Mesh(new PlaneGeometry(r * 2.3, r * 2.3), hm); halo.position.set(c[0], c[1], floor + .004); halo.renderOrder = 2; world.add(halo);
      const pr = new Mesh(new CylinderGeometry(r * 1.05, r * 1.05, 1.35, 16), new MeshBasicMaterial({ visible: false }));
      pr.rotation.x = Math.PI / 2; pr.position.set(c[0], c[1], floor + .68); pr.userData.id = id; world.add(pr); proxies.push(pr);
      halos[id] = { mesh: halo, on: 0, sel: 0, want: 0, centre: V(c[0], c[1], floor), radius: r };
    }
    world.updateMatrixWorld(true);
    set(states, selected);
    resize(); started = performance.now(); last = started; hintAt = started;
    if (!intro || reduced) { finishIntro(); const hm = homeFor(w / h0()); cur.target.copy(hm.target); cur.az = hm.az; cur.el = hm.el; cur.dist = hm.dist; goHome(); }
    // compile everything before the first visible frame
    renderer.compile(scene, camera);
    onReady?.();
    loop();
  }

  // ---------- camera: a target, an orbit and a dolly, eased toward where the guest asks
  const cur = { target: HOME.target.clone(), az: HOME.az, el: HOME.el, dist: HOME.dist };
  const want = { target: HOME.target.clone(), az: HOME.az, el: HOME.el, dist: HOME.dist };
  let lim = { el: [.32, 1.36], dist: [5.5, 30] }, velAz = 0, velEl = 0, focused = null;
  const pathPos = new CatmullRomCurve3([V(3.0, -4.6, 1.72), V(3.0, -1.4, 1.7), V(3.3, 1.6, 1.68), V(1.4, -.6, 4.6), V(-1.6, -3.9, 9.4)].map(v => v.clone()), false, 'centripetal');
  const pathLook = new CatmullRomCurve3([V(2.6, 2.0, 1.55), V(3.0, 4.0, 1.4), V(4.4, 7.0, 1.0), V(4.6, 6.0, .4), HOME.target.clone()], false, 'centripetal');
  let introT = intro && !reduced ? 0 : 1, started = 0, last = 0;
  const INTRO = 6.2;
  function finishIntro() { introT = 1; }
  function goHome() {
    const h = homeFor(w / h0()); want.target.copy(h.target); want.el = h.el; want.dist = h.dist;
    want.az = cur.az + Math.atan2(Math.sin(h.az - cur.az), Math.cos(h.az - cur.az));
  }
  const h0 = () => Math.max(1, h);
  function place(dt) {
    if (introT < 1) {
      introT = clamp(introT + dt / INTRO); const t = ease(introT);
      const p = pathPos.getPoint(t), l = pathLook.getPoint(t);
      camera.position.copy(toThree(p)); camera.lookAt(toThree(l)); return p;
    }
    const k = 1 - Math.exp(-dt * (dragging ? 30 : 5.5));
    if (!dragging && (Math.abs(velAz) > 1e-4 || Math.abs(velEl) > 1e-4)) {
      want.az += velAz * dt; want.el = clamp(want.el + velEl * dt, ...lim.el); const f = Math.exp(-dt * 4.2); velAz *= f; velEl *= f;
    }
    cur.target.lerp(want.target, k); cur.az = mix(cur.az, want.az, dragging ? 1 : k); cur.el = mix(cur.el, want.el, dragging ? 1 : k); cur.dist = mix(cur.dist, want.dist, k);
    const p = V(Math.cos(cur.el) * Math.cos(cur.az), Math.cos(cur.el) * Math.sin(cur.az), Math.sin(cur.el)).multiplyScalar(cur.dist).add(cur.target);
    camera.position.copy(toThree(p)); camera.lookAt(toThree(cur.target)); return p;
  }
  // the intro hands over from wherever it was: the orbit starts where the flight ended
  function adopt() {
    const p = V(camera.position.x, -camera.position.z, camera.position.y), d = p.clone().sub(cur.target);
    cur.dist = d.length(); cur.az = Math.atan2(d.y, d.x); cur.el = Math.asin(clamp(d.z / cur.dist, -1, 1));
    want.az = cur.az; want.el = cur.el; want.dist = cur.dist;
  }

  // ---------- walls and ceiling that face the camera from outside step aside
  function cutaway(p) {
    const high = smooth(2.35, 3.3, p.z);
    for (const [name, part] of Object.entries(parts)) {
      const { side, line } = part.meta; let f = 0;
      if (name === 'ceiling') f = smooth(2.2, 2.75, p.z);
      else if (name === 'street') f = high;   // seen through the window from inside, gone once the camera is above the room
      else if (side) {
        const out = side === '+x' ? line - p.x : side === '-x' ? p.x - line : side === '+y' ? line - p.y : p.y - line;
        f = high * smooth(-.3, .4, out);
      }
      part.mesh.material.uniforms.fade.value = f; part.mesh.visible = f < .995;
    }
  }

  // ---------- states from the page
  // idle: a faint ring says it can be chosen; hover: brighter; picked: lit, the rest of the seating steps back a little
  let states = {}, selected = false, hintAt = 0;
  function set(next, sel = selected) {
    states = next || {}; selected = sel;
    for (const [id, h] of Object.entries(halos)) h.want = states[id] === 'picked' ? 0 : states[id] === 'hover' ? .75 : .2;
    for (const [name, part] of Object.entries(parts)) {
      if (!name.startsWith('u:')) continue; const id = name.slice(2), s = states[id];
      part.want.glow = s === 'picked' ? 1 : s === 'hover' ? .3 : 0;
      part.want.dim = selected && s !== 'picked' && s !== 'hover' ? .28 : 0;
    }
  }
  function focus(ids) {
    const list = ids ? [].concat(ids) : [];
    focused = list.length ? list : null; velAz = velEl = 0;
    if (introT < 1) finishIntro(), adopt();
    if (!focused) { goHome(); lim = { el: [.32, 1.36], dist: [5.5, 30] }; return; }
    const c = new Vector3(); for (const id of list) c.add(halos[id]?.centre || V(4, 4, 0)); c.divideScalar(list.length);
    const tall = list.some(id => /^(B|A|W|G|J)|V3|V12/.test(id)) ? .7 : .45;
    want.target.set(c.x, c.y, c.z + tall);
    // stand on the room's side of the table, a little above head height, and look toward its wall:
    // a three-quarter view that shows the seats and enough of the room around them to know where you are
    let spread = 0; for (const id of list) spread = Math.max(spread, (halos[id]?.centre || c).distanceTo(c));
    const away = Math.atan2(c.y - 4.6, c.x - 4.1) + Math.PI + (list[0][0] === 'B' ? -.35 : .3);
    want.az = cur.az + Math.atan2(Math.sin(away - cur.az), Math.cos(away - cur.az)); want.el = .6;
    want.dist = Math.max(list[0][0] === 'V' ? 5.4 : 4.6, spread * 1.5 + 2.6) * (w / h0() < .8 ? 1.25 : 1);
    lim = { el: [.25, 1.2], dist: [2.2, 12] };
  }

  // ---------- input: drag turns 1:1, release keeps the spin, pinch and wheel dolly, a tap picks
  const ray = new Raycaster(), ndc = new Vector2(); let dragging = false, moved = 0, lastX = 0, lastY = 0, lastT = 0; const pts = new Map(); let pinch = 0;
  const pickAt = (x, y) => {
    const r = canvas.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(proxies, false)[0]; return hit ? hit.object.userData.id : null;
  };
  const down = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    canvas.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (introT < 1) { finishIntro(); adopt(); }
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY; lastT = e.timeStamp; velAz = velEl = 0;
  };
  const move = e => {
    if (!pts.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && matchMedia('(hover:hover)').matches) { const id = pickAt(e.clientX, e.clientY); canvas.style.cursor = id ? 'pointer' : 'grab'; onHover?.(id); }
      return;
    }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) want.dist = clamp(want.dist * pinch / d, ...lim.dist); pinch = d; moved += 10; return; }
    const dx = e.clientX - lastX, dy = e.clientY - lastY, dt = Math.max(1, e.timeStamp - lastT) / 1000; moved += Math.abs(dx) + Math.abs(dy);
    const w = canvas.clientWidth || 800, sAz = -Math.PI * 1.15 / w, sEl = Math.PI * .7 / (canvas.clientHeight || 600);
    want.az += dx * sAz; want.el = clamp(want.el + dy * sEl, ...lim.el);
    const a = .3; velAz = mix(velAz, dx * sAz / dt, 1 - a); velEl = mix(velEl, dy * sEl / dt, 1 - a);
    lastX = e.clientX; lastY = e.clientY; lastT = e.timeStamp;
  };
  const up = e => {
    if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if (pts.size) return;
    dragging = false; pinch = 0;
    if (e.timeStamp - lastT > 90) velAz = velEl = 0;          // a pause before letting go means no throw
    velAz = clamp(velAz, -3, 3); velEl = clamp(velEl, -2, 2); if (reduced) velAz = velEl = 0;
    if (moved < 8) { velAz = velEl = 0; const id = pickAt(e.clientX, e.clientY); onPick?.(id); }
  };
  const wheel = e => { e.preventDefault(); if (introT < 1) { finishIntro(); adopt(); } want.dist = clamp(want.dist * Math.exp(e.deltaY * .0012), ...lim.dist); };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', wheel, { passive: false });

  // ---------- size, visibility, and a frame budget that steps down before it gives up
  let visible = true, w = 0, h = 0;
  // a panel over one side of the canvas: the picture's centre slides into the part left open
  let inset = [0, 0], shift = [0, 0];
  function resize() {
    const r = canvas.getBoundingClientRect(); w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
    const was = camera.aspect;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < .8 ? 62 : w / h < 1.2 ? 52 : 40; offset(); camera.updateProjectionMatrix();
    if (info && !focused && Math.abs(was - camera.aspect) > .02) { const hm = homeFor(camera.aspect); want.dist = hm.dist; want.target.copy(hm.target); }
  }
  function offset() { if (Math.abs(shift[0]) + Math.abs(shift[1]) > .5) camera.setViewOffset(w, h, shift[0], shift[1], w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null; ro?.observe(canvas);
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(e => { visible = e.some(x => x.isIntersecting); if (visible) loop(); }) : null; io?.observe(canvas);
  const vis = () => { if (!document.hidden) loop(); }; document.addEventListener('visibilitychange', vis);
  let ema = 0, slow = 0, frames = 0, wasIntro = true;
  function loop() { if (!raf && !dead && info) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0; if (dead || !visible || document.hidden) return;
    const raw = (now - last) / 1000 || .016, dt = Math.min(.05, raw); last = now;
    // a slow device steps its resolution down; a gap over a quarter second is the tab being held back, not the device
    if (frames++ > 10 && raw < .25) {
      ema = mix(ema, raw, .06);
      if (ema > .042 && ++slow > 45) { slow = 0; ema = .03; const next = ratio > 1 ? 1 : ratio > .75 ? .75 : ratio;
        if (next !== ratio) { ratio = next; renderer.setPixelRatio(ratio); resize(); } }
    }
    shared.time.value += reduced ? 0 : dt;
    if (Math.abs(shift[0] - inset[0]) + Math.abs(shift[1] - inset[1]) > .5) { const e = 1 - Math.exp(-dt * 6); shift = [mix(shift[0], inset[0], e), mix(shift[1], inset[1], e)]; offset(); }
    const p = place(dt);
    if (wasIntro && introT >= 1) { wasIntro = false; adopt(); goHome(); onReady?.('intro-done'); }
    cutaway(p);
    const k = 1 - Math.exp(-dt * 7), pulse = .5 + .5 * Math.sin(shared.time.value * 2.4);
    for (const part of Object.values(parts)) {
      const u = part.mesh.material.uniforms;
      part.glow = mix(part.glow, part.want.glow, k); part.dim = mix(part.dim, part.want.dim, k);
      u.glow.value = part.glow; u.dim.value = part.dim; u.pulse.value = part.want.glow > .9 ? pulse : 0;
    }
    // once, when the room appears: every place that can be chosen lights up in a wave from the door, then settles to a faint ring
    const since = (now - hintAt) / 1000;
    for (const [id, hl] of Object.entries(halos)) {
      const order = clamp((hl.centre.x + hl.centre.y) / 20) * .7;
      const hint = reduced ? 0 : smooth(order, order + .25, since) * (1 - smooth(order + .9, order + 1.5, since));
      hl.on = mix(hl.on, Math.max(hl.want, hint), k); hl.sel = mix(hl.sel, focused?.includes(id) || states[id] === 'picked' ? 1 : 0, k);
      hl.mesh.material.uniforms.on.value = hl.on; hl.mesh.material.uniforms.sel.value = hl.sel; hl.mesh.visible = hl.on + hl.sel > .01;
    }
    renderer.render(scene, camera);
    loop();
  }

  function destroy() {
    if (dead) return; dead = true; cancelAnimationFrame(raf); ro?.disconnect(); io?.disconnect(); document.removeEventListener('visibilitychange', vis);
    canvas.removeEventListener('webglcontextlost', lost);
    for (const [ev, fn] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['wheel', wheel]]) canvas.removeEventListener(ev, fn);
    scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); });
    Object.values(atlases).forEach(t => t.dispose()); renderer.dispose();
  }
  return {
    set, focus, destroy,
    inset(x, y = 0) { inset = [x, y]; },
    skip() { if (introT < 1) { finishIntro(); adopt(); goHome(); } },
    zoom(dir) { if (introT < 1) { finishIntro(); adopt(); } velAz = velEl = 0; want.dist = clamp(want.dist * (dir > 0 ? 1.28 : 1 / 1.28), ...lim.dist); },
    home() { focus(null); },
    // for tests: where the camera is and what it shows
    where(id) { const hl = halos[id]; if (!hl) return null; const q = toThree(hl.centre.clone().setZ(hl.centre.z + .5)).project(camera), r = canvas.getBoundingClientRect();
      return [r.left + (q.x + 1) / 2 * r.width, r.top + (1 - q.y) / 2 * r.height]; },
    debug: () => ({ intro: introT, ratio, ema, cam: camera.position.toArray(), parts: Object.keys(parts).length, halos: Object.fromEntries(Object.entries(halos).map(([k, v]) => [k, +v.on.toFixed(2)])) })
  };
}
