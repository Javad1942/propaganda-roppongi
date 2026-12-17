// The bar's lanterns in 3D. Modelled and lit in Blender (see blender/), drawn behind the page's text.
// One string of eleven lanterns hangs in the hero, comes loose as you scroll, turns around you and
// settles on the opening hours. The tall one carries the name and waits again further down.
// The page decides where things hang: every resting place is an ordinary element, so layout stays in CSS.
import {
  BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh,
  LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, OneFactor, PerspectiveCamera, PlaneGeometry, Points, Quaternion,
  RepeatWrapping, Scene, ShaderMaterial, Texture, Vector3, WebGLRenderer, ZeroFactor, Euler
} from 'three';
import { makeTally } from './tally3d';
import { makeWalk } from './walk3d';

const COUNT = 11;
const ROUND = {width:.81, hook:.39 + .179 + .09};          // model units: paper diameter, centre to top of the hook
const TALL = {width:.62, hook:.55 + .179 + .09};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- Materials ---------- */

const COMMON = `
  attribute float aPower; attribute float aGold;
  varying vec2 vUv; varying vec3 vN; varying vec3 vUp; varying vec3 vP; varying vec3 vBulb; varying float vS; varying float vPower; varying float vGold; varying float vY;
  void main() {
    mat4 m = modelViewMatrix * instanceMatrix;
    vec4 p = m * vec4(position, 1.);
    vUv = uv; vP = p.xyz; vS = length(instanceMatrix[0].xyz); vY = position.y;
    vN = normalize(mat3(m) * normal); vUp = normalize(mat3(m) * vec3(0., 1., 0.));
    vBulb = (m * vec4(0., -.03, 0., 1.)).xyz;
    vPower = aPower; vGold = aGold;
    gl_Position = projectionMatrix * p;
  }`;
const VARY = `
  precision highp float;
  varying vec2 vUv; varying vec3 vN; varying vec3 vUp; varying vec3 vP; varying vec3 vBulb; varying float vS; varying float vPower; varying float vGold; varying float vY;
  vec3 film(vec3 x) { return pow(1. - exp(-x), vec3(1. / 2.2)); }
  float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5; }`;

// Washi: the baked light that comes through, plus what a bake cannot hold: the bulb's bright
// centre that slides across the paper as you move, and the paper thickening towards its edge.
const PAPER = VARY + `
  uniform sampler2D lit; uniform sampler2D bumps;
  void main() {
    vec3 v = normalize(-vP);
    vec3 n = normalize(gl_FrontFacing ? vN : -vN);
    vec3 t = normalize(cross(vUp, n) + 1e-5), b = cross(n, t);
    vec3 d = texture2D(bumps, vUv).xyz * 2. - 1.;
    n = normalize(t * d.x + b * d.y + n * max(d.z, .2));
    float l = texture2D(lit, vUv).r; l *= l;
    vec3 ray = normalize(vP);
    vec3 off = vBulb - ray * dot(vBulb, ray);
    float centre = exp(-dot(off, off) / (vS * vS * .030));
    float facing = clamp(dot(n, v), 0., 1.);
    float edge = mix(.42, 1., pow(facing, .55));
    float light = l * edge * (.62 + 1.25 * centre) * vPower;
    if (!gl_FrontFacing) light *= 1.7;
    // Dim paper is ember coloured, bright paper burns towards yellow.
    vec3 tint = mix(vec3(1., mix(.018, .075, light), .006), vec3(1., mix(.19, .42, clamp(light, 0., 1.)), .022), vGold);
    vec3 c = tint * light * 3.1 + vec3(.5, .20, .03) * light * light * (.05 + .28 * centre);
    // Room light on the sheet itself, so an unlit lantern still reads as paper.
    float wrap = .35 + .65 * clamp(dot(n, normalize(vec3(.5, .55, .7))), 0., 1.);
    c += mix(vec3(.30, .020, .010), vec3(.46, .15, .025), vGold) * (.25 + .75 * sqrt(l)) * wrap * .16;
    c += vec3(1., .32, .14) * pow(1. - facing, 3.) * .035;
    gl_FragColor = vec4(film(c) + grain(gl_FragCoord.xy) / 255., 1.);
  }`;

