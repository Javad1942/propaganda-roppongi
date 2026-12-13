// The counter on the menu page. Blender rendered every lamp on its own, with empty and with full glasses, in linear light.
// Here they are added up again: choosing a glass brings up its lamp and pours the drink. Plain WebGL2, one rectangle.
import info from './counter-info';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = t => t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 2.2);
const ASPECT = 2400 / 1008, COUNT = info.glasses.length, CUPS = info.vessels.length;
const glassOf = k => Math.max(0, k - 1);                     // the first glass stands for two shots
const POUR = [.8, .62, 1.0, 1.7, 1.05, 1.5, 1.15, 1.5];       // seconds, by the size of the drink
const DRINK = [[.75,.16,.03],[.80,.02,.03],[.95,.16,.16],[.95,.52,.08],[.85,.30,.04],[.80,.92,.84],[.50,.01,.03],[.16,.035,.012]];
const FIZZ = [0,0,0,1,0,.8,0,.7];

const HEAD = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform float time; uniform vec2 size; uniform vec4 view;
vec3 un(vec3 c) { return c * c * c; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
// AgX, the view the Blender scenes were judged in, with a punchy look
vec3 agx(vec3 x) {
  const mat3 m = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104);
  vec3 v = clamp((log2(max(m * x * ${Math.pow(2, info.exposure).toFixed(4)}, 1e-10)) + 12.47393) / 16.5, 0., 1.), a = v * v, b = a * a;
  v = 15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232;
  v = pow(clamp(v, 0., 1.), vec3(${info.power.toFixed(3)})); v = mix(vec3(dot(v, vec3(.2126, .7152, .0722))), v, ${info.sat.toFixed(3)});
  return clamp(inverse(m) * v, 0., 1.);
}
vec3 print(vec3 c) { return agx(c) + (hash(gl_FragCoord.xy + fract(time) * 61.) - .5) / 90.; }
`;
const VERT = `#version 300 es
in vec2 p; out vec2 uv; uniform vec4 view; void main() { uv = view.xy + vec2(p.x * .5 + .5, .5 - p.y * .5) * view.zw; gl_Position = vec4(p, 0., 1.); }`;

const n2 = list => list.map(v => v.toFixed(5));
const COUNTER = HEAD + `
uniform sampler2D dry, wet; ${info.own.map((_, i) => `uniform sampler2D g${i};`).join(' ')}
uniform float lit[${COUNT}], fill[${CUPS}], stir[${CUPS}], tilt[${CUPS}], live[${CUPS}]; uniform vec2 jet[${CUPS}];
const float A = ${ASPECT.toFixed(5)}, HALF = ${info.half.toFixed(5)};
const vec4 cup[${CUPS}] = vec4[](${info.vessels.map(v => `vec4(${n2([v.x, v.w, v.lo, v.hi])})`).join(',')});
const vec2 foot[${CUPS}] = vec2[](${info.vessels.map(v => `vec2(${n2([v.base, v.oval])})`).join(',')});
const float prof[${CUPS * 6}] = float[](${n2(info.vessels.flatMap(v => v.prof))});
const vec3 tint[${CUPS}] = vec3[](${DRINK.map(c => `vec3(${n2(c)})`).join(',')});
const float fizz[${CUPS}] = float[](${n2(FIZZ)});
float wide(int k, float f) { float x = clamp(f, 0., .9999) * 5.; int i = k * 6 + int(x); return mix(prof[i], prof[i + 1], fract(x)); }
vec3 own(sampler2D s, float x, vec2 at, vec2 shift, float r, float scale) {
  float u = (at.x - x) / HALF * .5 + .5, fade = smoothstep(0., .22, u) * smoothstep(1., .78, u); if (fade <= 0.) return vec3(0.);
  vec3 a = un(textureLod(s, vec2(u * .5, at.y), 0.).rgb), b = un(textureLod(s, vec2((u + shift.x / HALF * .5) * .5 + .5, at.y + shift.y), 0.).rgb);
  return mix(a, b, r) * scale * fade;
}
void main() {
  vec2 at = uv; int k = 0; float near = 9.;
  for (int i = 0; i < ${CUPS}; i++) { float d = abs(at.x - cup[i].x); if (d < near) { near = d; k = i; } }
  if (k == 1 && at.y < .6 && at.x > .15) k = 2;                                        // the bowl of the coupe hangs over the second shot
  vec4 c = cup[k]; float f = fill[k], level = mix(c.z, c.w, f), u = (at.x - c.x) / (c.y * wide(k, f)), y = at.y;
  // The surface tips with the movement and carries a small wave
  float wave = (sin(u * 5. + time * 13.) * .6 + sin(u * 8.3 - time * 17.)) * .0022 * stir[k];
  level += (tilt[k] * u * .02 + wave) * smoothstep(0., .08, f);
  float arc = sqrt(max(0., 1. - u * u)), front = level + foot[k].y * arc * 1.15, foam = k == 3 ? .112 : foot[k].y * 2.3;
  float r = smoothstep(level - foot[k].y * arc - .002, level - foot[k].y * arc + .0025, y);
  // Near the surface the finished drink is borrowed from where it will end up, so the surface (and the head of a beer) rises as one
  float shift = (c.w - level) * smoothstep(foam + .035, foam, y - level) * step(y, foot[k].x) * smoothstep(level - .035, level - .02, y);
  if (y > foot[k].x) { float m = 2. * foot[k].x - y; r = smoothstep(level - .012, level + .012, m); shift = 0.; }
  r *= smoothstep(0., .05, f);
  // Inside the glass at this height; what is borrowed is squeezed to the same width, so nothing spills through the wall
  float row = wide(k, clamp((c.z - y) / (c.z - c.w), 0., 1.)), side = (at.x - c.x) / (c.y * row);
  r = mix(f * f, r, smoothstep(1.16, 1.03, abs(side)));
  r = max(r, smoothstep(.985, 1., f)); shift *= 1. - smoothstep(.985, 1., f);
  shift *= smoothstep(1.16, 1.03, abs(side));
  vec2 from = vec2((at.x - c.x) * (wide(k, clamp((c.z - y - shift) / (c.z - c.w), 0., 1.)) / max(row, .04) - 1.) * step(1e-5, abs(shift)) * step(y, c.z), shift);

  vec3 a = un(textureLod(dry, at, 0.).rgb), b = un(textureLod(wet, at + from, 0.).rgb);
  vec3 room = mix(a, b, r) * ${(info.room * 1.25).toFixed(4)};
  room *= 1. + .10 * sin(time * .8 + floor(at.x * 10.3) * 2.4) * smoothstep(.34, .2, at.y);              // the lanterns breathe
  vec3 sum = room; float here = lit[k < 1 ? 0 : k - 1];
${info.own.map((s, i) => `  if (lit[${i}] > .002) sum += own(g${i}, ${info.glasses[i].toFixed(5)}, at, ${i ? `k == ${i + 1}` : 'k < 2'} ? from : vec2(0.), ${i ? `k == ${i + 1}` : 'k < 2'} ? r : step(.5, fill[k]), ${s.toFixed(4)}) * lit[${i}] * mix(vec3(1.25, .55, .25), vec3(1.), smoothstep(0., .8, lit[${i}]));`).join('\n')}

  // Bubbles climb through beer, tonic and cola
  if (fizz[k] > 0. && here > .01 && y < c.z && abs(u) < .86) {
    float top = level + foam + .006, glow = 0.;
    for (int l = 0; l < 2; l++) {
      float s = l == 0 ? 11. : 19.; vec2 q = vec2(u * s * .5, (y + time * (l == 0 ? .046 : .066)) * s * 3.1), id = floor(q), w = fract(q) - .5;
      float h = hash(id + float(l) * 31. + float(k) * 7.); if (h > .62) continue;
      w.x += (h - .3) * .9 + sin(time * 3. + h * 40.) * .05; w.y += (hash(id + 9.) - .5) * .5; w.x *= c.y * A / (s * .5) * s * 3.1;
      float R = .05 + .13 * fract(h * 17.), d = length(w); glow += (smoothstep(R, R * .72, d) * .25 + smoothstep(R * .4, 0., length(w + R * .4)) * 1.1 + smoothstep(.035, 0., abs(d - R)) * .4);
    }
    sum += glow * fizz[k] * here * mix(vec3(1.), tint[k], .45) * .42 * smoothstep(top, top + .02, y) * smoothstep(c.z, c.z - .03, y) * smoothstep(.86, .7, abs(u));
  }
  // The stream, from above the picture down to the surface
  vec2 j = jet[k];
  if (j.y > j.x) {
    float sway = (noise(vec2(y * 9. - time * 7., 2.)) - .5) * .0032, thin = mix(.0062, .0037, smoothstep(.0, .6, y)) * (1. + .35 * (noise(vec2(y * 26. - time * 15., 7.)) - .5));
    float d = ((at.x - c.x) * A + sway) / thin, body = smoothstep(1., .82, abs(d)) * smoothstep(j.x - .004, j.x + .05, y) * smoothstep(min(j.y, level + .012), min(j.y, level + .012) - .006, y);
    vec3 s = tint[k] * (.35 + 1.1 * smoothstep(1., -.4, d)) + vec3(1., .86, .66) * (smoothstep(.22, 0., abs(d + .45)) * 1.5 + smoothstep(.16, 0., abs(d - .62)) * .6);
    sum = mix(sum, s * (.12 + here) * 1.1, body * .88);
    float ring = exp(-pow((length(vec2(u, (y - level) / (foot[k].y * 1.2))) - .35 - .25 * fract(time * 3.)) * 7., 2.)); sum += ring * stir[k] * here * tint[k] * .5 * step(abs(u), 1.);
  }
  o = vec4(print(sum), 1.);
}`;

const TABLE = HEAD + `
uniform sampler2D dry, g0, g1; uniform float lit[2];
void main() {
  vec3 sum = un(textureLod(dry, uv, 0.).rgb) * ${(info.table?.[0] || 1).toFixed(4)};
  for (int i = 0; i < 2; i++) if (lit[i] > .002) sum += un((i == 0 ? textureLod(g0, uv, 0.) : textureLod(g1, uv, 0.)).rgb) * (i == 0 ? ${(info.table?.[1] || 1).toFixed(4)} : ${(info.table?.[2] || 1).toFixed(4)}) * lit[i] * mix(vec3(1.25, .55, .25), vec3(1.), smoothstep(0., .8, lit[i]));
  // The coals glow with each draw and smoke curls off them
  vec2 c = (uv - vec2(.731, .118)) * vec2(1.786, 1.); float draw = .5 + .5 * sin(time * .9);
  sum += vec3(1., .13, .015) * exp(-dot(c, c) * 420.) * lit[1] * (.35 + .9 * draw * draw);
  vec2 q = (uv - vec2(.731, .10)) * vec2(1.786, 1.); float up = -q.y;
  if (up > -.02 && lit[1] > .01) {
    float t = time * .16, bend = (noise(vec2(up * 5. - t * 5., 3.)) - .5) * .30 * up + .16 * up * up + (noise(vec2(up * 15. - t * 11., 8.)) - .5) * .03;
    float w = .012 + up * .30, x = (q.x - bend) / w, s = exp(-x * x * 1.5);
    float curl = noise(vec2(x * 1.6 + noise(vec2(up * 11. - t * 9., 1.)) * 2., up * 13. - t * 11.)); s *= smoothstep(.2, .8, curl) * smoothstep(-.02, .03, up) * exp(-up * 4.5);
    sum += vec3(.80, .52, .38) * s * lit[1] * .30;
  }
  o = vec4(print(sum), 1.);
}`;

function start(canvas, source, textures, uniforms) {
  const gl = canvas.getContext('webgl2', {antialias:false, alpha:false, powerPreference:'high-performance', desynchronized:false});
  if (!gl) throw new Error('no webgl2');
  const program = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, source]]) {
    const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(uniforms.map(u => [u, gl.getUniformLocation(program, u)]));
  const units = {};
  textures.forEach((name, i) => {
    units[name] = i; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.uniform1i(gl.getUniformLocation(program, name), i);
  });
  async function load(name, url) {
    const img = new Image(); img.src = url; await img.decode();
    const bitmap = typeof createImageBitmap === 'function' ? await createImageBitmap(img, {colorSpaceConversion:'none', premultiplyAlpha:'none'}).catch(() => img) : img;
    if (gl.isContextLost()) return;
    gl.activeTexture(gl.TEXTURE0 + units[name]); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, bitmap);
  }
  return {gl, at, load};
}

// A machine without a graphics card would draw this picture by picture. Timed once, before anything is shown.
function tooSlow(gl, draw) {
  const spot = new Uint8Array(4), read = () => { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, spot); };
  read();
  for (let i = 0; i < 4; i++) { const t = performance.now(); read(); if (performance.now() - t < 130) return false; }   // one good frame is enough: the machine may just be busy
  return true;
}

// Runs a frame loop only while the canvas is on screen and the tab is visible.
function runner(canvas, frame) {
  let raf = 0, last = 0, seen = true;
  const tick = now => { const t = now / 1000, dt = last ? Math.min(.25, t - last) : .016, back = !last; last = t; raf = requestAnimationFrame(tick); frame(t, dt, back); };
  const sync = () => { cancelAnimationFrame(raf); raf = 0; last = 0; if (seen && !document.hidden) raf = requestAnimationFrame(tick); };
  const watch = typeof IntersectionObserver === 'function' ? new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; sync(); }, {rootMargin:'80px'}) : null;
  watch?.observe(canvas); document.addEventListener('visibilitychange', sync); sync();
  return () => { cancelAnimationFrame(raf); watch?.disconnect(); document.removeEventListener('visibilitychange', sync); };
}

export const glasses = info.glasses;

/** canvas: the picture. rail: the element with one button per glass, moved along with it. */
export function makeCounter({canvas, rail, root, first, onFail, onReady}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const {gl, at, load} = start(canvas, COUNTER, ['dry', 'wet', ...info.own.map((_, i) => 'g' + i)], ['time', 'size', 'view', 'lit', 'fill', 'stir', 'tilt', 'live', 'jet']);
  const lit = new Float32Array(COUNT), fill = new Float32Array(CUPS), stir = new Float32Array(CUPS), tilt = new Float32Array(CUPS), spin = new Float32Array(CUPS), jet = new Float32Array(CUPS * 2);
  const since = new Float32Array(CUPS).fill(-1), got = new Set(), asked = new Map();
  let active = first, hover = -1, W = 0, H = 0, wide = 0, pan = null, speed = 0, zoom = 0, drag = null, lastPan = 0, ratio = Math.min(devicePixelRatio || 1, 2), slow = .016, age = 0, ready = false, stop = () => {};
  const want = i => { if (i < 0 || i >= COUNT || asked.has(i)) return asked.get(i); const p = load('g' + i, `${root}g${i}.webp`).then(() => got.add(i)); asked.set(i, p); p.catch(() => {}); return p; };
  const home = i => clamp(info.glasses[i] * wide - W / 2, 0, Math.max(0, wide - W));
  const size = () => {
    const r = canvas.getBoundingClientRect(); W = r.width; H = r.height; if (!W) return;
    wide = Math.max(W, H * ASPECT * (W < 900 ? 1.16 : 1)); canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio); gl.viewport(0, 0, canvas.width, canvas.height);
    for (const [i, b] of [...rail.children].entries()) { b.style.left = info.glasses[i] * wide + 'px'; }
    rail.style.width = wide + 'px'; if (!drag) { pan = home(active); speed = 0; }
  };
  const watch = new ResizeObserver(size); watch.observe(canvas);

  function frame(t, dt, back) {
    if (!W || pan === null) return;
    if (back && !drag) { pan = lastPan = home(active); speed = 0; }      // scrolled away meanwhile: no need to watch it travel
    age += dt;
    // The view: a critically damped spring, or the finger itself
    if (!drag) {
      const to = home(active), k = reduced ? 1e4 : 46;
      if (reduced) { pan = to; speed = 0; } else for (let left = dt; left > 0; left -= .02) { const h = Math.min(left, .02); speed += ((to - pan) * k - speed * 2 * Math.sqrt(k)) * h; pan += speed * h; if (Math.abs(to - pan) < .05 && Math.abs(speed) < 1) { pan = to; speed = 0; } }
    }
    const moved = (pan - lastPan) / Math.max(dt, .004); lastPan = pan;
    const push = clamp(moved / Math.max(W, 1) * 1.4, -2.2, 2.2);
    for (let i = 0; i < COUNT; i++) {
      const on = got.has(i) ? (i === active ? 1 : i === hover ? .22 : 0) : 0;
      lit[i] += (on - lit[i]) * (reduced ? 1 : 1 - Math.exp(-dt * (on > lit[i] ? 4.6 : 3.4)));
    }
    for (let k = 0; k < CUPS; k++) {
      const g = glassOf(k), here = g === active && ready && got.has(g);
      if (here && since[k] < 0) since[k] = 0;
      if (since[k] >= 0) {
        if (reduced) fill[k] = 1;
        else if (fill[k] < 1) {
          since[k] += dt * (here ? 1 : 2.2);
          const wait = .30 + (k === 1 ? .42 : 0), s = since[k] - wait, land = .20, long = POUR[k];
          fill[k] = s <= land ? 0 : Math.max(fill[k], ease((s - land) / long));
          const tail = clamp((s - long * .70) / .24);
          jet[k * 2] = tail * 1.1 - .05; jet[k * 2 + 1] = s > 0 && here && tail < 1 ? Math.min(1, Math.pow(s / land, 2)) : -1;
          if (s > land && tail < 1) stir[k] = Math.min(1, stir[k] + dt * 7);
          if (fill[k] > .9995) { fill[k] = 1; jet[k * 2 + 1] = -1; }
        } else jet[k * 2 + 1] = -1;
      }
      stir[k] *= Math.exp(-dt * 1.9);
      for (let left = dt; left > 0; left -= .02) { const h = Math.min(left, .02); spin[k] += (-150 * tilt[k] - 4.6 * spin[k] + push * 190 * (.6 + .4 * ((k * 7 % 5) / 5))) * h; tilt[k] = clamp(tilt[k] + spin[k] * h, -1.6, 1.6); }
    }
    const tall = wide / ASPECT, z = W < 900 || reduced ? 0 : .030; zoom = Math.abs(z - zoom) < .0004 ? z : zoom + (z - zoom) * (1 - Math.exp(-dt * 2.4));
    // On wide screens the camera leans towards the chosen glass
    const span = 1 - zoom, cx = clamp(info.glasses[active], .3, .7); lean = reduced || Math.abs(cx - lean) < .003 ? cx : lean + (cx - lean) * (1 - Math.exp(-dt * 2.6));
    const vw = W / wide * span, vh = H / tall * span, vx = pan / wide + (W / wide - vw) * lean, vy = 1 - H / tall + (H / tall - vh) * .86;
    gl.uniform1f(at.time, reduced ? 0 : t % 1000); gl.uniform2f(at.size, canvas.width, canvas.height); gl.uniform4f(at.view, vx, vy, vw, vh);
    gl.uniform1fv(at.lit, lit); gl.uniform1fv(at.fill, fill); gl.uniform1fv(at.stir, stir); gl.uniform1fv(at.tilt, tilt); gl.uniform2fv(at.jet, jet);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    rail.style.transform = `translate3d(${(-vx / vw * W).toFixed(2)}px,0,0) scaleX(${(1 / span).toFixed(5)})`;
    rail.style.setProperty('--undo', String(span));
    // Too slow: first fewer pixels, then the still picture
    if (age > .8 && slow > .12 && ratio <= 1) { stop(); return onFail(); }
    if (age > .8 && !document.hidden) { slow += (dt - slow) * Math.min(.5, dt * 2.4); if (age > 2 && slow > .027 && ratio > 1) { ratio = Math.max(1, ratio - .35); slow = .016; age = 0; size(); } }
  }
  let lean = .5;

  // Phones: the counter follows the finger and comes to rest on a glass
  const down = e => { if (wide - W < 8 || e.pointerType === 'mouse' && e.button) return; drag = {id:e.pointerId, x:e.clientX, y:e.clientY, from:pan, v:0, lx:e.clientX, lt:e.timeStamp, far:false}; };
  const move = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.far) { if (Math.abs(dx) < 7) return; if (Math.abs(e.clientY - drag.y) > Math.abs(dx)) { drag = null; return; } drag.far = true; canvas.parentElement.setPointerCapture?.(e.pointerId); }
    const span = wide - W, raw = drag.from - dx; pan = raw < 0 ? raw * .28 : raw > span ? span + (raw - span) * .28 : raw;
    const dt = Math.max(1, e.timeStamp - drag.lt); const keep = Math.exp(-dt / 32); drag.v = drag.v * keep + (drag.lx - e.clientX) / dt * 1000 * (1 - keep); drag.lx = e.clientX; drag.lt = e.timeStamp;
  };
  const up = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const was = drag; drag = null; if (!was.far) return;
    speed = e.type === 'pointercancel' || e.timeStamp - was.lt > 90 ? 0 : was.v; const aim = pan + W / 2 + clamp(speed * .22, -W * .55, W * .55);
    let best = active, d = 1e9; info.glasses.forEach((x, i) => { const q = Math.abs(x * wide - aim); if (q < d) { d = q; best = i; } });
    swiped = performance.now(); if (best !== active) stage.dispatchEvent(new CustomEvent('glass', {detail:best}));
  };
  let swiped = 0;
  const stage = canvas.parentElement, click = e => { if (performance.now() - swiped < 350) { e.preventDefault(); e.stopPropagation(); } };
  const listen = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]];
  listen.forEach(([n, f]) => stage.addEventListener(n, f)); stage.addEventListener('click', click, true);
  const lost = e => { e.preventDefault(); stop(); onFail(); };
  canvas.addEventListener('webglcontextlost', lost);

  Promise.all([load('dry', root + 'room-0.webp'), load('wet', root + 'room-1.webp'), want(first)]).then(() => { size(); if (tooSlow(gl, () => frame(0, .001))) return onFail(); ready = true; stop = runner(canvas, frame); onReady(); setTimeout(() => { want(active + 1); want(active - 1); }, 900); }, onFail);
  return {
    select(i) { active = i; want(i); setTimeout(() => { want(i + 1); want(i - 1); }, 500); },
    hover(i) { hover = i; if (i >= 0) want(i); },
    get state() { return {active, fill:[...fill], lit:[...lit], pan, speed}; },
    destroy() {
      stop(); watch.disconnect(); rail.removeAttribute('style'); [...rail.children].forEach((b, i) => { b.style.left = info.glasses[i] * 100 + '%'; });
      listen.forEach(([n, f]) => stage.removeEventListener(n, f)); stage.removeEventListener('click', click, true); canvas.removeEventListener('webglcontextlost', lost); gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}

export function makeTable({canvas, root, first, onFail, onReady}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, {gl, at, load} = start(canvas, TABLE, ['dry', 'g0', 'g1'], ['time', 'view', 'lit']);
  const lit = new Float32Array(2); let active = first, stop = () => {}, W = 0, H = 0, focus = .3;
  const size = () => { const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.75); W = r.width; H = r.height; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); gl.viewport(0, 0, canvas.width, canvas.height); };
  const watch = new ResizeObserver(size); watch.observe(canvas);
  const lost = e => { e.preventDefault(); stop(); onFail(); }; canvas.addEventListener('webglcontextlost', lost);
  function frame(t, dt) {
    if (!W) return;
    for (let i = 0; i < 2; i++) lit[i] += ((i === active ? 1 : .07) - lit[i]) * (reduced ? 1 : 1 - Math.exp(-dt * 3.4));
    focus += ((active ? .70 : .30) - focus) * (reduced ? 1 : 1 - Math.exp(-dt * 2.6));
    const A = W / H, P = 1 / .56, h = A > P ? P / A : 1, w = A > P ? 1 : A / P, x = clamp(focus - w / 2, 0, 1 - w), y = (1 - h) * .5;
    gl.uniform1f(at.time, reduced ? 3 : t % 1000); gl.uniform4f(at.view, x, y, w, h); gl.uniform1fv(at.lit, lit); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  Promise.all([load('dry', root + 'table-room.webp'), load('g0', root + 'table-bottles.webp'), load('g1', root + 'table-shisha.webp')]).then(() => { size(); if (tooSlow(gl, () => frame(0, .001))) return onFail(); stop = runner(canvas, frame); onReady(); }, onFail);
  return {select(i) { active = i; }, destroy() { stop(); watch.disconnect(); canvas.removeEventListener('webglcontextlost', lost); gl.getExtension('WEBGL_lose_context')?.loseContext(); }};
}