// Lacquer, brass and wire share one small studio: two warm strip lights and the glow of the paper.
const HARD = VARY + `
  uniform vec3 base; uniform float metal; uniform float gloss; uniform float glow;
  vec3 room(vec3 r) {
    float strip = smoothstep(.07, .0, abs(r.x - .42 - r.y * .18)) * smoothstep(-.5, .3, r.y) + .6 * smoothstep(.05, .0, abs(r.x + .66)) * smoothstep(-.2, .5, r.y);
    return vec3(.030, .012, .009) + vec3(.16, .055, .030) * smoothstep(-.3, 1., r.y) + vec3(1., .60, .34) * strip * 1.5;
  }
  void main() {
    vec3 v = normalize(-vP); vec3 n = normalize(gl_FrontFacing ? vN : -vN);
    vec3 r = reflect(-v, n);
    float f = pow(1. - clamp(dot(n, v), 0., 1.), 5.);
    vec3 paper = normalize(vBulb - vP);
    vec3 tint = mix(vec3(1., .13, .035), vec3(1., .50, .13), vGold) * vPower;
    float near = clamp(dot(n, paper) * .6 + .4, 0., 1.);
    vec3 diffuse = base * (vec3(.12, .07, .05) + tint * near * 1.5);
    vec3 spec = room(r) + tint * pow(clamp(dot(r, paper), 0., 1.), 3.) * 1.1;
    vec3 c = mix(diffuse + spec * (.045 + .955 * f) * gloss, base * spec * 2.2, metal);
    c += vec3(1., .72, .36) * glow * (.15 + vPower * 5.);
    gl_FragColor = vec4(film(c), 1.);
  }`;

const ADD = {transparent:true, depthWrite:false, blending:CustomBlending, blendSrc:OneFactor, blendDst:OneFactor, blendSrcAlpha:ZeroFactor, blendDstAlpha:OneFactor};

const HALO_V = `
  attribute float aPower; attribute float aGold; varying vec2 vUv; varying float vPower; varying float vGold;
  void main() {
    vUv = uv * 2. - 1.; vPower = aPower; vGold = aGold;
    float s = length(instanceMatrix[0].xyz);
    vec4 p = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
    p.xyz += normalize(p.xyz) * s * .5;
    p.xy += position.xy * s * 3.3;
    gl_Position = projectionMatrix * p;
  }`;
const HALO_F = `
  precision highp float; varying vec2 vUv; varying float vPower; varying float vGold;
  float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5; }
  void main() {
    float r = length(vUv); float a = pow(clamp(1. - r, 0., 1.), 2.6) * vPower;
    vec3 c = mix(vec3(1., .20, .07), vec3(1., .52, .17), vGold) * a * .34;
    gl_FragColor = vec4(max(c + grain(gl_FragCoord.xy) * 1.5 / 255. * step(.002, a), 0.), 0.);
  }`;

const BOKEH_V = `
  attribute vec3 seed; uniform float size; uniform float fade; varying float vA; varying float vH;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.);
    gl_Position = projectionMatrix * p;
    gl_PointSize = size * mix(.35, 1., seed.x);
    vA = fade * mix(.02, .075, seed.y); vH = seed.z;
  }`;
const BOKEH_F = `
  precision mediump float; varying float vA; varying float vH;
  void main() {
    float r = length(gl_PointCoord * 2. - 1.);
    float disc = smoothstep(1., .72, r) * (.72 + .28 * smoothstep(.2, .8, r));
    gl_FragColor = vec4(mix(vec3(1., .16, .07), vec3(1., .60, .24), vH) * disc * vA, 0.);
  }`;

const CORD_V = `
  attribute float side; attribute vec2 warm; varying float vSide; varying vec2 vWarm;
  void main() { vSide = side; vWarm = warm; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const CORD_F = `
  precision mediump float; varying float vSide; varying vec2 vWarm;
  void main() {
    float n = sqrt(max(0., 1. - vSide * vSide));
    vec3 c = vec3(.16, .085, .06) * (.45 + .75 * n) + vec3(.85, .28, .12) * vWarm.x * (.25 + .75 * n);
    gl_FragColor = vec4(c, 1.) * vWarm.y;
  }`;

/* ---------- Loading ---------- */

async function model(root, name, info) {
  const bytes = await fetch(root + name + '.bin').then(r => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); });
  const parts = {};
  for (const [part, at] of Object.entries(info)) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Int16Array(bytes, at.pos[0], at.pos[1]), 3, true));
    g.setAttribute('normal', new BufferAttribute(new Int16Array(bytes, at.nor[0], at.nor[1]), 3, true));
    g.setAttribute('uv', new BufferAttribute(new Uint16Array(bytes, at.uv[0], at.uv[1]), 2, true));
    g.setIndex(new BufferAttribute(new Uint16Array(bytes, at.ix[0], at.ix[1]), 1));
    parts[part] = g;
  }
  return parts;
}
async function picture(url, anisotropy) {
  const img = new Image(); img.src = url; await img.decode();
  const t = new Texture(img);
  t.wrapS = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = anisotropy; t.needsUpdate = true;
  return t;
}

/* ---------- The scene ---------- */

export async function hang({canvas, root, reduced}) {
  const renderer = new WebGLRenderer({canvas, alpha:true, antialias:true, premultipliedAlpha:true, powerPreference:'high-performance'});
  const small = matchMedia('(max-width: 800px)').matches;
  const [info, ...maps] = await Promise.all([
    fetch(root + 'lantern.json').then(r => r.json()),
    ...['round-lit', 'round-normal', 'tall-lit', 'tall-normal'].map(n => picture(root + n + '.webp', small ? 2 : 8))
  ]);
  const [round, tall] = await Promise.all([model(root, 'round', info.round), model(root, 'tall', info.tall)]);

  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 10, 20000);
  const hard = (base, metal, gloss, glow = 0) => new ShaderMaterial({vertexShader:COMMON, fragmentShader:HARD, side:DoubleSide,
    uniforms:{base:{value:new Vector3(...base)}, metal:{value:metal}, gloss:{value:gloss}, glow:{value:glow}}});
  const fittings = {lacquer:hard([.020, .011, .009], 0, 1), brass:hard([.80, .50, .20], 1, 1), wire:hard([.10, .08, .07], .75, 1), bulb:hard([1, .8, .5], 0, 0, 1)};

  function family(parts, lit, bumps, count) {
    const power = new InstancedBufferAttribute(new Float32Array(count), 1), gold = new InstancedBufferAttribute(new Float32Array(count), 1);
    power.setUsage(DynamicDrawUsage); gold.setUsage(DynamicDrawUsage);
    const paper = new ShaderMaterial({vertexShader:COMMON, fragmentShader:PAPER, side:DoubleSide, uniforms:{lit:{value:lit}, bumps:{value:bumps}}});
    const halo = new ShaderMaterial({vertexShader:HALO_V, fragmentShader:HALO_F, ...ADD});
    const meshes = [];
    for (const [part, g] of [...Object.entries(parts), ['halo', new PlaneGeometry(1, 1)]]) {
      g.setAttribute('aPower', power); g.setAttribute('aGold', gold);
      const m = new InstancedMesh(g, part === 'paper' ? paper : part === 'halo' ? halo : fittings[part], count);
      m.frustumCulled = false; m.renderOrder = part === 'halo' ? 3 : 1; m.instanceMatrix.setUsage(DynamicDrawUsage);
      scene.add(m); meshes.push(m);
    }
    return {meshes, power, gold, count};
  }
  const string = family(round, maps[0], maps[1], reduced ? COUNT * 2 : COUNT);
  const guide = family(tall, maps[2], maps[3], 1);

  // The cord: one soft line through every hook, drawn as a ribbon that faces the camera.
  const STEP = 14, spans = COUNT + 1, cordPoints = spans * STEP + 1 + 2;
  const cord = new BufferGeometry();
  const cordAt = new BufferAttribute(new Float32Array(cordPoints * 6), 3), cordWarm = new BufferAttribute(new Float32Array(cordPoints * 4), 2);
  cordAt.setUsage(DynamicDrawUsage); cordWarm.setUsage(DynamicDrawUsage);
  cord.setAttribute('position', cordAt); cord.setAttribute('warm', cordWarm);
  cord.setAttribute('side', new BufferAttribute(Float32Array.from({length:cordPoints * 2}, (_, i) => i % 2 ? 1 : -1), 1));
  const cordIndex = [];
  for (let i = 0; i < cordPoints - 1; i++) if (i !== cordPoints - 3) { const a = i * 2; cordIndex.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  cord.setIndex(cordIndex);
  const cordMesh = new Mesh(cord, new ShaderMaterial({vertexShader:CORD_V, fragmentShader:CORD_F, side:DoubleSide, transparent:true, premultipliedAlpha:true}));
  cordMesh.frustumCulled = false; cordMesh.renderOrder = 1; scene.add(cordMesh);

  // Far lights of the street and the back bar, out of focus.
  const LIGHTS = small ? 14 : 26;
  const bokeh = new BufferGeometry();
  const bokehAt = new BufferAttribute(new Float32Array(LIGHTS * 3), 3); bokehAt.setUsage(DynamicDrawUsage);
  bokeh.setAttribute('position', bokehAt);
  bokeh.setAttribute('seed', new BufferAttribute(Float32Array.from({length:LIGHTS * 3}, (_, i) => hash(i + 3)), 3));
  const bokehMesh = new Points(bokeh, new ShaderMaterial({vertexShader:BOKEH_V, fragmentShader:BOKEH_F, ...ADD, depthTest:true, uniforms:{size:{value:40}, fade:{value:0}}}));
  bokehMesh.frustumCulled = false; bokehMesh.renderOrder = 0; scene.add(bokehMesh);

  // The photo walk and the record need their own models. They load after the lanterns are up, well before anyone scrolls there.
  let tally = null, walk = null;
  if (!reduced) (async () => {
    const props = await fetch(root + 'props.json').then(r => r.json());
    const [parts, wood, bumps] = await Promise.all([model(root, 'props', props), picture(root + 'frame-wood.webp', 4), picture(root + 'frame-normal.webp', 4)]);
    tally = makeTally(parts, scene); walk = makeWalk(parts, [wood, bumps], scene);
    tally?.measure(); dirty = true;
    document.documentElement.classList.add('hung');
  })().catch(() => document.documentElement.classList.add('flat'));

  /* ----- Where things hang ----- */
  let W = 1, H = 1, D = 1, unit = 60, ratio = Math.min(devicePixelRatio || 1, 2), page = {};
  const box = node => { const r = node.getBoundingClientRect(); return {x:r.left + r.width / 2, y:r.top + r.height / 2 + scrollY, w:r.width, h:r.height, top:r.top + scrollY}; };
  function measure() {
    W = canvas.clientWidth; H = canvas.clientHeight; D = H / 2 / Math.tan(camera.fov * Math.PI / 360);
    camera.aspect = W / H; camera.position.z = D; camera.near = D * .04; camera.far = D * 9; camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio); scene.userData.dpr = ratio; renderer.setSize(W, H, false);
    const hours = [...document.querySelectorAll('.string li .spot')].map(box);
    const gather = document.querySelector('.gather');
    page = {hours, gold:[...document.querySelectorAll('.string li')].map(li => li.classList.contains('warm')),
      now:[...document.querySelectorAll('.string li')].findIndex(li => li.classList.contains('now')),
      gather:gather && box(gather), perches:[...document.querySelectorAll('.perch')]};
    tally?.measure();
    unit = hours.length ? Math.max(18, hours[0].w) : 60;
    // The string is in place once its middle has risen to three fifths of the window.
    page.land = hours.length ? Math.max(H * .4, hours[5].y - H * .60) : H;
    bokehMesh.material.uniforms.size.value = (small ? 46 : 74) * ratio;
    dirty = true;
  }

  // A pose is {x, y: px in the window, d: paper diameter in px, turn}. Depth follows from d.
  const HERO_WIDE = [[.335,-.035,.27],[.405,.085,.155],[.462,.140,.108],[.512,.165,.082],[.556,.176,.068],[.600,.172,.064],[.646,.156,.070],[.697,.130,.086],[.757,.090,.120],[.838,.030,.185],[.965,-.050,.33]];
  const HERO_TALL = [[-.06,.215,.150],[.12,.178,.086],[.235,.166,.060],[.325,.163,.046],[.40,.162,.038],[.475,.160,.036],[.55,.156,.039],[.635,.148,.048],[.735,.134,.066],[.865,.112,.098],[1.06,.085,.170]];
  const tallScreen = () => W / H < .82;
  // On a short phone the headline starts near the top, so everything hangs higher and smaller.
  const shortScreen = () => tallScreen() && H < 680;
  function heroPose(n, scroll) {
    const [x, y, d] = (tallScreen() ? HERO_TALL : HERO_WIDE)[n];
    return {x:x * W, y:(y - (shortScreen() ? .115 : 0)) * H - scroll * mix(.10, .55, clamp(d * 3)), d:d * H, turn:n * 1.7};
  }
  function ringPose(n, p) {
    // Half way down they circle the reader, the near ones large, the far ones small.
    const a = n / COUNT * Math.PI * 2 + p * 3.3 - 1.1, s = Math.sin(a), t = tallScreen();
    return {x:W * (t ? .5 : .71) + Math.cos(a) * W * (t ? .42 : .235), y:H * ((t ? .40 : .44) - s * .13 + (n - 5) * .03), d:H * (t ? .070 : .112) * Math.exp(s * .82), turn:n * 1.7 + 2.2};
  }
  const hourPose = (n, scroll) => { const b = page.hours[n]; return {x:b.x, y:b.y - scroll, d:b.w, turn:n * 1.7 + 4.4}; };
  function gatherPose(n, scroll) {
    const b = page.gather, q = n / 10, edge = Math.abs(q - .5) * 2, t = tallScreen();
    const enter = reduced ? 1 : smooth(0, 1, (scroll + H - b.top) / (b.h * .95) - .05 - edge * .12);
    const d = b.h * (t ? mix(.17, .40, edge ** 2.2) : mix(.155, .52, edge ** 2.4));
    return {x:mix(W * (.5 + (q - .5) * 2.2), W * mix(-.015, 1.015, q), enter), y:b.top - scroll + b.h * ((t ? .14 : .10) + (1 - edge ** 2) * .26) - (1 - enter) * H * .28,
      d:d * mix(1.9, 1, enter), turn:n * 1.7 + enter * 2.4, power:mix(.12, 1, smooth(.35, .9, enter))};
  }
  const blend = (a, b, t) => ({x:mix(a.x, b.x, t), y:mix(a.y, b.y, t), d:Math.exp(mix(Math.log(a.d), Math.log(b.d), t)), turn:mix(a.turn, b.turn, t), power:mix(a.power ?? 1, b.power ?? 1, t)});
  const atGather = scroll => page.gather && scroll + H * 1.1 > page.gather.top && Math.abs(page.gather.y - scroll - H / 2) < Math.abs((page.hours[5]?.y ?? -1e9) - scroll - H / 2);

  function poseOf(n, scroll) {
    if (reduced) return n < COUNT ? heroStill(n, scroll) : atGather(scroll) ? gatherPose(n - COUNT, scroll) : hourPose(n - COUNT, scroll);
    if (atGather(scroll)) return gatherPose(n, scroll);
    // Lanterns leave one after another, nearest first, and all arrive together with the hours.
    const lag = Math.abs(n - 5) / 5, p = clamp(scroll / page.land), own = clamp((p - (1 - lag) * .10) / (1 - (1 - lag) * .10));
    if (own <= 0) return heroPose(n, scroll);
    if (own >= 1) return hourPose(n, scroll);
    const ring = ringPose(n, own), out = smooth(0, .5, own), hour = hourPose(n, scroll);
    // They drop to the line on the right, clear of the heading, and are then drawn out along it to the left.
    const pose = blend(blend(heroPose(n, scroll), ring, out), hour, smooth(.40, .80, own)), x = smooth(.60, 1, own);
    pose.x = mix(mix(heroPose(n, scroll).x, ring.x, out), hour.x, tallScreen() ? smooth(.45, 1, own) : x);
    // On phones they pass behind the words, so they burn low on the way.
    if (tallScreen()) pose.power = 1 - .55 * Math.max(smooth(.04, .16, own) * (1 - smooth(.40, .52, own)), smooth(.50, .64, own) * (1 - smooth(.84, 1, own)));
    return pose;
  }
  const heroStill = (n, scroll) => { const pose = heroPose(n, 0); pose.y -= scroll; return pose; };

  function guidePose(scroll) {
    const t = tallScreen(), cramped = shortScreen();
    const hero = {x:W * (cramped ? .9 : t ? .875 : .872), y:H * (cramped ? .5 : t ? .55 : .545), d:t ? Math.min(H * (cramped ? .1 : .118), W * .25) : H * .275, turn:-1.0};
    if (scroll < H * 1.4) {
      const p = reduced ? 0 : clamp(scroll / (H * .82)), e = p * p * (3 - 2 * p);
      return {x:hero.x + (W * (t ? .62 : .46) + H * .16) * e ** 1.7, y:hero.y - scroll * (reduced ? 1 : .16) - H * .10 * e, d:hero.d * Math.exp(e * 1.35), turn:hero.turn - e * 2.2, power:1};
    }
    let best = null;
    for (const node of page.perches) { const b = box(node); if (!best || Math.abs(b.y - scroll - H / 2) < Math.abs(best.y - scroll - H / 2)) best = b; }
    if (!best) return {x:-W, y:-H * 3, d:H * .1, turn:0};
    const through = clamp((scroll + H - best.top) / (H + best.h));
    return {x:best.x, y:best.y - scroll, d:Math.min(best.w * .86, best.h * .50), turn:reduced ? -1.0 : mix(-2.9, .9, through), power:mix(.15, 1, smooth(.12, .34, through))};
  }

  /* ----- Motion ----- */
  const bodies = Array.from({length:string.count + 1}, (_, n) => ({ax:0, az:0, vx:0, vz:0, px:null, py:0, on:reduced ? 1 : 0, shown:false, hook:new Vector3(), n}));
  const wind = {x:-1e4, y:0, vx:0, vy:0};
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    wind.vx = mix(wind.vx, e.clientX - wind.x, wind.x < -9e3 ? 0 : .4); wind.vy = mix(wind.vy, e.clientY - wind.y, wind.x < -9e3 ? 0 : .4);
    wind.x = e.clientX; wind.y = e.clientY;
  }, {passive:true});

  // The bell at the end of the string (bell.jsx). When it rings, a flare and a tug run along the lanterns from its end.
  let ringAt = -10;
  addEventListener('bell:ring', () => { ringAt = performance.now() / 1000; dirty = true; });
  const fromBell = (n, t) => t - ringAt - (COUNT - 1 - n % COUNT) * .06;
  const M = new Matrix4(), P = new Vector3(), Q = new Quaternion(), S = new Vector3(), E = new Euler(), O = new Vector3();
  let dirty = true, born = 0, lastScroll = scrollY, lastT = 0, speed = 0, slow = 0, frames = 0, lookX = 0, lookY = 0;
  const gaze = {x:0, y:0};

  // A fluorescent start: two false starts, then it holds.
  function strike(t) { return t < 0 ? 0 : t < .07 ? .55 : t < .16 ? .08 : t < .24 ? .8 : t < .33 ? .25 : mix(.6, 1, smooth(.33, .75, t)); }

  function place(group, i, body, shape, pose, t, dt) {
    const world = unit / ROUND.width, size = world * shape.width;
    const z = D * (1 - size / Math.max(pose.d, 1)), k = (D - z) / D;
    const reach = pose.d / shape.width * (shape.hook + .4);
    body.shown = pose.y > -reach && pose.y < H + reach && pose.x > -reach && pose.x < W + reach;
    const cx = (pose.x - W / 2) * k, cy = (H / 2 - pose.y) * k, len = shape.hook * world;
    if (!reduced) {
      const dx = body.px === null ? 0 : pose.x - body.px;
      body.px = pose.x;
      const gx = pose.x - wind.x, gy = pose.y - wind.y, near = Math.exp(-(gx * gx + gy * gy) / (pose.d * pose.d * 1.6 + 2500));
      const breeze = Math.sin(t * .83 + body.n * 1.31) * .10 + Math.sin(t * 1.37 + body.n * 2.7) * .05;
      const since = shape === ROUND ? fromBell(body.n, t) : -1, tug = since > 0 && since < .3 ? -6 * Math.exp(-(((since - .05) / .05) ** 2)) : 0;
      const fx = -22 * body.ax - 1.5 * body.vx + breeze + tug - clamp(dx / Math.max(pose.d, 40), -.3, .3) * 26 + near * clamp(wind.vx, -40, 40) * .20;
      const fz = -22 * body.az - 1.5 * body.vz + breeze * .6 + clamp(speed, -60, 60) * .085 - near * clamp(wind.vy, -40, 40) * .12;
      body.vx += fx * dt; body.vz += fz * dt; body.ax = clamp(body.ax + body.vx * dt, -.7, .7); body.az = clamp(body.az + body.vz * dt, -.7, .7);
    }
    body.hook.set(cx, cy + len, z);
    E.set(body.az, 0, body.ax, 'XYZ'); Q.setFromEuler(E);
    O.set(0, -len, 0).applyQuaternion(Q);
    P.copy(body.hook).add(O);
    E.set(0, pose.turn + (reduced ? 0 : Math.sin(t * .22 + body.n) * .22), 0); Q.multiply(new Quaternion().setFromEuler(E));
    S.setScalar(body.shown ? world : 0);
    M.compose(P, Q, S);
    for (const m of group.meshes) m.setMatrixAt(i, M);
    const start = shape === TALL ? .15 : .55 + body.n * .085;
    const on = reduced ? 1 : strike(t - born - start);
    group.power.array[i] = on * (pose.power ?? 1) * (reduced ? 1 : 1 + Math.sin(t * 7.3 + body.n * 5) * .008);
    return on;
  }

  function drawCord() {
    const hooks = bodies.slice(0, COUNT).map(b => b.hook), at = cordAt.array, warm = cordWarm.array;
    const first = hooks[0].clone().multiplyScalar(2).sub(hooks[1]), last = hooks[COUNT - 1].clone().multiplyScalar(2).sub(hooks[COUNT - 2]);
    const lift = unit * .7; first.y += lift; last.y += lift;
    const tie = !reduced && document.querySelector('.bell-tie'), on = tie && !atGather(scrollY) ? smooth(.82, 1, clamp(scrollY / page.land)) : 0;
    if (on > 0) {
      const b = tie.getBoundingClientRect(), z = hooks[COUNT - 1].z, k = (D - z) / D;
      last.set(mix(last.x, (b.left - W / 2) * k, on), mix(last.y, (H / 2 - b.top) * k, on), mix(last.z, z, on));
    }
    const pts = [first, ...hooks, last], p = new Vector3(), q = new Vector3();
    const point = (s, out) => {
      const i = Math.min(spans - 1, Math.floor(s)), f = s - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], e = pts[Math.min(pts.length - 1, i + 2)];
      const f2 = f * f, f3 = f2 * f;
      for (const k of ['x', 'y', 'z']) out[k] = .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * f2 + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * f3);
      out.y -= Math.sin(Math.PI * f) * b.distanceTo(c) * .055;
      return out;
    };
    const ribbon = (i, a, b, width, glow, alpha = 1) => {
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l * width, ny = dx / l * width, o = i * 6;
      at[o] = a.x - nx; at[o + 1] = a.y - ny; at[o + 2] = a.z; at[o + 3] = a.x + nx; at[o + 4] = a.y + ny; at[o + 5] = a.z;
      warm[i * 4] = warm[i * 4 + 2] = glow; warm[i * 4 + 1] = warm[i * 4 + 3] = alpha;
    };
    const width = Math.max(.75, unit * .013);
    for (let i = 0; i < cordPoints - 2; i++) {
      const s = i / STEP; point(s, p); point(Math.min(spans, s + .02), q); if (s >= spans) { q.copy(p); p.x -= .01; }
      ribbon(i, p, q, width, Math.exp(-((s - Math.round(s)) ** 2) * 60) * .32);
    }
    const h = bodies[string.count].hook, up = h.clone(), open = scrollY < H * 1.4;   // in the hero it runs to the ceiling, further down it fades into the dark
    up.y += unit * (open ? 14 : .75);
    ribbon(cordPoints - 2, h, up, width * .8, .3); ribbon(cordPoints - 1, up, {x:up.x, y:up.y + 1}, width * .8, 0, open ? 1 : 0);
    cordAt.needsUpdate = cordWarm.needsUpdate = true;
  }

  const photo = document.querySelector('.panorama'), body = document.querySelector('.hero-body');
  function frame(ms) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const t = ms / 1000, dt = Math.min(.04, t - lastT || .016), scroll = scrollY, moved = scroll - lastScroll;
    const idle = Math.abs(moved) < .5 && Math.abs(wind.vx) < .5;
    const ringing = t - ringAt < 2.4;
    if (reduced && !dirty && !moved && !ringing) return;
    // At rest only the breeze moves them: every second frame is enough.
    if (!reduced && idle && !ringing && born && t - born > 3 && Math.abs(speed) < .5 && ++frames % 2) return;
    if (dirty && born) dirty = false;
    lastT = t; lastScroll = scroll;
    if (!born) { born = t; dirty = false; }
    speed = mix(speed, moved, .22); wind.vx *= .86; wind.vy *= .86;

    if (!reduced) {   // a few degrees of parallax with the pointer
      const mx = wind.x < -9e3 ? 0 : wind.x / W - .5, my = wind.x < -9e3 ? 0 : wind.y / H - .5, near = 1 - smooth(.3, 1, scroll / page.land);
      lookX = mix(lookX, mx * near, .045); lookY = mix(lookY, my * near, .045);
      camera.position.set(lookX * W * .055, -lookY * H * .05, D); camera.lookAt(0, 0, 0);
    }
    let any = false;
    for (let n = 0; n < string.count; n++) {
      const pose = poseOf(n, scroll);
      place(string, n, bodies[n], ROUND, pose, t, dt);
      // Gold while the night's event runs. A change of night passes along the string, lantern by lantern.
      const lit = page.gold[n % COUNT] && !atGather(scroll) ? smooth(.2, .8, reduced ? +(n >= COUNT) : scroll / page.land) : 0;
      string.gold.array[n] = reduced ? lit : mix(string.gold.array[n], lit, 1 - Math.exp(-dt * (9 - .45 * (n % COUNT))));
      if (page.now === n % COUNT && (!reduced || n >= COUNT)) string.power.array[n] *= 1.35;
      const since = fromBell(n, t);
      if (since > -.2 && since < 1.5) string.power.array[n] *= 1 + 1.3 * Math.exp(-(((since - .12) / .17) ** 2));
      any = any || bodies[n].shown;
    }
    const lead = bodies[string.count];
    const on = place(guide, 0, lead, TALL, guidePose(scroll), t, dt);
    guide.gold.array[0] = 1;
    if (photo && !reduced && scroll < H * 2) {
      const p = clamp(scroll / (H * 1.15));
      photo.style.setProperty('--out', p.toFixed(4));
    }
    for (const g of [string, guide]) { for (const m of g.meshes) m.instanceMatrix.needsUpdate = true; g.power.needsUpdate = g.gold.needsUpdate = true; }
    if (any || lead.shown) drawCord();
    cordMesh.visible = any || lead.shown;

    const b = bokehAt.array, rows = H * 1.5;
    for (let i = 0; i < LIGHTS; i++) {
      const far = mix(1.6, 4.2, hash(i * 3.1 + .7)), y = hash(i * 7.7 + .2) * rows - scroll / far * .8 + (reduced ? 0 : Math.sin(t * .13 + i) * 6);
      b[i * 3] = (hash(i * 5.3) - .5) * W * 1.15 * far; b[i * 3 + 1] = (rows / 2 - (((y % rows) + rows) % rows)) * far; b[i * 3 + 2] = D * (1 - far);
    }
    bokehAt.needsUpdate = true;
    bokehMesh.material.uniforms.fade.value = on * mix(.55, 1, smooth(.2, .8, scroll / H));
    const look = {x:wind.x < -9e3 ? 0 : clamp(wind.x / W - .5, -.5, .5), y:wind.x < -9e3 ? 0 : clamp(wind.y / H - .5, -.5, .5)};
    gaze.x = mix(gaze.x, look.x, .06); gaze.y = mix(gaze.y, look.y, .06);
    walk?.update(W, H, D, t, dt, gaze); tally?.update(W, H, D, t);
    renderer.render(scene, camera);
    if (!canvas.classList.contains('on')) { canvas.classList.add('on'); document.documentElement.classList.add('awake'); }

    // Give up sharpness before smoothness on slower graphics.
    if (!reduced && !idle) {
      slow = mix(slow, dt, .04);
      if (slow > .026 && ratio > 1 && t - born > 4) { ratio = Math.max(1, ratio - .35); slow = .016; renderer.setPixelRatio(ratio); scene.userData.dpr = ratio; renderer.setSize(W, H, false); bokehMesh.material.uniforms.size.value = (small ? 46 : 74) * ratio; }
    }
  }
  let running = true, raf = 0;
  const visible = () => { running = !document.hidden; cancelAnimationFrame(raf); if (running) { lastT = 0; raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', visible);
  const watch = new ResizeObserver(measure); watch.observe(canvas); watch.observe(document.getElementById('home'));
  canvas.addEventListener('webglcontextlost', () => { running = false; cancelAnimationFrame(raf); document.documentElement.classList.add('no3d'); canvas.classList.remove('on'); });
  const hours = document.querySelector('.string ol');
  if (hours) new MutationObserver(measure).observe(hours, {subtree:true, attributes:true, attributeFilter:['class']});
  measure(); visible();
  return {measure};
}
